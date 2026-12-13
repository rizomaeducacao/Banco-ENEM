import {AREAS,key} from "./data.js";
import {fold,terms,hashWord,topicLabels,disciplineLabels} from "./search.js";
import {skillText,difficulty} from "./pedagogy.js";
import {porCodigo} from "./bncc.js";

const NUMEROS="zero um dois tres quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove vinte".split(" ");
const numero=t=>({uma:1,duas:2,catorze:14}[t]??(Number(t)||NUMEROS.indexOf(t)));
const ignorar=new Set(terms("por favor queria peço quero gostaria desejo prova montar elabore crie selecione apresente inclua faça falar procure sugerir usando questões questão itens item enem trabalho trabalhei trabalhamos trabalhou estudamos estudou turma avaliação avaliar pergunta perguntas atividade simulado estudantes alunos alunas ensino fundamental médio ano anos ano série escola escolar preciso foco focar abordar tenha temas temática assuntos acerca conteúdo conteúdos principais envolva trabalhar também principalmente entender compreender analisar interpretar explicar use exemplos exemplo relação fazer sobre dificuldade nível níveis sendo fáceis fácil médias média médios difícil difíceis intermediária dificuldade variadas misturar variadas mesclar somente apenas BNCC habilidades competência habilidade objetivo texto estudar aula diga ajude segundo terceiro primeiro quarto quinto sexto setimo oitavo nono"));
const aliases=[
 ["urbano urbana urbanização cidades cidade metrópole metropolização periferia","geografia.urbano"],
 ["clima climatologia climático climática climograma chuvas precipitação","geografia.clima"],
 ["migrações migração migratório migrantes refugiados imigração emigração","geografia.migracoes"],
 ["população demografia populacional demográfica natalidade fecundidade","geografia.demografia"],
 ["rural agrário agrária campo agricultura","geografia.agrario"],
 ["geopolítica conflitos fronteiras","geografia.geopolitica"],
 ["cartografia cartográfico cartográfica coordenadas projeções","geografia.cartografia"],
 ["relevo geomorfologia erosão geologia","geografia.relevo"],
 ["hidrografia rios bacias hidrográficas","geografia.hidrografia"]
].map(([s,id])=>[terms(s),id]);
const areaBN={CHS:"CH",CNT:"CN",MAT:"MT",LGG:"LC",GE:"CH",HI:"CH",CI:"CN",LP:"LC",AR:"LC",EF:"LC",LI:"LC",MA:"MT"};
const areasTexto={CH:/\b(humanas|geografia|historia|sociologia|filosofia)\b/,CN:/\b(ciencias da natureza|fisica|quimica|biologia)\b/,MT:/\bmatematica\b/,LC:/\b(linguagens|portugues|portuguesa|literatura|ingles|espanhol|artes|educacao fisica)\b/};
const nivelTexto=[["0",/\bmuito (facil|faceis)\b/],["4",/\bmuito (dificil|dificeis)\b/],["leve",/\b(facil|faceis)\b/],["2",/\b(medi[ao]s?|intermediari[ao]s?)\b/],["alto",/\b(dificil|dificeis)\b/]];
const disciplinas=new Set(terms("geografia história sociologia filosofia física química biologia matemática português portuguesa literatura inglês espanhol artes"));
const livre=t=>terms(t).filter(w=>w.length>2&&!ignorar.has(w)&&!/^\d+$/.test(w));
export const identidadeSugestao=q=>q.co_item!=null?"item/"+String(q.co_item):key(q);

export function interpretarPedido(texto,{codigos=[],area="auto",nivel="auto",quantidade=0}={}){
 const erros=[],bncc=new Set(codigos);
 const limpo=fold(texto).replace(/\be[fm]\s*\d{2}\s*[a-z]{2,3}\s*\d{2,3}\b/g,c=>{
  const k=c.replace(/\s/g,"").toUpperCase();
  if(porCodigo.has(k))bncc.add(k);else erros.push("Confira o código "+k+" na BNCC.");
  return " "
 });
 const objetivos=[...bncc].map(c=>porCodigo.get(c)).filter(Boolean);
 const edicoes=[...limpo.matchAll(/\benem\s*(?:de\s*)?(20\d\d)\b/g)].map(m=>Number(m[1]));
 const pedido=limpo.match(/\b(\d{1,3}|[a-z]+)\s+(?:questoes|questao|itens|item|perguntas?)\b/);
 const n=quantidade||Math.max(0,pedido?numero(pedido[1]):0);
 const semTurma=limpo.replace(/\bensino\s+(fundamental|medio)\b/g," ")
  .replace(/\b[1-9][oaºª]?\s*(ano|serie)(?:\s+do)?\s*(medio|fundamental)?\b/g," ")
  .replace(/\beducacao fisica\b/g,"linguagens");
 const detectadas=Object.keys(areasTexto).filter(a=>areasTexto[a].test(semTurma));
 const areas=area!=="auto"?(area?[area]:[]):detectadas.length?detectadas:[...new Set(objetivos.map(h=>areaBN[h.sigla]).filter(Boolean))];
 const nivelPedido=semTurma.replace(/\b(?:idade media|classe media|media (?:aritmetica|ponderada|geometrica|movel|anual|de|das?)|temperatura media)\b/g," ");
 const niveis=nivelTexto.filter(([,re])=>re.test(nivelPedido)).map(([id])=>id);
 const dificuldade=nivel!=="auto"?nivel:!niveis.length||niveis.some(v=>v==="alto")&&niveis.some(v=>v==="leve")||niveis.includes("2")&&niveis.length>1?"":niveis[0];
 const palavras=livre(semTurma.replace(/\b(\d{1,3}|[a-z]+)\s+(questoes|questao|itens|item|perguntas?)\b/g,(s,k)=>numero(k)>0?" ":s))
  .filter(w=>!["ciencia","humana","natureza","linguagen","linguagem","ano","dois","doa"].includes(w));
 // “Geografia” ajuda a escolher a disciplina, mas não basta para atender a um tema específico.
 const temas=palavras.filter(t=>!disciplinas.has(t));
 const eixos=aliases.filter(([lista])=>lista.some(t=>palavras.includes(t))).map(([,id])=>id);
 const originais=new Map();
 for(const w of texto.match(/[\p{L}]+/gu)||[]){
  const [t]=terms(w);
  if(t&&!originais.has(t))originais.set(t,w.toLowerCase())
 }
 const daBNCC=[...new Set(objetivos.flatMap(h=>livre(h.texto)))].filter(w=>!palavras.includes(w));
 return {originais,areas,nivel:dificuldade,quantidade:n,edicoes,objetivos,palavras,temas,eixos,daBNCC,erros,
  consulta:[...(temas.length?temas:palavras),...daBNCC.slice(0,palavras.length?5:26)].join(" ")}
}

function temHash(lista,n){
 if(!lista)return false;
 let lo=0,hi=lista.length;
 while(lo<hi){const i=(lo+hi)>>>1;if(lista[i]<n)lo=i+1;else hi=i}
 return lista[lo]===n
}
function noNivel(nivel,d){
 if(!nivel)return true;
 if(!d)return false;
 return nivel==="leve"?Number(d.level)<=1:nivel==="alto"?Number(d.level)>=3:d.level===nivel
}
export function candidatas(itens,p,{ja=[],escala,local={}}={}){
 const usadas=new Set(ja.flatMap(q=>[key(q),identidadeSugestao(q)]));
 return itens.filter(q=>!usadas.has(key(q))&&!usadas.has(identidadeSugestao(q))&&
  !q.anulado_ou_abandonado&&/^[ABCDE]$/.test(q.gabarito)&&
  (q.hasContent||q.publicado||local[key(q)])&&(!p.areas.length||p.areas.includes(q.area))&&
  (!p.edicoes.length||p.edicoes.includes(q.ano))&&noNivel(p.nivel,difficulty(q,escala)))
}

// O índice de cada edição usa as mesmas palavras normalizadas da busca do banco.
// Um vínculo confirmado tem precedência sobre a semelhança com o texto da BNCC.
export function classificar(itens,p,{taxonomia,matriz,escala,local={},vinculos=()=>[],semantica=new Map()}={}){
 const termos=[...p.palavras,...p.daBNCC],hashes=termos.map(t=>[t,hashWord(t)]);
 const hits=new Map(termos.map(t=>[t,0])),resultados=[];
 for(const q of itens){
  const k=key(q),c=local[k],topicos=topicLabels(q,taxonomia),ds=disciplineLabels(q,taxonomia);
  const descricao=skillText(q,matriz)||"";
  const tema=new Set(terms([...ds,...topicos.map(x=>x.label)].join(" ")));
  const trecho=[c?.comando,c?.texto_base].filter(Boolean).join(" ")||q.publicado?.inicio||"";
  const inicio=new Set(terms(trecho+" "+Object.values(c?.alternativas||{}).join(" ")));
  const habilidade=new Set(terms(descricao));
  const codigos=p.objetivos.length?vinculos(q):[];
  const confirmado=p.objetivos.filter(h=>codigos.includes(h.codigo)).map(h=>h.codigo);
  const eixo=topicos.find(t=>p.eixos.includes(t.id));
  const matches=new Map();
  for(const [t,hash] of hashes){
   const noTexto=inicio.has(t)||temHash(q.publicado?.tokens,hash)||temHash(q.topicInfo?.tokens,hash);
   const forca=(tema.has(t)?1.6:0)+(noTexto?1:0)+(habilidade.has(t)?0.5:0);
   if(forca){matches.set(t,forca);hits.set(t,hits.get(t)+1)}
  }
  const contexto=semantica.get(k)||0;
  if(termos.length&&!confirmado.length&&!eixo&&!matches.size&&contexto<.27)continue;
  resultados.push({q,k,temas:topicos.map(x=>x.label),disciplina:ds[0]||AREAS[q.area],trecho,d:difficulty(q,escala),matches,confirmado,eixo,contexto})
 }
 const freq=t=>Math.log(1+itens.length/(1+hits.get(t)));
 for(const r of resultados){
  const relevantes=[...r.matches].sort(([t],[u])=>freq(u)-freq(t));
  const fortes=relevantes.filter(([t])=>(p.temas.length?p.temas:p.palavras).includes(t));
  const bonus=relevantes.reduce((v,[t,f])=>v+f*freq(t)*(p.palavras.includes(t)?1:p.palavras.length?0.18:0.7),0);
  r.pontos=bonus+(fortes.length?3:0)+Math.max(0,r.contexto)*8+(r.eixo?5:0)+r.confirmado.length*50;
  r.motivo=r.confirmado.length?"BNCC já vinculada · "+r.confirmado.join(", "):r.eixo?"Assunto relacionado · "+r.eixo.label:
   fortes.length?"Termos encontrados · "+fortes.slice(0,3).map(([t])=>p.originais.get(t)||t).join(", "):relevantes.length?"Termos em comum com a BNCC":termos.length?"Proximidade de sentido":"Área indicada · "+AREAS[q.area];
  r.grupo=r.eixo?.id||fortes[0]?.[0]||r.temas[0]||"";
 }
 resultados.sort((a,b)=>b.pontos-a.pontos||b.q.ano-a.q.ano||a.k.localeCompare(b.k));
 const ids=new Set(),chaves=new Set(),filtradas=[];
 const maior=resultados.find(x=>!x.confirmado.length)?.pontos||0;
 for(const r of resultados){
  const id=identidadeSugestao(r.q);
  if(ids.has(id)||chaves.has(r.k)||!r.confirmado.length&&r.pontos<maior*.14)continue;
  if(!r.eixo&&!r.confirmado.length&&r.contexto<.27){
   const requeridos=p.temas.length?p.temas:p.daBNCC.length?p.daBNCC:p.palavras;
   if(requeridos.length&&!requeridos.some(t=>r.matches.has(t)))continue
  }
  ids.add(id);chaves.add(r.k);filtradas.push(r)
 }
 // Quando há vários temas, abre espaço para um bom resultado de cada um.
 const vistos=new Set(),primeiros=[],outros=[];
 for(const r of filtradas){
  if(r.grupo&&!vistos.has(r.grupo)&&(r.eixo||r.confirmado.length||r.pontos>=maior*.58)){
   primeiros.push(r);vistos.add(r.grupo)
  }else outros.push(r)
 }
 return [...primeiros,...outros]
}
