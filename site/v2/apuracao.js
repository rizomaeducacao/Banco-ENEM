import {itemProprio,criarItemProprio} from "./prova-propria.js";
import {tabela,normaliza} from "./planilhas.js";
import {OPCOES,validarProposta,validarFichaDaProva,conferirTermos,idItemValido,fichaLocal} from "./descritores.js";

const exigir=(cond,m)=>{if(!cond)throw Error(m)};
export const cabecalho=n=>["id_aluno",...Array.from({length:n},(_,i)=>"Q"+String(i+1).padStart(2,"0"))];
const texto=(x,limite=80)=>{
 exigir(typeof x==="string"&&x.trim()&&x.length<=limite&&!/[\u0000-\u001f\u007f]/.test(x),"Confira os campos de identificação da avaliação.");
 return x.trim()
};
function codigo(x){
 const v=texto(x,40);
 exigir(/^[\p{L}\d][\p{L}\d._-]*$/u.test(v),"Use um código por aluno, sem nome completo, espaços ou símbolos especiais.");
 return v
}
export function validarItens(itens){
 exigir(Array.isArray(itens)&&itens.length>0&&itens.length<=500,"Escolha uma prova de 1 a 500 questões.");
 const chaves=new Set(),vocab=new Map();
 return itens.map(q=>{
  if(itemProprio(q)){
   exigir(!chaves.has(q.chave)&&q.ficha?.chave===q.chave&&(q.ficha.gabarito===null||OPCOES.includes(q.ficha.gabarito))&&q.tri===null&&Number.isInteger(q.numero)&&q.numero>=1&&q.numero<=500,"Questão própria inválida ou repetida.");
   chaves.add(q.chave);
   const propria=criarItemProprio(q.chave,q.ficha.gabarito,q.numero,typeof q.tema==="string"?q.tema.replace(/[\u0000-\u001f\u007f]/g," "):"")
   const ficha=validarFichaDaProva(q.ficha);
   conferirTermos(vocab,ficha);
   return {...propria,ficha:{...propria.ficha,...ficha,origem:q.ficha.origem==="local"?"local":"pendente"}}
  }
  exigir(idItemValido(q?.chave)&&!chaves.has(q.chave)&&q.ficha?.chave===q.chave,"Identificador repetido ou questão inválida.");chaves.add(q.chave);
  const f=q.ficha,p=validarProposta(f);
  exigir(typeof f.ativo==="boolean"&&(!f.ativo||f.gabarito!==null)&&["local","revisada","pendente"].includes(f.origem),"Confira o estado da questão.");
  conferirTermos(vocab,p);
  const h=f.habilidade?{codigo:texto(f.habilidade.codigo,12),texto:f.habilidade.texto?texto(f.habilidade.texto,1400):null}:null;
  const t=q.tri;
  exigir(t===null||Array.isArray(t)&&t.length===3&&t.every(Number.isFinite)&&t[0]>0&&t[2]>=0&&t[2]<1,"Parâmetros TRI inválidos.");
  const num=x=>x!=null&&/^\d{1,12}$/.test(String(x))?Number(x):null;
  return {chave:q.chave,co_item:num(q.co_item),numero:num(q.numero),ficha:{...p,ativo:f.ativo,origem:f.origem,habilidade:h},tri:t?.slice()||null}
 })
}
export function remapear(itens){
 return validarItens(itens.map(q=>{
  if(itemProprio(q))return q;
  const [ano,area,id]=q.chave.split("/"),f=q.ficha;
  const novo=fichaLocal({ano,area,id,gabarito:f.gabarito,anulado_ou_abandonado:!f.ativo,habilidade:f.habilidade?.codigo.split(".H")[1]},f.habilidade?.texto);
  return novo.origem==="pendente"?q:{...q,ficha:novo}
 }))
}
function conferirRespostas(linhas,n){
 exigir(Array.isArray(linhas)&&linhas.length>0&&linhas.length<=3000,"Informe de 1 a 3.000 estudantes por avaliação.");
 const ids=new Set();
 return linhas.map((linha,i)=>{
  const id=codigo(linha.id);
  exigir(!ids.has(id),"Código repetido na linha "+(i+2)+".");ids.add(id);
  exigir(Array.isArray(linha.respostas)&&linha.respostas.length===n,"Número de respostas diferente da prova na linha "+(i+2)+". Preserve as células vazias.");
  const respostas=linha.respostas.map((x,j)=>{
   exigir(typeof x==="string"&&/^(?:[A-E*]|-)?$/i.test(x.trim()),"Marcação inválida na linha "+(i+2)+", questão "+(j+1)+". Use A–E, * ou deixe em branco.");
   return x.trim().toUpperCase().replace("-","")
  });
  const certeza=linha.certeza??null;
  exigir(certeza===null||Array.isArray(certeza)&&certeza.length===n&&certeza.every(x=>x===null||Number.isInteger(x)&&x>=0&&x<=3),"Certeza deve ser de 0 a 3 ou vazia.");
  return {id,respostas,certeza}
 })
}
export function lerRespostas(s,n){
 exigir(typeof s==="string"&&s.length<10000000,"Planilha grande demais.");
 const [raw,...lines]=tabela(s);
 const head=raw.map(normaliza).map((h,i)=>{
  if(i===0&&["idaluno","aluno","estudante","codigo","codigoaluno","id","idestudante"].includes(h))return "ID_ALUNO";
  const m=h.match(/^(q|questao|quest|c|certeza|d|graudecerteza)0*(\d+)$/);
  if(!m)return h.toUpperCase();
  return (["q","questao","quest"].includes(m[1])?"Q":"C")+String(Number(m[2])).padStart(2,"0")
 });
 const expected=cabecalho(n).map(v=>v.toUpperCase()),certeza=head.length===2*n+1;
 if(certeza)expected.push(...expected.slice(1).map(x=>x.replace("Q","C")));
 exigir(head.join("|")===expected.join("|"),"Cabeçalho ou ordem incompatível com as "+n+" questões. Use o modelo ou o prompt para organizar a planilha.");
 return conferirRespostas(lines.map(([id,...cells])=>({
  id,respostas:cells.slice(0,n),certeza:certeza?cells.slice(n).map(x=>x===""?null:/^[0-3]$/.test(x)?Number(x):NaN):null
 })),n)
}
export function validarAvaliacao(x){
 const itens=validarItens(x?.itens),data=x.data;
 exigir(/^\d{4}-\d{2}-\d{2}$/.test(data)&&Number.isFinite(Date.parse(data))&&new Date(data).toISOString().slice(0,10)===data,"Data inválida.");
 return {turma:texto(x.turma,48),nome:texto(x.nome),data,itens,alunos:conferirRespostas(x.alunos,itens.length)}
}
export const idAvaliacao=a=>JSON.stringify([a.turma,a.data,a.nome]);
export function validarHistorico(obj){
 exigir(obj?.versao===1&&Array.isArray(obj.avaliacoes),"Arquivo de histórico incompatível.");
 const provas=obj.avaliacoes.map(validarAvaliacao);
 exigir(new Set(provas.map(idAvaliacao)).size===provas.length,"Avaliação repetida no histórico.");
 return provas.sort((a,b)=>a.data.localeCompare(b.data))
}
import {identidade,valida,perfilAprendizagem} from "./evidencias.js";
export {valida,perfilAprendizagem,evidencias} from "./evidencias.js";
export function desempenho(avaliacao,id=""){
 const alunos=avaliacao.alunos.filter(a=>!id||a.id===id);
 let acertos=0,total=0,brancos=0,multiplas=0,excluidas=0;
 const itens=avaliacao.itens.map((q,i)=>{
  const counts={A:0,B:0,C:0,D:0,E:0,"":0,"*":0};
  let n=0,k=0;
  for(const a of alunos){
   const r=a.respostas[i];counts[r]++;
   if(!q.ficha.ativo){excluidas++;continue}
   if(!r){brancos++;continue}if(r==="*"){multiplas++;continue}
   n++;if(q.ficha.gabarito===r)k++
  }
  total+=n;acertos+=k;return {counts,n,k}
 });
 return {acertos,total,brancos,multiplas,excluidas,itens,alunos:alunos.length}
}
// EAP didática 3PL por área e aplicação. Prior N(0,1) e integração em log.
export function estimativas(prova,id){
 const aluno=prova.alunos.find(a=>a.id===id);if(!aluno)return [];
 const areas=new Map();
 prova.itens.forEach((q,i)=>{
  if(itemProprio(q))return;
  const area=q.chave.split("/")[1],r=aluno.respostas[i];
  if(!areas.has(area))areas.set(area,new Map());
  if(q.tri&&valida(q,r))areas.get(area).set(identidade(q),[...q.tri,q.ficha.gabarito===r])
 });
 return Array.from(areas,([area,obs])=>{
  const n=obs.size;
  if(n<5)return {area,n,pontos:null};
  const grade=Array.from({length:201},(_,i)=>i/20-5);
  const ll=grade.map(theta=>{
   let v=-theta*theta/2;
   for(const [a,b,c,ok] of obs.values()){
    const p=c+(1-c)/(1+Math.exp(-a*(theta-b)));
    v+=Math.log(Math.max(1e-14,ok?p:1-p))
   }
   return v
  });
  const max=Math.max(...ll),pesos=ll.map(v=>Math.exp(v-max)),soma=pesos.reduce((a,b)=>a+b);
  function quantil(p){let acc=0;for(let i=0;i<grade.length;i++){acc+=pesos[i];if(acc>=soma*p)return Math.round(500+100*grade[i])}return 1000}
  const media=grade.reduce((s,x,i)=>s+x*pesos[i],0)/soma;
  return {area,n,pontos:Math.round(500+100*media),inferior:quantil(.05),superior:quantil(.95)}
 })
}

// Extrato sem texto livre, identificadores de pessoas ou vetores de respostas.
// O conteúdo continua sendo pedagógico e deve ser mantido em caráter privado.
export function resumoNumerico(provas,prova,id=""){
 const indice=provas.indexOf(prova);
 exigir(indice>=0&&(!id||prova.alunos.some(a=>a.id===id)),"Selecione uma avaliação e um estudante válidos.");
 const r=desempenho(prova,id),perfil=perfilAprendizagem(provas.slice(0,indice+1),prova.turma,id);
 for(const grupos of Object.values(perfil))exigir(new Set(grupos.map(g=>g.codigo)).size===grupos.length,"Códigos com mais de uma definição no histórico. Confira os textos antes de exportar só os códigos.");
 const arredonda=v=>v==null?null:Number(v.toFixed(3));
 const compacto=g=>[g.codigo,g.positivos,g.negativos,g.neutros,g.itens,arredonda(g.indice)];
 const pesos=g=>[g.codigo,arredonda(g.pesoFavoravel),arredonda(g.pesoContrario),g.itensContexto,g.acertos,g.validas,g.comCerteza,g.errosCertos,g.acertosIncertos,arredonda(g.sensibilidade?.min),arredonda(g.sensibilidade?.max)];
 return {versao:2,escopo:id?"individual":"turma",acertos:r.acertos,validas:r.total,
  colunas:["codigo","favoraveis","contrarias","neutras","itens_distintos","indice_0_10"],
  descritores:perfil.descritores.map(compacto),habilidades:perfil.habilidades.map(compacto),
  colunas_detalhes:["codigo","peso_favoravel","peso_contrario","itens_contexto","acertos","validas","com_certeza_informada","erros_certeza_3","acertos_certeza_0_1","min_sem_um_item","max_sem_um_item"],
  detalhes:{descritores:perfil.descritores.map(pesos),habilidades:perfil.habilidades.map(pesos)}}
}
