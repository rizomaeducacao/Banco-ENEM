import {annotateDiscrimination} from './tri.js';
export const AREAS = {CH:"Ciências Humanas",LC:"Linguagens",CN:"Ciências da Natureza",MT:"Matemática"};
export const LETTERS = ["A","B","C","D","E"];
export const WIDTHS=[1,5,10,25,50];
export const FULL="validado_inep", PARTIAL="validado_inep_parcial";
export const isOfficialStatus=s=>s===FULL||s===PARTIAL;
export const qualityStatus=q=>q.qualidade_area?.status||(q.origem==="inep_download_integral"?FULL:"referencia");
export function qualityLabel(q){
 const s=qualityStatus(q),p=q.qualidade_area?.cobertura_mapeamento;
 return s===FULL?"INEP verificado":s===PARTIAL?"INEP parcial"+(Number.isFinite(p)?" · "+(100*p).toLocaleString("pt-BR",{maximumFractionDigits:2})+"%":""):s==="requer_revisao"?"INEP · sem curvas":"Referência";
}
export function qualityNote(q){
 const s=qualityStatus(q),p=q.qualidade_area?.cobertura_mapeamento;
 const coverage=Number.isFinite(p)?(100*p).toLocaleString("pt-BR",{maximumFractionDigits:3})+"% das posições de resposta da área foram vinculadas ao catálogo oficial.":"";
 if(s===PARTIAL)return coverage+" Frequências parciais: incluem apenas respostas dos cadernos com correspondência conferida. Não representam a totalidade da edição.";
 if(s==="requer_revisao")return coverage+" Parâmetros do catálogo oficial disponíveis; curvas e frequências suspensas até a revisão do vínculo das respostas.";
 if(s===FULL)return coverage;
 return "Metadados de referência ainda sem validação com o acervo integral do INEP.";
}
const raw="https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/refs/heads/";
const config=globalThis.ENEM_V2_CONFIG||{};
export const roots={
 data:config.data||raw+"data/microdados-v2/dados/v2",
 reference:config.reference||raw+"codex/microdados-v2/dados/v2-referencia",
 booklets:config.booklets||raw+"codex/microdados-v2/dados/v2-cadernos",
 content:config.content||raw+"content/microdados-v2/dados/v2-conteudo",
 topics:config.topics||raw+"content/microdados-v2/dados/v2-assuntos",
 pedagogy:config.pedagogy||raw+"content/microdados-v2/dados/v2-pedagogia",
 semantic:config.semantic||raw+"content/microdados-v2/dados/v2-semantica",
 semanticLite:config.semanticLite||raw+"content/microdados-v2/dados/v2-semantica-leve"
};
export const PROOFS="https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos";
const memo=new Map();
export async function json(url,{optional=false}={}){
 if(!memo.has(url))memo.set(url,fetch(url).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.text().then(t=>JSON.parse(t.replaceAll("https://raw.githubusercontent.com/rizomaeducacao/ENEM/","https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/")))}).catch(e=>{memo.delete(url);throw e}));
 try{return await memo.get(url)}catch(e){if(optional)return null;throw e}
}
export const key=q=>[q.ano,q.area,q.id].join("/");
export function refItem(raw,year,fields,posFields){
 const r=Object.fromEntries(fields.map((k,i)=>[k,raw[i]]));
 return {...r,ano:year,tri:{a_discriminacao:r.a,b_dificuldade:r.b,c_chute:r.c,b_em_pontos_enem:r.b_em_pontos_enem},contagens:null,proficiencia:null,total_respondentes:null,percentual_acerto:null,origem:"espelho_publico_nao_verificado",posicoes:(r.posicoes||[]).map(p=>Object.fromEntries(posFields.map((k,i)=>[k,p[i]]))),cci:validCCI(r.a,r.b,r.c,r.anulado_ou_abandonado)?{modelo:"logistico_3pl"}:null,conteudo:{status:"pendente",pagina_oficial:PROOFS+"/"+year}};
}
export function validCCI(a,b,c,cancel=false){return !cancel&&[a,b,c].every(Number.isFinite)&&a>0&&c>=0&&c<1}
export function chance(q,note){const t=q.tri||{};return validCCI(t.a_discriminacao,t.b_dificuldade,t.c_chute,q.anulado_ou_abandonado)?t.c_chute+(1-t.c_chute)/(1+Math.exp(-t.a_discriminacao*((note-500)/100-t.b_dificuldade))):null}
export function band(q,row,width,validOnly=false){
 const counts=Object.fromEntries(q.proficiencia.colunas.slice(1).map((k,i)=>[k,row[i+1]]));
 const valid=LETTERS.reduce((n,l)=>n+(counts[l]||0),0),n=valid+(counts.em_branco||0)+(counts.multipla||0),den=validOnly?valid:n;
 return {inicio:row[0],fim:row[0]+width,n,valid,den,counts,values:LETTERS.map(l=>den?(counts[l]||0)/den:null)}
}
// Sum of item probabilities (expected score) and the equivalent fraction
// correct. Keep unavailable items in place so the exam order never changes.
export function examProfile(items,nota){
 const values=items.map(q=>Number.isFinite(nota)?chance(q,nota):null);
 let sum=0,count=0;
 for(const value of values)if(Number.isFinite(value)){sum+=value;count++}
 return {values,count,expected:count?sum:null,mean:count?sum/count:null}
}
export function examMetrics(items,nota=600){
 const finite=xs=>xs.filter(Number.isFinite);
 const b=finite(items.map(q=>q.tri?.b_em_pontos_enem)),a=finite(items.map(q=>q.tri?.a_discriminacao)),acc=finite(items.filter(q=>q.origem==="inep_download_integral").map(q=>q.percentual_acerto)),profile=examProfile(items,nota);
 const mean=xs=>xs.length?xs.reduce((t,v)=>t+v,0)/xs.length:null;
 const groups=[0,0,0,0];b.forEach(x=>groups[x<450?0:x<550?1:x<650?2:3]++);
 return {count:items.length,bCount:b.length,bMean:mean(b),bMin:b.length?Math.min(...b):null,bMax:b.length?Math.max(...b):null,aMean:mean(a),accuracy:mean(acc),accuracyCount:acc.length,probability:profile.mean,probabilityCount:profile.count,groups};
}
let overview;
export async function getPedagogy(){const [matrix,scale]=await Promise.all([json(roots.pedagogy+"/habilidades.json?v=2",{optional:true}),json(roots.pedagogy+"/escala.json?v=4",{optional:true})]);return {matrix,scale}}
export async function getTaxonomy(){return await json(roots.topics+"/taxonomia.json",{optional:true})||{disciplinas:{},assuntos:{}}}
async function getYearTopics(year){return json(roots.topics+"/"+year+".json",{optional:true})}
export async function getItemTopics(q){if(q.topicInfo)return q.topicInfo;return (await getYearTopics(q.ano))?.itens?.[q.area+"/"+q.id]||null}
export async function getOverview(){
 if(overview)return overview;
 const [o,r,c,pub]=await Promise.all([json(roots.data+"/indice.json",{optional:true}),json(roots.reference+"/indice.json",{optional:true}),json(roots.content+"/indice.json",{optional:true}),json(roots.content+"/publicados/indice.json",{optional:true})]);
 const available=(o?.anos||[]).filter(x=>isOfficialStatus(x.status)),official=available.filter(x=>x.status===FULL),partial=available.filter(x=>x.status===PARTIAL),ref=r?.anos||[],content=c?.anos||[];
 overview={official,available,partial,reference:ref,content,published:pub?.total,years:[...new Set([...available,...ref].map(x=>x.ano))].sort((a,b)=>b-a)};
 return overview
}
export async function loadYear(year){
 const o=await getOverview(),edition=o.available.find(x=>x.ano===year),available=!!edition,official=edition?.status===FULL;
 const [index,pdf,c,topics,previews]=await Promise.all([json((available?roots.data:roots.reference)+"/"+year+(available?"/indice.json":".json")),json(roots.booklets+"/"+year+".json",{optional:true}),json(roots.content+"/"+year+".json",{optional:true}),getYearTopics(year),json(roots.content+"/publicados/"+year+"-lista.json",{optional:true})]);
 const quality=index.qualidade_areas||edition?.qualidade_areas||{};
 const list=available?Object.entries(index.areas).flatMap(([area,items])=>items.map(x=>({...x,area,ano:year,origem:"inep_download_integral",status_edicao:index.status,qualidade_area:x.qualidade_area||quality[area]||(official?{status:FULL}:{status:"requer_revisao"})}))):index.itens.map(x=>refItem(x,year,index.colunas,index.colunas_posicoes));
 annotateDiscrimination(list);
 for(const q of list){
  const entry=previews?.[q.area+"/"+q.id];
  if(entry&&q.gabarito===entry.gabarito&&!q.anulado_ou_abandonado)q.publicado=entry;
 }
 return {year,official,available,quality,status:index.status,topicsAvailable:!!topics,list:list.map(q=>({...q,topicInfo:topics?.itens?.[q.area+"/"+q.id]||null,hasContent:previews?!!q.publicado:!!c?.itens?.[q.area+"/"+q.id]?.length,hasPDF:!!pdf?.referencias_itens?.[q.area+"/"+q.id]?.length,printed:q.publicado?.numero??c?.itens?.[q.area+"/"+q.id]?.[0]?.numero_caderno??pdf?.referencias_itens?.[q.area+"/"+q.id]?.[0]?.numero_caderno??null}))};
}
export async function loadQuestion(q){
 const o=await getOverview(),edition=o.available.find(x=>x.ano===q.ano),available=!!edition;
 if(available&&(!q.posicoes||q.origem!=="inep_download_integral")){
  const full=await json(roots.data+"/"+key(q)+".json",{optional:true});
  if(full)return {...q,...full,status_edicao:edition.status,qualidade_area:full.qualidade_area||edition.qualidade_areas?.[q.area]||q.qualidade_area||(edition.status===FULL?{status:FULL}:{status:"requer_revisao"})};
  if(q.origem==="inep_download_integral")throw Error("Item validado temporariamente indisponível");
 }
 if(!q.posicoes){
  const d=await loadYear(q.ano),found=d.list.find(x=>x.area===q.area&&x.id===q.id);
  if(found)return {...q,...found};
 }
 return q;
}
export async function contentRefs(q){
 const [c,pdf]=await Promise.all([json(roots.content+"/"+q.ano+".json",{optional:true}),json(roots.booklets+"/"+q.ano+".json",{optional:true})]);
 const refkey=q.area+"/"+q.id;
 const links=(c?.itens?.[refkey]||[]).filter(r=>{
   if(q.gabarito&&!q.anulado_ou_abandonado&&r.gabarito!==q.gabarito)return false;
   if(!q.posicoes?.length)return false;
   return (r.posicoes_conferidas||[]).some(p=>q.posicoes.some(qp=>qp.co_prova===p.co_prova&&qp.posicao_inep===p.posicao_inep));
 });
 return {links,pdf:(pdf?.referencias_itens?.[refkey]||[]).filter(r=>r.status==="posicao_conferida_itens_inep"),officialPage:PROOFS+"/"+q.ano};
}
