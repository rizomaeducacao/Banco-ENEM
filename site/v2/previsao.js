import {OPCOES,listaDescritores} from "./descritores.js";
import {chaveConceito,identidade,perfilAprendizagem,ultimasRespostas} from "./evidencias.js";
import {itemProprio} from "./prova-propria.js";

const grade=Array.from({length:201},(_,i)=>i/20-5);
const chance3pl=([a,b,c],theta)=>c+(1-c)/(1+Math.exp(-a*(theta-b)));

// Integração em log com o mesmo modelo usado pela estimativa da aplicação.
export function posterior(obs){
 if(obs.size<5)return null;
 const ll=grade.map(theta=>{
  let v=-theta*theta/2;
  for(const tri of obs.values()){
   const p=chance3pl(tri,theta);
   v+=Math.log(Math.max(1e-14,tri[3]?p:1-p))
  }
  return v
 });
 const max=Math.max(...ll),pesos=ll.map(v=>Math.exp(v-max)),soma=pesos.reduce((a,b)=>a+b);
 const pontos=grade.map((theta,i)=>({theta,peso:pesos[i]/soma}));
 function quantil(p){
  let acc=0;
  for(const {theta,peso} of pontos){acc+=peso;if(acc>=p)return theta}
  return grade.at(-1)
 }
 return {pontos,media:pontos.reduce((s,x)=>s+x.theta*x.peso,0),inferior:quantil(.05),superior:quantil(.95)}
}

export function prepararSimulacao(provas,p,id,modo){
 const corte=provas.indexOf(p);
 if(corte<0||!id||!p.alunos.some(a=>a.id===id)||!["antes","proxima"].includes(modo))throw Error("Selecione um estudante, uma avaliação e o período de referência.");
 // A simulação retrospectiva exclui todas as aplicações do mesmo dia.
 const anteriores=provas.slice(0,corte+1).filter(a=>a.turma===p.turma&&(a.data<p.data||modo==="proxima"&&a.data===p.data));
 const respostas=ultimasRespostas(anteriores,p.turma,id).get(id)||new Map();
 const perfil=perfilAprendizagem(anteriores,p.turma,id),areas=new Map();
 for(const [ident,{fonte:{q},r}] of respostas){
  if(itemProprio(q)||!q.tri)continue;
  const area=q.chave.split("/")[1];
  if(!areas.has(area))areas.set(area,new Map());
  areas.get(area).set(ident,[...q.tri,q.ficha.gabarito===r])
 }
 const modelos=new Map();
 return alvo=>{
  if(!alvo.ficha.ativo)return {motivo:"Questão excluída da correção."};
  if(respostas.has(identidade(alvo))||Array.from(respostas.values()).some(x=>x.fonte.q.chave===alvo.chave))
   return {motivo:"O estudante já respondeu a esta questão. Escolha um item novo."};
  const cruzar=(lista,tipo)=>lista.map(d=>{
   const g=perfil[tipo].find(x=>chaveConceito(x)===chaveConceito(d));
   return {codigo:d.codigo,texto:d.texto,indice:g?.indice??null,estado:g?.estado||"Sem registro",itens:g?.itens||0}
  });
  const revisar=[...cruzar(listaDescritores(alvo.ficha),"descritores"),...cruzar(alvo.ficha.habilidades||[],"habilidades")];
  if(itemProprio(alvo)||!alvo.tri)return {revisar,motivo:"Este item não tem parâmetros TRI disponíveis para simulação."};
  const area=alvo.chave.split("/")[1],obs=areas.get(area),n=obs?.size||0;
  if(n<5)return {revisar,motivo:"Há "+n+" de 5 respostas anteriores necessárias com TRI em "+area+"."};
  if(!modelos.has(area))modelos.set(area,posterior(obs));
  const dist=modelos.get(area),chance=theta=>chance3pl(alvo.tri,theta);
  const acerto=dist.pontos.reduce((s,x)=>s+x.peso*chance(x.theta),0);
  return {area,n,acerto,inferior:chance(dist.inferior),superior:chance(dist.superior),revisar,
   pontos:dist.pontos.map(x=>({nota:500+100*x.theta,erro:x.peso*(1-chance(x.theta))}))}
 }
}

// Condiciona a distribuição dos distratores à ocorrência de erro A–E.
// Respeita o suporte das faixas publicadas, sem extrapolar as caudas.
export function projetarAlternativas(simulacao,alvo,q){
 if(simulacao.acerto==null||!alvo.ficha.ativo||!q?.proficiencia||q.anulado_ou_abandonado||
    [q.ano,q.area,q.id].join("/")!==alvo.chave||q.gabarito!==alvo.ficha.gabarito||
    q.origem!=="inep_download_integral"||q.qualidade_area?.status!=="validado_inep")return null;
 const largura=25,{colunas,serie}=q.proficiencia;
 if(!Array.isArray(colunas)||!Array.isArray(serie?.[largura]))return null;
 const indices=OPCOES.map(l=>colunas.indexOf(l));
 if(indices.some(i=>i<=0))return null;
 const erradas=OPCOES.filter(l=>l!==q.gabarito);
 const faixas=new Map();
 for(const linha of serie[largura]){
  const contagens=Object.fromEntries(OPCOES.map((l,i)=>[l,linha[indices[i]]]));
  if(Object.values(contagens).some(x=>!Number.isSafeInteger(x)||x<0))continue;
  const erros=erradas.reduce((n,l)=>n+contagens[l],0);
  if(erros>=30)faixas.set(linha[0],{contagens,erros})
 }
 const valores=Object.fromEntries(OPCOES.map(l=>[l,0]));
 let massa=0,total=0;
 for(const {nota,erro} of simulacao.pontos){
  total+=erro;
  const faixa=faixas.get(Math.floor(nota/largura)*largura);if(!faixa)continue;
  massa+=erro;
  for(const l of erradas)valores[l]+=erro*faixa.contagens[l]/faixa.erros
 }
 if(!total||massa/total<.8)return null;
 for(const l of erradas)valores[l]=valores[l]*(1-simulacao.acerto)/massa;
 valores[q.gabarito]=simulacao.acerto;
 return {valores,cobertura:massa/total}
}
