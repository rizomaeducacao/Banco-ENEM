import {iniciarPlanejador} from "./planejar.js";
import {identidadeSugestao} from "./sugestoes.js";
import {iniciarNavegacao,atualizarTrocaBanco} from "./navegacao.js";
import {mapaProva,renderMapa,resumoQuestao,linhasMapa} from "./exam-map.js";
import {carregarFichas,fichaLocal,salvarFichas,vincularBNCC,PREFIXO_FICHA} from "./descritores.js";
import {exibirFicha,editarFicha,editarLote} from "./editor-ficha.js";
import {showParameters} from './tri.js';
import {bindExamCurves} from './exam-curves.js';
import {AREAS,LETTERS,WIDTHS,roots,PROOFS,key,loadYear,loadQuestion,contentRefs,getOverview,getTaxonomy,getItemTopics,getPedagogy,band,chance,examMetrics,FULL,PARTIAL,qualityStatus,qualityLabel,qualityNote} from './data.js';
import {LEVELS,skillText,difficulty,examDifficulty} from './pedagogy.js';
import {semanticAvailable,embedLight,embedNeural,rankSemantic} from './semantic.js';
import {searchScore,filterTheme,topicLabels,disciplineLabels} from './search.js';
import {emptyContent,contentReady,getContent,importPDF} from './content.js';
import {tsv,DEFAULTS,marker,numberLabel,filename,documentModel,missingItems,keyModel,plainDocument,makeDocx,makePdf,makeZip,makeSQLite,dataFiles,saveFile,copyDocument} from './export.js';
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e};
const set=(id,t)=>$(id).textContent=t==null?"—":String(t);
const fmt=(v,d=0)=>v==null||!Number.isFinite(Number(v))?"—":Number(v).toLocaleString("pt-BR",{maximumFractionDigits:d});
const pct=v=>v==null||!Number.isFinite(v)?"—":fmt(v*100,1)+"%";
const international=document.documentElement.dataset.layout==="internacional";
iniciarNavegacao();
const COLORS=["#6955cf","#d47a2e","#069876","#ce5377","#4186ce"];
function icon(id){
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg"),u=document.createElementNS(svg.namespaceURI,"use");
 svg.setAttribute("class","ic");svg.setAttribute("aria-hidden","true");u.setAttribute("href","#i-"+id);svg.append(u);return svg
}
const compact=matchMedia("(max-width: 1080px)");
const filters=document.querySelector(".advanced"), paginaProva=$("exam-drawer");
function placeMetrics(){
 const block=$("difficulty-block");
 if(compact.matches)$("compact-analysis").prepend(block);
 else $("analysis").insertBefore(block,document.querySelector(".performance"))
}
placeMetrics();compact.addEventListener("change",placeMetrics);
$("exam-metrics").open=matchMedia("(min-width: 761px)").matches;
const smallSearch=matchMedia("(max-width: 1030px)"),fullHint=$("search").placeholder;
function searchHint(){$("search").placeholder=smallSearch.matches?"Buscar questões":fullHint}
searchHint();smallSearch.addEventListener("change",searchHint);
const examCurves=bindExamCurves();
const tituloBanco=document.title,emProva=()=>new URLSearchParams(location.search).get("tela")==="prova";
let plano=null;
function mostrarPaginaProva(){
 filters.open=false;
 document.querySelector(".shell").hidden=true;paginaProva.hidden=false;
 document.title="Minha prova · Banco ENEM";
 renderCart();examCurves.open();planejador.aoVoltar();$("prova-titulo").focus({preventScroll:true})
}
function showExam(){
 if(!emProva()){
  const u=new URL(location.href);u.searchParams.set("tela","prova");
  history.pushState({banco:true},"",u)
 }
 mostrarPaginaProva()
}
function voltarBanco(voltar=true){
 if(paginaProva.hidden)return;
 planejador.suspender();paginaProva.hidden=true;document.querySelector(".shell").hidden=false;document.title=tituloBanco;
 if(emProva()){
  if(voltar&&history.state?.banco)history.back();
  else{const u=new URL(location.href);u.searchParams.delete("tela");u.searchParams.delete("planejar");history.replaceState(null,"",u)}
 }
 $("jump-exam").focus({preventScroll:true})
}
window.addEventListener("popstate",()=>{if(emProva())mostrarPaginaProva();else voltarBanco(false)});
window.addEventListener("storage",e=>{if(!paginaProva.hidden&&(!e.key||e.key.startsWith(PREFIXO_FICHA)))renderCart()});
function abrirMapa(tipo){
 examCurves.mapa();
 const alvo=tipo?$("mapa-"+tipo):$("show-map");
 alvo?.focus({preventScroll:true});if(tipo)alvo?.scrollIntoView({block:"start"})
}
function localizarQuestao(i){
 examCurves.open();const linha=$("exam-list").children[i];if(!linha)return;
 linha.querySelector(".exam-row-main").focus({preventScroll:true});linha.scrollIntoView({block:"center"})
}
function editarNaProva(i){
 const linha=plano.linhas[i],e=cartEntries()[i],sec=document.activeElement?.closest(".mapa-secao")?.id;
 if(!linha||!e)return;
 editarFicha(linha.f,e.content,()=>{
  renderCart();
  if(current&&key(linha.q)===key(current.question))exibirFicha($("view-descritores"),current.question,current.content,linha.f.habilidade?.texto);
  const alvo=sec?$(sec):$("exam-list").children[i]?.querySelector(".editar-prova");
  alvo?.focus({preventScroll:true});alvo?.scrollIntoView({block:"nearest"})
 })
}
function scrollReader(){ $("reader").scrollTop=0;$("analysis").scrollTop=0;$("detail-panel").scrollTop=0; }
let pedagogy={matrix:null,scale:null},aiInfo={lite:null,neural:null},searchMode="word",aiEmbed=null,aiScores=null,aiToken=0,aiBusy=false;
let overview,taxonomy={disciplinas:{},assuntos:{}},yearData=null,filtered=[],page=0,current=null,currentToken=0,yearToken=0,currentTab="question",chartScale=null,statsCurve="alternativas",miniCurve="cci";
let settings={...DEFAULTS},cart=[],overrides={},entries=new Map(),pending=new Map(),editing=null,editDraft=null,toastTimer,dragging=null;
const PAGE_SIZE=24,STORAGE="enem-professor-v2";
let dbPromise;
function getDB(){if(!globalThis.indexedDB)return Promise.reject(Error("Armazenamento local indisponível"));if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open(STORAGE,1);r.onupgradeneeded=()=>r.result.createObjectStore("drafts");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});return dbPromise}
async function readOverrides(){try{const d=await getDB();return await new Promise((res,rej)=>{const r=d.transaction("drafts").objectStore("drafts").get("overrides");r.onsuccess=()=>res(r.result||{});r.onerror=()=>rej(r.error)})}catch{try{return JSON.parse(localStorage.getItem(STORAGE+"-edits")||"{}")}catch{return {}}}}
async function persistOverrides(){try{const d=await getDB();await new Promise((res,rej)=>{const t=d.transaction("drafts","readwrite");t.objectStore("drafts").put(overrides,"overrides");t.oncomplete=res;t.onerror=()=>rej(t.error)})}catch{try{localStorage.setItem(STORAGE+"-edits",JSON.stringify(overrides))}catch{toast("Conteúdo mantido nesta sessão; o armazenamento local não comportou as imagens.")}}}
function compactQ(q){const result=Object.fromEntries(["ano","area","id","co_item","habilidade","gabarito","anulado_ou_abandonado","tri","origem","qualidade_area","status_edicao","total_respondentes","percentual_acerto","hasContent","hasPDF","printed","topicInfo","pedagogy"].map(k=>[k,q[k]]));if(result.topicInfo){const {tokens,...rest}=result.topicInfo;result.topicInfo=rest}return result}
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify({settings,cart:cart.map(compactQ)}))}catch{}}
function restore(){try{const d=JSON.parse(localStorage.getItem(STORAGE)||"{}");settings={...DEFAULTS,...d.settings};cart=(d.cart||[]).filter(q=>q?.ano&&AREAS[q.area]&&q.id!=null).map(q=>({...q,id:String(q.id)}))}catch{}}
function toast(message){set("toast",message);$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,4500)}
function mobile(view){
 if(view==="exam"){showExam();return}
 if(!paginaProva.hidden)voltarBanco();
 $("workspace").dataset.mobileView=view;
 document.querySelector(".shell").dataset.view=view;
 document.querySelectorAll("[data-mobile]").forEach(b=>{b.classList.toggle("active",b.dataset.mobile===view);b.setAttribute("aria-pressed",String(b.dataset.mobile===view))});
 if(view==="detail")scrollReader()
}
function isSelected(q){return cart.some(x=>key(x)===key(q))}
function statusContent(c){if(!c)return "Carregando";if(contentReady(c))return c.modo==="facsimile"?"Recorte original":c.status==="revisado_professor"?"Revisado":"Texto editável";return "Pendente"}
function enlargeFigure(el){
 const img=el.cloneNode(false);
 img.removeAttribute("tabindex");img.removeAttribute("role");img.removeAttribute("aria-label");
 $("figure-zoom").replaceChildren(img);$("figure-dialog").showModal();
}
$("figure-zoom").onclick=()=>$("figure-dialog").close();
function examImage(fig){
 const el=imageElement(fig);el.tabIndex=0;el.setAttribute("role","button");
 el.setAttribute("aria-label","Ampliar imagem. "+el.alt);
 el.onclick=()=>enlargeFigure(el);
 el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();el.click()}};
 return el;
}
function imageElement(img,cls){const el=node("img",null,cls);el.src=img.data||img.src;el.alt=img.alt||"Figura da questão";el.loading="lazy";el.onerror=()=>{const msg=node("p","[Figura indisponível — confira a fonte]","muted");el.replaceWith(msg)};return el}
async function hydrate(summary){
 const k=key(summary);if(entries.has(k))return entries.get(k);if(pending.has(k))return pending.get(k);
 const task=(async()=>{const question=await loadQuestion(summary),[content,refs,topicInfo]=await Promise.all([getContent(question,overrides),contentRefs(question),getItemTopics(question)]);question.topicInfo=topicInfo;question.pedagogy={habilidade_texto:skillText(question,pedagogy.matrix),dificuldade:difficulty(question,pedagogy.scale)};const entry={question,content,refs};entries.set(k,entry);return entry})().catch(e=>{const entry={question:summary,content:{...emptyContent(),status:"falha",referencia:"INEP — ENEM "+summary.ano},refs:{links:[],pdf:[],officialPage:PROOFS+"/"+summary.ano},error:String(e.message||e)};entries.set(k,entry);return entry}).finally(()=>pending.delete(k));
 pending.set(k,task);return task
}
async function hydrateCart(){const all=[...cart];for(let i=0;i<all.length;i+=4){await Promise.all(all.slice(i,i+4).map(hydrate));renderCart();if($("format-dialog").open)renderFormat()}}
function cartEntries(){return cart.map(q=>entries.get(key(q))||{question:q,content:overrides[key(q)]||null,refs:null})}
function toggleCart(q){const k=key(q),i=cart.findIndex(x=>key(x)===k);if(i>=0){cart.splice(i,1);toast("Questão removida da prova")}else{cart.push(compactQ(q));toast("Questão adicionada à prova");hydrate(q).then(()=>{renderCart();if($("format-dialog").open)renderFormat()})}persist();renderCart();renderList();if(current)renderAddButton(current.question)}
function removeAt(i){cart.splice(i,1);persist();renderCart();renderList();if(current)renderAddButton(current.question)}
function move(i,j){if(j<0||j>=cart.length||i===j)return;const [q]=cart.splice(i,1);cart.splice(j,0,q);persist();renderCart();if($("format-dialog").open)renderFormat()}
function resetFilters(){aiToken++;aiBusy=false;aiScores=null;aiEmbed=null;$("ai-query").value="";setSearchMode("word");$("search").value="";$("skill").value="";$("difficulty").value="";$("discipline").value="";$("topic").value="";$("only-content").checked=false;$("only-validated").checked=false;$("hide-canceled").checked=true;refreshThemeFilters();renderSelectedSkill();applyFilters()}
function difficultyGroup(q){return difficulty(q,pedagogy.scale)?.level??null}
function areaItems(){const area=$("area").value;return (yearData?.list||[]).filter(q=>area==="all"||q.area===area)}
function countedOptions(select,options,previous){select.replaceChildren(...options.map(([v,label])=>new Option(label,v)));select.value=options.some(([v])=>v===previous)?previous:""}
function refreshThemeFilters(){
 const rows=areaItems(),area=$("area").value,ds=$("discipline"),ts=$("topic"),oldDisc=ds.value,oldTopic=ts.value;
 const count=(arr,field,id)=>arr.reduce((n,q)=>n+Number((q.topicInfo?.[field]||[]).includes(id)),0);
 const disciplines=[["",international?"Disciplinas":"Todas as disciplinas"]];
 for(const [id,d] of Object.entries(taxonomy.disciplinas||{}).sort((a,b)=>a[1].label.localeCompare(b[1].label,"pt-BR"))){
  if(area!=="all"&&d.area!==area)continue;
  const n=count(rows,"disciplinas",id);if(n||id===oldDisc)disciplines.push([id,d.label+" ("+fmt(n)+")"])
 }
 const unknown=rows.filter(q=>!q.topicInfo?.disciplinas?.length).length;
 if(unknown||oldDisc==="sem_classificacao")disciplines.push(["sem_classificacao","Sem classificação ("+fmt(unknown)+")"]);
 countedOptions(ds,disciplines,oldDisc);
 const scoped=rows.filter(q=>filterTheme(q,ds.value,"")),topics=[["",international?"Assuntos":"Todos os assuntos"]];
 for(const [id,t] of Object.entries(taxonomy.assuntos||{}).sort((a,b)=>a[1].label.localeCompare(b[1].label,"pt-BR"))){
  const d=taxonomy.disciplinas[t.disciplina];if(!d||(area!=="all"&&d.area!==area)||(ds.value&&ds.value!==t.disciplina))continue;
  const n=count(scoped,"assuntos",id);if(n||id===oldTopic)topics.push([id,t.label+" ("+fmt(n)+")"]);
 }
 const untagged=scoped.filter(q=>!q.topicInfo?.assuntos?.length).length;
 if(untagged||oldTopic==="sem_assunto")topics.push(["sem_assunto","Sem assunto identificado ("+fmt(untagged)+")"]);
 countedOptions(ts,topics,oldTopic);
 const indexed=rows.filter(q=>q.publicado?.tokens?.length||q.topicInfo?.tokens?.length).length,tagged=rows.filter(q=>q.topicInfo?.assuntos?.length).length;
 set("topic-status",fmt(indexed)+" de "+fmt(rows.length)+" itens pesquisáveis por texto / "+fmt(tagged)+" com assuntos sugeridos. Classificação aproximada, não oficial do INEP.");
}
function refreshSkills(){
 const sel=$("skill"),prev=sel.value,area=$("area").value;const areas=area==="all"?Object.keys(AREAS):[area];
 const opts=[new Option("Todas as habilidades","")];
 for(const a of areas){for(let i=1;i<=30;i++){
  const t=skillText({area:a,habilidade:i},pedagogy.matrix),v=a+":"+i,label=(area==="all"?a+" / ":"")+"H"+String(i).padStart(2,"0")+(t?" — "+t:"");
  opts.push(new Option(label,v))
 }}
 sel.replaceChildren(...opts);sel.value=opts.some(o=>o.value===prev)?prev:"";renderSelectedSkill()
}
function renderSelectedSkill(){
 const v=$("skill").value,p=$("selected-skill");p.hidden=!v;if(!v)return;
 const [a,n]=v.split(":");p.textContent="H"+String(n).padStart(2,"0")+" / "+(skillText({area:a,habilidade:n},pedagogy.matrix)||"Texto indisponível")
}
function setSearchMode(mode){
 searchMode=mode;for(const [id,m] of [["mode-word","word"],["mode-ai","ai"]]){$(id).classList.toggle("active",mode===m);$(id).setAttribute("aria-pressed",String(mode===m))}
 $("word-search-panel").hidden=mode!=="word";$("ai-summary").hidden=mode!=="ai";$("ai-summary").textContent=$("ai-query").value||"Descreva a questão";$("ai-search-panel").hidden=mode!=="ai";
 if(mode==="ai"){if(!$("ai-query").value&&$("search").value)$("ai-query").value=$("search").value;$("sort-bank").value="relevance";}
 if(mode==="word"){aiToken++;aiBusy=false;$("ai-go").disabled=false;}
 applyFilters()
}
async function recomputeAI(token,embed){
 if(!yearData||!embed)return;
 set("ai-status","Comparando significado com os itens do acervo…");
 const scores=await rankSemantic(yearData.list,embed,(n,total)=>{if(token===aiToken)set("ai-status","Comparando "+n+"/"+total+" edições…")});
 if(token!==aiToken)return;
 aiScores=scores;applyFilters();set("ai-status",fmt([...areaItems()].filter(q=>scores.has(key(q))).length)+" itens indexados nesta área/edição. Exibindo até 100 resultados por afinidade; confira o conteúdo.");
 if(filtered.length)openQuestion(filtered[0],false);$("ai-search-panel").hidden=true;
}
async function runAI(){
 const query=$("ai-query").value.trim();set("ai-summary",query);if(!query||query.length<5){set("ai-status","Descreva em algumas palavras o conteúdo que procura.");return}
 if(!yearData){set("ai-status","Aguarde o carregamento do acervo.");return}
 const engine=$("ai-engine").value,token=++aiToken;aiEmbed=null;aiScores=null;aiBusy=true;$("ai-go").disabled=true;applyFilters();
 set("ai-status",engine==="neural"?"Carregando modelo neural pela primeira vez…":"Preparando modelo de busca contextual…");
 try{
  let embed;
  if(engine==="neural")embed=await embedNeural(query,aiInfo.neural,p=>{if(token===aiToken&&p.status==="progress")set("ai-status","Baixando o modelo neural: "+Math.round(p.progress||0)+"% / "+(p.file||""));});
  else embed=await embedLight(query);
  if(token!==aiToken)return;
  aiEmbed=embed;await recomputeAI(token,embed);
 }catch(e){if(token===aiToken){set("ai-status","Busca não concluída: "+String(e.message||e)+(engine==="neural"?" Tente o modelo contextual leve.":""));aiScores=new Map();applyFilters()}}
 finally{if(token===aiToken){aiBusy=false;$("ai-go").disabled=false;renderList()}}
}
function applyFilters(){
 if(!yearData)return;const query=searchMode==="word"?$("search").value.trim():"",skill=$("skill").value,diff=$("difficulty").value,disc=$("discipline").value,topic=$("topic").value;
 const scores=new Map();
 filtered=areaItems().filter(q=>{
  if(!filterTheme(q,disc,topic))return false;
  if(skill&&q.area+":"+q.habilidade!==skill)return false;
  if(diff&&(diff==="unknown"?difficultyGroup(q)!==null:difficultyGroup(q)!==diff))return false;
  if($("only-content").checked&&!q.hasContent&&!contentReady(overrides[key(q)]))return false;
  if($("only-validated").checked&&qualityStatus(q)!==FULL)return false;
  if($("hide-canceled").checked&&q.anulado_ou_abandonado)return false;
  if(searchMode==="ai"&&aiScores){const score=aiScores.get(key(q));if(score==null||score<=.045)return false;scores.set(key(q),score)}
  if(query){const score=/^E[FM]\d{2}[A-Z]{2,3}\d{2,3}$/i.test(query)?(fichaLocal(q).bncc?.includes(query.toUpperCase())?200:0):searchScore(q,query,taxonomy,overrides[key(q)]||(q.publicado?{texto_base:q.publicado.inicio}:null),skillText(q,pedagogy.matrix));if(!score)return false;scores.set(key(q),score)}
  return true
 });
 const sort=$("sort-bank").value,b=q=>difficulty(q,pedagogy.scale)?.score,byNumber=(a,c)=>c.ano-a.ano||(a.printed??Number(a.co_item||1e9))-(c.printed??Number(c.co_item||1e9))||Number(a.publicado?.modo==="facsimile")-Number(c.publicado?.modo==="facsimile");
 if(searchMode==="ai"&&aiScores)filtered.sort((a,c)=>(scores.get(key(c))||0)-(scores.get(key(a))||0)||byNumber(a,c)),filtered=filtered.slice(0,100);
 filtered.sort((a,c)=>sort==="easy"?(b(a)??Infinity)-(b(c)??Infinity)||byNumber(a,c):sort==="hard"?(b(c)??-Infinity)-(b(a)??-Infinity)||byNumber(a,c):sort==="accuracy"?(c.percentual_acerto??-1)-(a.percentual_acerto??-1)||byNumber(a,c):sort==="relevance"&&(query||searchMode==="ai"&&aiScores)?(scores.get(key(c))||0)-(scores.get(key(a))||0)||byNumber(a,c):byNumber(a,c));
 if(searchMode==="ai"&&aiBusy&&!aiScores)filtered=[];
 page=0;$("question-list").scrollTop=0;
 const nf=Number(!!skill)+Number(!!diff)+Number($("only-content").checked)+Number($("only-validated").checked)+Number(!$("hide-canceled").checked);
 $("filter-num").hidden=!nf;set("filter-num",nf);
 if(!filtered.length){current=null;currentToken++;$("detail-content").hidden=true;$("detail-empty").hidden=false}
 else if(!current||!filtered.some(q=>key(q)===key(current.question)))openQuestion(filtered[0],false);
 renderList();
}
function renderList(){
 const root=$("question-list"),scroll=root.scrollTop,focus=document.activeElement;
 const focused=focus?.closest(".q-row")?.dataset.key,addFocus=focus?.classList.contains("q-add");
 root.replaceChildren();set("result-count",yearData?fmt(filtered.length)+(filtered.length===1?" questão":" questões"):"Carregando…");
 const nPages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));page=Math.min(page,nPages-1);set("page-label",(page+1)+" de "+nPages);$("prev-page").disabled=page<=0;$("next-page").disabled=page>=nPages-1;
 const activeIndex=current?filtered.findIndex(q=>key(q)===key(current.question)):-1;
 $("prev-item").disabled=activeIndex<=0;$("next-item").disabled=activeIndex<0||activeIndex>=filtered.length-1;
 if(!filtered.length){
  if(!yearData||searchMode==="ai"&&aiBusy){root.append(node("div",null,"skeleton"));return}
  const empty=node("div",null,"empty"),reset=node("button","Limpar filtros","btn quiet");reset.type="button";reset.onclick=resetFilters;
  empty.append(node("h3","Nenhuma questão encontrada"),node("p","Tente outra palavra ou escolha todas as edições."),reset);root.append(empty);return
 }
 for(const q of filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE)){
  const active=current&&key(current.question)===key(q),selected=isSelected(q);
  const div=node("div",null,"q-row"+(active?" active":""));div.dataset.key=key(q);
  const info=node("button",null,"q-main");info.type="button";info.setAttribute("aria-current",String(!!active));
  const title=q.printed!=null?"Questão "+q.printed:"Item "+(q.co_item??q.id);
  const titleline=node("span",null,"q-title");
  if(international){
   const numeral=node("strong");
   if(q.printed!=null)numeral.append(node("span","Questão ","visually-hidden"),String(q.printed).padStart(2,"0"));
   else{numeral.textContent=title;numeral.className="item-reference"}
   titleline.append(numeral,node("span",[q.ano,q.area,q.habilidade!=null?"H"+String(q.habilidade).padStart(2,"0"):null].filter(Boolean).join(" / "),"q-year"));
  }else titleline.append(node("strong",title),node("span",q.ano,"q-year"));
  if(q.printed!=null)titleline.querySelector(".q-year").append(node("span"," · ID "+q.id,"list-code"));
  info.append(titleline);
  const topics=topicLabels(q,taxonomy),ds=disciplineLabels(q,taxonomy),skill=skillText(q,pedagogy.matrix);
  const theme=node("span",topics[0]?.label||ds[0]||skill||AREAS[q.area],"q-theme");
  theme.title=[...ds,...topics.map(x=>x.label),skill].filter(Boolean).join(" / ");info.append(theme);
  const cached=overrides[key(q)]||entries.get(key(q))?.content;
  const excerpt=[cached?.texto_base,cached?.comando].filter(Boolean).join(" ").trim()||q.publicado?.inicio;
  if(excerpt){const preview=node("span",excerpt.slice(0,185),"q-excerpt");preview.title=excerpt.slice(0,185);info.append(preview)}
  const sub=node("span",null,"q-sub"),d=difficulty(q,pedagogy.scale);
  if(d){
   const badge=node("span",d.label,"difficulty-badge");badge.dataset.level=d.level;
   const bars=node("span",null,"bars");bars.setAttribute("aria-hidden","true");
   for(let j=0;j<5;j++)bars.append(node("i",null,j<=Number(d.level)?"filled":""));
   badge.prepend(bars);sub.append(badge)
  }
  sub.append(node("span",(d?fmt(d.score,1)+"/10":"—") ,"short-diff"),node("span","TRI "+fmt(q.tri?.b_em_pontos_enem,1),"q-difficulty-pair"));info.append(sub);
  if(searchMode==="ai"&&aiScores?.has(key(q)))info.append(node("small","Afinidade "+pct(aiScores.get(key(q))),"q-semantic"));
  const flags=[q.publicado?.modo==="facsimile"?"Recorte do caderno":null,q.anulado_ou_abandonado?"Anulada":null,qualityStatus(q)!==FULL?qualityLabel(q):null,!q.hasContent&&!overrides[key(q)]?(q.hasPDF?"Caderno em PDF":"Sem enunciado vinculado"):null].filter(Boolean);
  if(flags.length)info.append(node("small",flags.join(" / "),"flags"));
  info.onclick=()=>openQuestion(q,true);
  const add=node("button",null,"q-add"+(selected?" on":""));add.type="button";add.append(icon(selected?"check":"plus"));add.setAttribute("aria-pressed",String(selected));add.title=(selected?"Remover da prova":"Adicionar à prova");add.setAttribute("aria-label",(selected?"Remover ":"Adicionar ")+title);add.onclick=()=>toggleCart(q);
  div.append(info,add);root.append(div);
  if(focused===key(q))(addFocus?add:info).focus({preventScroll:true})
 }
 root.scrollTop=scroll
}
function stepItem(direction){
 const index=filtered.findIndex(q=>current&&key(q)===key(current.question));
 const q=filtered[index+direction];if(index<0||!q)return;
 page=Math.floor((index+direction)/PAGE_SIZE);openQuestion(q,true);
 const active=document.querySelector(".q-row.active");active?.scrollIntoView({block:"nearest"})
}
function stepPage(direction){
 page+=direction;$("question-list").scrollTop=0;
 const next=filtered[page*PAGE_SIZE];if(next)openQuestion(next,false);else renderList()
}
async function changeYear({openFirst=true}={}){
 const scope=$("year").value,token=++yearToken;yearData=null;filtered=[];current=null;currentToken++;$("detail-content").hidden=true;$("detail-empty").hidden=false;renderList();set("bank-status",scope==="all"?"Carregando todas as edições…":"Carregando edição "+scope+"…");
 try{
  if(scope==="all"){
   const years=overview.years;let loaded=[],failed=[];
   for(let i=0;i<years.length;i+=4){
    const batch=years.slice(i,i+4),rs=await Promise.allSettled(batch.map(loadYear));if(token!==yearToken)return;
    rs.forEach((r,j)=>r.status==="fulfilled"?loaded.push(r.value):failed.push(batch[j]));
    set("bank-status","Carregando acervo / "+Math.min(i+4,years.length)+"/"+years.length+" edições");
   }
   yearData={year:"all",official:false,list:loaded.flatMap(d=>d.list)};
   $("bank-status").classList.toggle("warn",failed.length>0);
   set("bank-status",loaded.length+" edições carregadas / "+loaded.filter(d=>d.official).length+" integrais / "+loaded.filter(d=>d.available&&!d.official).length+" parciais"+(failed.length?" / "+failed.length+" indisponíveis":""));
  }else{
   const y=Number(scope),d=await loadYear(y);if(token!==yearToken)return;yearData=d;$("bank-status").classList.toggle("warn",!d.official);
   refreshBankQuality();
  }
  refreshThemeFilters();refreshSkills();if(searchMode==="ai"&&aiEmbed){const token=++aiToken;aiBusy=true;aiScores=null;$("ai-go").disabled=true;applyFilters();try{await recomputeAI(token,aiEmbed)}finally{if(token===aiToken){aiBusy=false;$("ai-go").disabled=false}}}else{applyFilters();if(openFirst&&filtered.length&&!current)openQuestion(filtered[0],false)}
 }catch(e){if(token===yearToken)showError("Não foi possível carregar esta edição.",()=>changeYear())}
}
function showError(message,retry){
 set("bank-status",message);$("bank-status").classList.add("warn");set("result-count","Acervo indisponível");
 const b=node("button","Tentar novamente","btn quiet");b.type="button";b.onclick=retry;$("question-list").replaceChildren(b)
}
function refreshBankQuality(){
 if(!yearData||yearData.year==="all")return;
 const area=$("area").value, q=yearData.quality?.[area], p=q?.cobertura_mapeamento, s=q?.status;
 const text=!yearData.available?"Catálogo preliminar / estatísticas ainda indisponíveis":
 s==="requer_revisao"?"Catálogo oficial / curvas da área em revisão":
 s===PARTIAL?"Dados oficiais parciais"+(Number.isFinite(p)?" / "+pct(p)+" de cobertura da área":""):
 s===FULL||yearData.official?"Microdados validados / "+yearData.year:
 "Dados oficiais / edição com cobertura parcial";
 set("bank-status",text);$("bank-status").classList.toggle("warn",!yearData.available||s===PARTIAL||s==="requer_revisao"||!s&&!yearData.official)
}
function renderAddButton(q){
 const selected=isSelected(q),b=$("detail-add");
 b.replaceChildren(icon(selected?"check":"plus"),node("span",selected?"Na prova":"Adicionar"),...(!selected?[node("span","à prova","add-tail")]:[]));
 b.title=selected?"Remover da prova":"Adicionar à prova";b.setAttribute("aria-label",b.title);b.setAttribute("aria-pressed",String(selected));b.classList.toggle("dark",selected);b.classList.toggle("primary",!selected)
}
async function openQuestion(q,changeView){
 const token=++currentToken;miniCurve="cci";current={question:q,content:null,refs:null};$("detail-empty").hidden=true;$("detail-content").hidden=false;
 scrollReader();renderDetail(current);renderList();if(changeView)mobile("detail");
 const e=await hydrate(q);if(token!==currentToken)return;current=e;renderDetail(e);renderList();
}
function switchTab(tab,mode=null){if(tab==="stats"&&(mode||tab!==currentTab))statsCurve=mode||"alternativas";if(tab!==currentTab)scrollReader();currentTab=tab;$("edit-current").hidden=tab!=="question";$("detail-content").dataset.tab=tab;document.querySelectorAll("[data-detail-tab]").forEach(b=>{b.classList.toggle("active",b.dataset.detailTab===tab);b.setAttribute("aria-pressed",String(b.dataset.detailTab===tab))});for(const t of ["question","stats","descritores","source"])$("view-"+t).hidden=t!==tab;if(tab==="stats")renderChart();if(current)atualizarTrocaBanco(current.question,tab)}
function renderDetail(e){
 const q=e.question,c=e.content,refs=e.refs;
 set("detail-tag","ENEM "+q.ano+" / "+AREAS[q.area]);const warning=qualityStatus(q)!==FULL;
 $("quality-warning").hidden=!warning;
 set("quality-name",warning?qualityLabel(q):"");set("detail-quality",warning?qualityNote(q):"");
 if(international&&q.printed!=null)$("detail-id").replaceChildren("Questão ",node("span",q.printed));
 else set("detail-id",q.printed!=null?"Questão "+q.printed:"Item "+(q.co_item??q.id));
 set("detail-info",["CO_ITEM "+(q.co_item??"—"),q.gabarito?"Gabarito "+q.gabarito:null,q.anulado_ou_abandonado?"Anulado / abandonado":null].filter(Boolean).join(" / "));
 const skill=skillText(q,pedagogy.matrix),d=difficulty(q,pedagogy.scale);
 set("skill-code",q.habilidade!=null?"H"+String(q.habilidade).padStart(2,"0"):"—");set("skill-text",skill||"Texto oficial não disponível para este item.");$("skill-source").href=pedagogy.matrix?.fonte||"https://download.inep.gov.br/enem/outros_documentos/enem_matriz_referencia.pdf";
 set("detail-b",d?fmt(d.score,1):"—");if(d)$("detail-b").append(node("span","/10"));$("detail-difficulty-label").dataset.level=d?.level??"unknown";set("detail-difficulty-label",d?d.label:"Sem dificuldade válida");set("detail-raw-b",fmt(q.tri?.b_em_pontos_enem,1));
 const meter=$("detail-difficulty-meter");meter.hidden=!d;meter.replaceChildren(...Array.from({length:40},(_,j)=>node("i",null,d&&j<Math.round(d.score*4)?"filled":"")));
 set("detail-scale-note",d?"0–10: referência nas proficiências mínima "+fmt(d.min,1)+" e máxima "+fmt(d.max,1)+" dos participantes de "+AREAS[q.area]+" no ENEM 2023. Os níveis usam quintis de b dos itens."+(d.reference?" Parâmetro de referência, ainda não validado.":"")+(d.clamped?" Valor fora do intervalo de referência, limitado a 0 ou 10.":""):"Dificuldade de 0 a 10 indisponível para este item.");
 set("detail-acc",q.percentual_acerto==null?"—":fmt(q.percentual_acerto,1)+"%");set("detail-n",q.total_respondentes!=null?recordCount(q.total_respondentes):"Sem amostra publicada");
 renderFrequencies($("overall-bars"),q,LETTERS.map(l=>q.proporcao_alternativas?.[l]));
 set("detail-a",fmt(q.tri?.a_discriminacao,3));set("detail-c",pct(q.tri?.c_chute));
 showParameters(q,d);renderThemes(q);renderAddButton(q);renderContent(e);renderSources(e);exibirFicha($("view-descritores"),q,c,skill);renderChart();switchTab(currentTab)
}
function renderThemes(q){
 const el=$("themes-detail"),ts=topicLabels(q,taxonomy),ds=disciplineLabels(q,taxonomy);el.replaceChildren();el.hidden=false;
 if(ds.length)el.append(node("span",ds[0],"theme-detail-label"));
 set("source-topic",ts.length?"Classificação sugerida / "+ds.join(", ")+" / "+ts.map(t=>t.label).join(", "):"Sem assunto identificado nesta edição ou item.");
 for(const t of ts.slice(0,1)){const b=node("button",t.label,"theme-chip");b.type="button";b.title="Filtrar banco por "+t.label;b.onclick=()=>{
  const d=taxonomy.disciplinas[t.disciplina];if(d&&$("area").value!=="all")$("area").value=d.area;
  if(searchMode==="ai")setSearchMode("word");$("search").value="";refreshSkills();refreshThemeFilters();$("discipline").value=t.disciplina;refreshThemeFilters();$("topic").value=t.id;applyFilters();mobile("bank");
 };el.append(b)}
 el.hidden=!el.childElementCount;
}
function renderContent(e){
 const q=e.question,c=e.content,root=$("question-body");root.replaceChildren();
 const pill=$("content-status");pill.className="pill "+(contentReady(c)?"good":"warn");pill.textContent=c?statusContent(c):"Carregando conteúdo…";
 $("edit-current").disabled=!c;
 if(!c){root.append(node("div","Buscando o enunciado e as alternativas…","empty"))}
 else if(contentReady(c)){
  if(c.modo==="facsimile"){root.append(examImage(c.facsimile));
   if(q.gabarito&&!q.anulado_ou_abandonado)root.append(node("p","Gabarito "+q.gabarito,"scan-key"));
   if(c.source?.url?.startsWith('https://download.inep.gov.br/')){
    const source=node("a","Ver página no caderno do Inep","api-entry");source.href=c.source.url;source.target="_blank";source.rel="noopener";root.append(source);
   }
   if(c.texto_base){const trans=node("details",null,"transcript");trans.append(node("summary","Consultar transcrição automática"),node("p",c.texto_base));for(const l of LETTERS)if(c.alternativas?.[l])trans.append(node("p",l+") "+c.alternativas[l]));trans.append(node("small","A transcrição pode omitir fórmulas ou partes de imagens. Confira o original."));root.append(trans)}
   root.append(node("p","Recorte do caderno original. Confira as bordas e as alternativas na fonte antes de imprimir.","muted"))}
  else{
   if(c.texto_base){
    const lines=c.texto_base.split(/\n+/);
    for(const line of lines)if(line.trim())root.append(node("p",line,/^(?:[A-ZÀ-Ú]{2,},|Disponível em|Fonte:)/.test(line)&&/(?:19|20)\d\d|https?:/.test(line)?"source-ref":"context-line"))
   }
   for(const fig of (c.imagens||[]).filter(x=>x.slot!=="comando"))root.append(examImage(fig));
   const refs=(c.referencia||"").split(/\n/),bibliography=refs.filter(l=>!l.startsWith("INEP — ENEM"));
   if(bibliography.length)root.append(node("p",bibliography.join("\n"),"source-ref"));
   if(c.comando){
    const parts=c.comando.split(/\n+/).filter(Boolean);
    for(const [i,line] of parts.entries())root.append(node("p",line,i===parts.length-1?"prompt":/^(?:[A-ZÀ-Ú]{2,},|Disponível em|Fonte:)/.test(line)?"source-ref":"context-line"))
   }
   for(const fig of (c.imagens||[]).filter(x=>x.slot==="comando"))root.append(examImage(fig));
   const ul=node("ul",null,"alternatives");
   for(const l of LETTERS){const li=node("li",null,q.gabarito===l?"correct":""),body=node("div");li.append(node("span",l,"letter"));if(c.alternativas?.[l])body.append(node("div",c.alternativas[l]));for(const img of c.altImages?.[l]||[])body.append(examImage(img));li.append(body);if(q.gabarito===l){li.append(icon("check"));li.append(node("span","Gabarito","visually-hidden"))}ul.append(li)}root.append(ul)
  }
  const origin=(c.referencia||"").split(/\n/).filter(l=>l.startsWith("INEP — ENEM")).join("\n");
  if(origin||c.modo==="facsimile"&&c.referencia)root.append(node("p",origin||c.referencia,"source-ref"));
  if(c.status!=="revisado_professor"&&c.modo!=="facsimile")root.append(node("p","Conteúdo consultado da fonte indicada. Revise a separação do texto-base, comando, fórmulas e figuras antes de aplicar.","muted"));
 }else{
  const box=node("div",null,"pending-box");box.append(node("h3","Conteúdo ainda não vinculado"),node("p","As estatísticas deste item são independentes do texto. Abra a fonte oficial ou edite o conteúdo para incluí-lo na prova."));
  const a=node("a","Acessar cadernos oficiais");a.href=e.refs?.officialPage||PROOFS+"/"+q.ano;a.target="_blank";a.rel="noopener";box.append(a);root.append(box);
  if(c.status==="falha")root.append(node("p","Uma fonte temporariamente indisponível não é tratada como questão completa.","muted"))
 }
 const ref=e.refs?.pdf?.[0];$("pdf-actions").hidden=!ref;if(ref){$("pdf-link").href=ref.pdf+"#page="+ref.pagina;set("pdf-message","Questão "+ref.numero_caderno+" / página "+ref.pagina+" do PDF oficial.")}
}
function renderSources(e){
 const q=e.question,root=$("source-links");root.replaceChildren();set("source-description",q.origem==="inep_download_integral"?"Parâmetros do catálogo oficial, vinculados por código de item e caderno. "+qualityNote(q):"Metadados de referência. Frequências não publicadas para esta edição.");
 function link(t,url){if(!url)return;const a=node("a",t);a.href=url;a.target="_blank";a.rel="noopener";root.append(a)}
 link("Cadernos e gabaritos do INEP",PROOFS+"/"+q.ano);
 if(q.origem==="inep_download_integral")link("Manifesto e auditoria da edição",roots.data+"/"+q.ano+"/manifest.json");
 if(e.content?.source)link("Fonte do conteúdo / "+e.content.source.nome+"",e.content.source.url);
 for(const p of e.refs?.pdf||[])link("Questão "+p.numero_caderno+" — caderno "+p.caderno_impresso+", página "+p.pagina+"",p.pdf+"#page="+p.pagina);
 $("position-table").replaceChildren(...(q.posicoes||[]).map(p=>{const tr=node("tr");for(const x of [p.co_prova,p.posicao_inep,p.lingua===0?"Inglês":p.lingua===1?"Espanhol":"—",p.cor??"—"])tr.append(node("td",x));return tr}))
}
const ns="http://www.w3.org/2000/svg";
function svg(tag,attrs={},t){const x=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);if(t!=null)x.textContent=String(t);return x}
// A CCI uses the same model in every view. Fill to the 0% baseline.
function drawCCI(chart,q,x,y,low,high,area){
 if(chance(q,600)==null)return false;
 const coords=Array.from({length:161},(_,i)=>{
  const n=low+(high-low)*i/160;
  return [x(n),y(chance(q,n))];
 });
 const d=coords.map(([px,py],i)=>(i?"L":"M")+px.toFixed(2)+" "+py.toFixed(2)).join(" ");
 if(area)chart.append(svg("path",{d:"M"+x(low)+" "+y(0)+" "+d.replace(/^M/,"L")+" L"+x(high)+" "+y(0)+" Z",fill:"var(--accent)","fill-opacity":.28,class:"cci-area"}));
 chart.append(svg("path",{d,fill:"none",stroke:area?"var(--accent)":"#242424","stroke-width":area?2.6:1.8,"stroke-linejoin":"round","stroke-linecap":"round",...(area?{}:{"stroke-dasharray":"5 5"}),class:"cci-curve"}));
 return true
}
function selectCurveButtons(selector,mode){
 document.querySelectorAll(selector).forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.statsCurve||b.dataset.miniCurve)===mode)));
}
function renderMini(q){
 const chart=$("mini-chart"),legend=$("mini-legend"),button=$("preview-curve"),cci=miniCurve==="cci";
 selectCurveButtons("[data-mini-curve]",miniCurve);
 set("mini-title",cci?"Probabilidade de acerto":"Respostas por alternativa");
 chart.setAttribute("aria-label",cci?"Curva característica do item. Probabilidade estimada de acerto por proficiência.":"Proporção observada de respostas por alternativa");
 button.setAttribute("aria-label",cci?"Ampliar a curva característica do item":"Ampliar as curvas por alternativa");
 button.title="Ampliar gráfico e consultar uma proficiência";
 chart.replaceChildren();legend.replaceChildren();
 const width=[25,10,5,50,1].find(w=>q.proficiencia?.serie?.[String(w)]?.length);
 const rows=width?q.proficiencia.serie[String(width)].map(r=>band(q,r,width,false)).filter(r=>r.inicio>=150&&r.inicio<1150):[];
 const available=cci?chance(q,600)!=null:rows.length>0;
 chart.style.display=available?"block":"none";
 button.disabled=!available;
 if(!available){
  set("mini-caption",cci?"Curva característica do item (CCI) indisponível. Consulte as alternativas.":current?.content?"Sem frequências publicadas para este item.":"Carregando frequências…");
  return
 }
 const low=rows.length?Math.min(300,Math.floor(rows[0].inicio/100)*100):200,high=rows.length?Math.max(850,Math.ceil(rows.at(-1).fim/100)*100):1000;
 const X=n=>33+(n-low)/(high-low)*222,Y=p=>114-p*102;
 for(const n of [0,.25,.5,.75,1]){
  chart.append(svg("line",{x1:33,x2:255,y1:Y(n),y2:Y(n),stroke:"var(--line)"}),svg("text",{x:26,y:Y(n)+3,"text-anchor":"end"},(n*100)+"%"))
 }
 const step=high-low>650?200:100;
 for(let n=Math.ceil(low/step)*step;n<=high;n+=step)chart.append(svg("text",{x:X(n),y:133,"text-anchor":"middle"},n));
 if(cci){
  drawCCI(chart,q,X,Y,low,high,true);
  const note=$("curve-note").valueAsNumber;
  if(Number.isFinite(note)&&note>=low&&note<=high)chart.append(svg("line",{x1:X(note),x2:X(note),y1:Y(0),y2:Y(chance(q,note)),stroke:"var(--accent)","stroke-dasharray":"3 3"}),svg("circle",{cx:X(note),cy:Y(chance(q,note)),r:3.6,fill:"var(--accent)",stroke:"var(--sheet)","stroke-width":1.5}));
  if(Number.isFinite(note)){
   const line=node("span",null,"mini-cci-value");
   line.append(node("strong",pct(chance(q,note))),node("span","de chance aos "+fmt(note)+" pontos"));legend.append(line)
  }
  set("mini-caption","Curva característica do item (CCI) · Estimativa da TRI.");
  return
 }
 set("mini-caption","Marcações observadas · Faixas de "+width+(width===1?" ponto":" pontos")+".");
 for(let i=0;i<5;i++){
  const letter=LETTERS[i],correct=letter===q.gabarito;
  let d="",last=null;
  for(const r of rows){const p=r.values[i];if(p==null){last=null;continue}
   d+=(last==null||r.inicio-last!==width?"M":"L")+X(r.inicio+width/2).toFixed(2)+" "+Y(p).toFixed(2);last=r.inicio
  }
  chart.append(svg("path",{d,stroke:COLORS[i],"stroke-width":correct?2.8:1.65,"stroke-linejoin":"round","stroke-linecap":"round",fill:"none",class:"alternative-curve"}));
  const l=node("span",null,"mini-label"),swatch=node("i");swatch.style.background=COLORS[i];l.append(swatch,letter);if(correct)l.append(icon("check"));legend.append(l)
 }
}
function recordCount(n){
 return fmt(n)+(n===1?" registro":" registros")
}
function renderFrequencies(container,q,values){
 container.replaceChildren();
 if(!values?.some(Number.isFinite))return;
 for(const [i,letter] of LETTERS.entries()){
  const p=values[i],correct=letter===q.gabarito&&!q.anulado_ou_abandonado;
  const row=node("div",null,"frequency-row"),label=node("b",letter),track=node("div"),fill=node("span");
  if(correct){
   row.classList.add("is-answer");
   label.append(icon("check"),node("span"," (gabarito)","visually-hidden"))
  }
  track.setAttribute("aria-hidden","true");
  fill.style.width=Number.isFinite(p)?(p*100)+"%":"0";
  fill.style.background=COLORS[i];
  track.append(fill);row.append(label,track,node("span",pct(p)));container.append(row)
 }
}
function renderChart(){
 if(!current)return;const q=current.question,w=Number($("curve-width").value),note=$("curve-note").valueAsNumber,valid=$("curve-den").value==="valid",cci=statsCurve==="cci",hasCCI=chance(q,600)!=null;
 selectCurveButtons("[data-stats-curve]",statsCurve);
 $("view-stats").dataset.curve=statsCurve;
 set("stats-curve-title",cci?"Curva característica do item (CCI)":"Marcações por proficiência");
 set("stats-curve-description",cci?"Veja a chance de acerto estimada pela TRI para cada proficiência.":"Toque no gráfico ou digite a proficiência para ver as respostas da faixa selecionada.");
 $("compare-cci").hidden=cci||!hasCCI;
 $("show-cci").disabled=!hasCCI;
 $("cci-reading").hidden=!cci;
 set("cci-probability",Number.isFinite(note)?pct(chance(q,note)):"—");
 set("cci-reading-note",!hasCCI?"Parâmetros da TRI indisponíveis ou item anulado.":Number.isFinite(note)?"Para "+fmt(note)+" pontos na escala ENEM. Altere a proficiência ou toque no gráfico.":"Digite uma proficiência para consultar a curva.");
 const rows=(q.proficiencia?.serie?.[String(w)]||[]).map(r=>band(q,r,w,valid));
 const X0=45,X1=706,Y0=15,Y1=266,W=X1-X0,H=Y1-Y0;
 const relevant=rows.filter(r=>r.inicio>=200),min=rows.length?Math.min(300,Math.floor((relevant[0]||rows[0]).inicio/50)*50):250,max=rows.length?Math.max(850,Math.ceil((rows.at(-1).fim)/50)*50):1000;
 const x=n=>X0+(n-min)/(max-min)*W,y=p=>Y1-H*p;chartScale={min,max,X0,W};
 const chart=$("curve-chart");chart.replaceChildren();chart.setAttribute("aria-label",cci?"Curva característica do item. Probabilidade estimada de acerto por proficiência.":"Curvas de alternativas por proficiência");
 for(let j=0;j<=5;j++){let p=j/5;chart.append(svg("line",{x1:X0,x2:X1,y1:y(p),y2:y(p),stroke:"#deded7"}),svg("text",{x:X0-7,y:y(p)+4,"text-anchor":"end",fill:"#666","font-size":10},Math.round(p*100)+"%"))}
 for(let n=Math.ceil(min/100)*100;n<=max;n+=100)chart.append(svg("line",{x1:x(n),x2:x(n),y1:Y0,y2:Y1,stroke:"#eeeeea"}),svg("text",{x:x(n),y:Y1+20,"text-anchor":"middle",fill:"#555","font-size":10},n));
 chart.append(svg("text",{x:(X0+X1)/2,y:304,"text-anchor":"middle",fill:"#555","font-size":11},"Proficiência na escala ENEM"));
 const clip=svg("clipPath",{id:"plotClip"});clip.append(svg("rect",{x:X0,y:Y0,width:W,height:H}));chart.append(clip);
 const plot=svg("g",{"clip-path":"url(#plotClip)"});chart.append(plot);
 if(!cci)for(let i=0;i<5;i++){let segments=[],part=[],last=null;for(const r of rows){if(r.inicio<min||r.inicio>=max)continue;const p=r.values[i];if(p==null||last!=null&&r.inicio-last!==w){if(part.length)segments.push(part);part=[]}if(p!=null)part.push([x(r.inicio+w/2),y(p)]);last=r.inicio}if(part.length)segments.push(part);for(const segment of segments){if(segment.length===1)plot.append(svg("circle",{cx:segment[0][0],cy:segment[0][1],r:2.5,fill:COLORS[i],class:"alternative-curve"}));else plot.append(svg("polyline",{points:segment.map(a=>a.join(",")).join(" "),fill:"none",stroke:COLORS[i],"stroke-width":LETTERS[i]===q.gabarito?3:1.5,"stroke-linejoin":"round",class:"alternative-curve"}))}}
 const showModel=hasCCI&&(cci||$("show-cci").checked);
 if(showModel)drawCCI(plot,q,x,y,min,max,cci);
 if(Number.isFinite(note)&&note>=min&&note<=max){
  plot.append(svg("line",{x1:x(note),x2:x(note),y1:cci&&hasCCI?y(chance(q,note)):Y0,y2:Y1,stroke:cci?"var(--accent)":"#252525","stroke-dasharray":"3 3"}));
  if(cci&&hasCCI)plot.append(svg("circle",{cx:x(note),cy:y(chance(q,note)),r:5,fill:"var(--accent)",stroke:"var(--sheet)","stroke-width":2,class:"cci-marker"}))
 }
 const legend=$("chart-legend");legend.replaceChildren();
 if(!cci&&rows.length)LETTERS.forEach((l,i)=>{const sp=node("span"),mark=node("i");mark.style.background=COLORS[i];sp.append(mark,document.createTextNode(l+(q.gabarito===l?" ✓":"")));legend.append(sp)});
 if(showModel){const sp=node("span",null,"cci-key"),mark=node("i",null,cci?"area-key":"dash-key");sp.append(mark,document.createTextNode("Curva característica do item (CCI)"));legend.append(sp)}
 const caption=cci?(hasCCI?"A altura da área indica a probabilidade de acerto estimada pela TRI.":"Curva característica do item indisponível para esta questão."):(!rows.length?"Sem frequências observadas publicadas para este item.":!hasCCI?"Curva característica do item indisponível para esta questão.":"");
 set("chart-caption",caption);$("chart-caption").hidden=!caption;
 const start=Number.isFinite(note)?Math.floor(note/w)*w:null,r=rows.find(v=>v.inicio===start);
 $("band-summary").hidden=cci||!rows.length;
 if(!cci&&rows.length){
  set("band-label",start==null?"Digite uma proficiência":w===1?"Proficiência "+fmt(start):"De "+fmt(start)+" até menos de "+fmt(start+w)+" pontos");
  set("band-n",r?recordCount(r.n)+(valid?" · "+fmt(r.valid)+" de A a E":""):start==null?"":"Sem dados na faixa");
  renderFrequencies($("band-grid"),q,r?.values);
  const estimate=Number.isFinite(note)&&showModel?"A CCI estima "+pct(chance(q,note))+" de chance de acerto em "+fmt(note)+" pontos.":"";
  set("band-caption",r&&valid&&!r.valid?"Nenhuma resposta de A a E nesta faixa.":estimate);
  $("band-caption").hidden=!$("band-caption").textContent
 }
 renderMini(q)
}
function renderCart(){
 const items=cartEntries(),n=cart.length;
 plano=mapaProva(items.map(e=>({...e,ficha:fichaLocal(e.question,skillText(e.question,pedagogy.matrix)||e.question.pedagogy?.habilidade_texto)})),taxonomy,pedagogy.scale);
 $("more-items").hidden=!n;$("analisar-prova").hidden=!n;
 renderMapa(plano,{abrirMapa,ir:localizarQuestao,editar:editarNaProva});
 for(const id of ["top-count","exam-count","mobile-count"])set(id,n);
 $("exam-empty").hidden=n>0;$("exam-summary").hidden=!n;document.querySelector(".exam-toolbar").hidden=!n;const ready=items.filter(e=>contentReady(e.content)).length,totalStats=items.filter(e=>e.question.origem==="inep_download_integral"&&e.question.total_respondentes!=null).length;
 set("ready-count",n?ready+"/"+n+" com conteúdo":"0 questões");$("open-format").disabled=!n;$("open-data").disabled=!n;$("clear-exam").disabled=!n;
 renderMetrics(items);examCurves.update(items.map(e=>e.question));
 $("exam-list").replaceChildren(...items.map((e,i)=>{
  const q=e.question,c=e.content,li=node("li",null,"exam-row");li.draggable=true;li.dataset.index=i;const handle=node("span",null,"drag-handle");handle.append(icon("grip"));handle.setAttribute("aria-hidden","true");const b=node("button",null,"exam-row-main");b.type="button";resumoQuestao(plano.linhas[i],b);b.title="Abrir enunciado no banco";b.onclick=()=>{switchTab("question");openQuestion(q,true)};
  const ferramentas=node("div",null,"prova-ferramentas"),editar=node("button",plano.linhas[i].f.origem==="pendente"?"Preencher ficha":"Editar ficha","editar-prova");
  editar.type="button";editar.setAttribute("aria-label",editar.textContent+" da questão "+(i+1));editar.onclick=()=>editarNaProva(i);
  const actions=node("div",null,"reorder-actions");for(const [label,fn,dis,aria] of [["↑",()=>move(i,i-1),i===0,"Subir questão"],["↓",()=>move(i,i+1),i===n-1,"Descer questão"],["×",()=>removeAt(i),false,"Remover questão"]]){const a=node("button");a.append(icon(label==="↑"?"up":label==="↓"?"down":"close"));a.type="button";a.disabled=dis;a.setAttribute("aria-label",aria);a.onclick=fn;actions.append(a)}
  ferramentas.append(actions,editar,node("small",statusContent(c)));
  li.append(handle,node("span",String(i+1).padStart(2,"0"),"exam-order"),b,ferramentas);
  li.ondragstart=ev=>{dragging=i;li.classList.add("dragging");ev.dataTransfer.setData("text/plain",String(i));ev.dataTransfer.effectAllowed="move"};
  li.ondragover=ev=>{ev.preventDefault();li.classList.add("dragover")};li.ondragleave=()=>li.classList.remove("dragover");li.ondrop=ev=>{ev.preventDefault();li.classList.remove("dragover");if(dragging!=null)move(dragging,i);dragging=null};li.ondragend=()=>{dragging=null;li.classList.remove("dragging");document.querySelectorAll(".dragover").forEach(x=>x.classList.remove("dragover"))};return li
 }));
 set("data-selection",n?n+(n===1?" questão selecionada / ":" questões selecionadas / ")+totalStats+" com estatísticas disponíveis":"Nenhuma questão selecionada. Adicione itens para gerar um pacote.");
}
function renderMetrics(items=cartEntries()){
 const qs=items.map(e=>e.question),m=examMetrics(qs),d=examDifficulty(qs,pedagogy.scale);
 set("exam-b",d.mean==null?"—":fmt(d.mean,1)+"/10");
 const eligible=qs.map(q=>({q,d:difficulty(q,pedagogy.scale)})).filter(x=>x.d),areas=new Set(eligible.map(x=>x.q.area));
 const triMean=areas.size===1&&eligible.length?eligible.reduce((sum,x)=>sum+x.d.b,0)/eligible.length:null;
 set("exam-tri-b",fmt(triMean,1));set("exam-tri-area",areas.size===1?" · "+AREAS[[...areas][0]]:areas.size>1?" · TRI por área no mapa":"");
 set("exam-b-coverage",d.count+" de "+d.total+(d.total===1?" item":" itens")+(d.reference?" / "+d.reference+" de referência":""));
 set("exam-scale-note",d.count?"Média da escala de 0 a 10. Os níveis usam os quintis de cada área.":"Selecione questões com parâmetro b válido.");
 set("exam-accuracy",m.accuracy==null?"—":fmt(m.accuracy,1)+"%");set("exam-a",fmt(m.aMean,2));
 const max=Math.max(1,...d.groups);$("diff-hist").replaceChildren(...d.groups.map((n,i)=>{const el=node("div",null,"hist-col"),bar=node("div");bar.style.setProperty("--clr",LEVELS[i].color);bar.style.height=String(Math.max(2,n/max*36))+"px";el.append(node("b",n),bar,node("span",LEVELS[i].short));return el}));
}
function orderCart(mode){
 if(mode==="random"){for(let i=cart.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cart[i],cart[j]]=[cart[j],cart[i]]}}
 else if(mode==="area")cart.sort((a,b)=>a.area.localeCompare(b.area)||a.ano-b.ano||String(a.id).localeCompare(String(b.id)));
 else if(mode)cart.sort((a,b)=>mode==="easy"?(difficulty(a,pedagogy.scale)?.score??Infinity)-(difficulty(b,pedagogy.scale)?.score??Infinity):(difficulty(b,pedagogy.scale)?.score??-Infinity)-(difficulty(a,pedagogy.scale)?.score??-Infinity));
 $("sort-exam").value="";persist();renderCart();renderFormat()
}
async function loadSelected(){const snapshot=[...cart];for(let i=0;i<snapshot.length;i+=4)await Promise.all(snapshot.slice(i,i+4).map(hydrate));renderCart();return cartEntries()}
function readSettings(){for(const el of document.querySelectorAll("[data-setting]")){const k=el.dataset.setting;if(el.type==="checkbox")settings[k]=el.checked;else if(["fontSize","margin","columns","spacing","questionGap"].includes(k)){const n=Number(el.value);if(Number.isFinite(n)&&el.value!=="")settings[k]=n}else settings[k]=el.value}settings.fontSize=Math.max(9,Math.min(16,settings.fontSize||11));settings.margin=Math.max(10,Math.min(30,settings.margin||18));settings.columns=settings.columns===2?2:1;$("exam-title").value=settings.title;persist()}
function fillSettings(){for(const e of document.querySelectorAll("[data-setting]")){if(e.type==="checkbox")e.checked=!!settings[e.dataset.setting];else e.value=settings[e.dataset.setting]??""}}
function previewBlocks(root,blocks,s){
 for(const b of blocks){if(b.kind==="pagebreak"){root.append(node("div","", "paper-break"));continue}
  if(b.kind==="image"){root.append(imageElement(b.image));continue}
  const p=node("p",b.text,b.title?"paper-title":b.heading?"heading":"");if(b.bold)p.style.fontWeight="bold";if(b.italic)p.style.fontStyle="italic";if(b.align)p.style.textAlign=b.align;if(b.small)p.style.fontSize=".83em";p.style.marginTop=(b.gapBefore||0)+"pt";if(b.option)p.style.marginLeft="5px";root.append(p)
 }
}
function renderFormat(){
 if(!$("format-dialog").open)return;const items=cartEntries(),missing=missingItems(items),ready=items.length-missing.length,recortes=items.filter(e=>e.content?.modo==="facsimile").length,essential=items.some(e=>e.content?.modo==="facsimile"||LETTERS.some(l=>!e.content?.alternativas?.[l]?.trim()&&e.content?.altImages?.[l]?.length));
 set("format-ready",ready+" de "+items.length+(items.length===1?" questão com conteúdo":" questões com conteúdo")+(missing.length?" / "+missing.length+" pendente(s)":" / Pronta para personalização"));
 $("custom-marker-wrap").hidden=settings.marker!=="custom";set("label-example",LETTERS.map((l,i)=>marker(l,i,settings)).join("   "));set("preview-columns",settings.columns+" coluna"+(settings.columns===2?"s":""));
 const paper=$("document-preview");paper.replaceChildren();paper.style.fontFamily=settings.font+",sans-serif";paper.style.fontSize=settings.fontSize+"pt";paper.style.lineHeight=settings.spacing;const model=documentModel(items,settings);
 previewBlocks(paper,model.header,settings);const body=node("div",null,"paper-body"+(settings.columns===2?" cols-2":""));previewBlocks(body,model.blocks,settings);paper.append(body);if(model.key.length){paper.append(node("div",null,"paper-break"),node("h3","GABARITO"));previewBlocks(paper,model.key,settings)}
 for(const id of ["export-docx","export-pdf","export-txt","copy-prova"])$(id).disabled=missing.length>0||!items.length||(!settings.includeImages&&essential)||(id==="export-txt"&&recortes>0);
 $("export-outline").hidden=!missing.length;set("export-status",missing.length?"Edite ou importe os itens pendentes para exportar uma prova completa.":!settings.includeImages&&essential?"Há questões que dependem de imagens: ative figuras para exportar.":recortes?recortes+" recorte(s) original(is): DOCX/PDF disponíveis; TXT exige texto editável.":"O DOCX permite editar o texto e as figuras.");}
function openFormat(){if(!cart.length)return;fillSettings();$("format-dialog").showModal();renderFormat();hydrateCart()}
async function exportDoc(type){
 const items=await loadSelected(),missing=missingItems(items);if(missing.length&&type!=="outline"){set("export-status","Há "+missing.length+" questão(ões) sem conteúdo. Complete-as antes de exportar.");return}
 const s={...settings},model=documentModel(items,s,{outline:type==="outline"}),base=filename(s);
 const buttons=["export-docx","export-pdf","export-txt","copy-prova","export-outline"];buttons.forEach(id=>$(id).disabled=true);set("export-status","Gerando "+type.toUpperCase()+"…");
 try{
   if(type==="outline"){saveFile(plainDocument(model),base+"-roteiro.txt","text/plain;charset=utf-8")}
   else if(type==="copy"){const mode=await copyDocument(model);toast(mode==="rich"?"Prova copiada com formatação. Cole no Word ou Google Docs.":"Texto copiado. Para preservar figuras, use DOCX.")}
   else{
    const make=m=>type==="docx"?makeDocx(m):type==="pdf"?makePdf(m):Promise.resolve(plainDocument(m));
    const result=await make(model),ext=type;
    if(s.keyMode==="separate"){const ky=await make(keyModel(items,s)),zip=await makeZip({[base+"."+ext]:result,[base+"-gabarito."+ext]:ky});saveFile(zip,base+"-prova-e-gabarito.zip","application/zip")}
    else saveFile(result,base+"."+ext,type==="pdf"?"application/pdf":type==="txt"?"text/plain;charset=utf-8":"application/vnd.openxmlformats-officedocument.wordprocessingml.document")
   }
   set("export-status","Exportação concluída.");toast("Exportação concluída.")
 }catch(e){set("export-status","Falha: "+String(e.message||e));toast("Não foi possível exportar. "+String(e.message||e))}
 finally{buttons.forEach(id=>$(id).disabled=false);renderFormat()}
}
function openEdit(){
 if(!current?.content)return;editing=current;editDraft=structuredClone(current.content);if(!editDraft.alternativas)editDraft.alternativas=Object.fromEntries(LETTERS.map(l=>[l,""]));editDraft.altImages=editDraft.altImages||{};editDraft.imagens=editDraft.imagens||[];
 $("edit-mode").value=editDraft.modo||"texto";$("edit-mode").querySelector('[value="facsimile"]').disabled=!editDraft.facsimile?.data;
 $("edit-base").value=editDraft.texto_base||"";$("edit-command").value=editDraft.comando||"";$("edit-reference").value=editDraft.referencia||"";$("edit-reviewed").checked=editDraft.status==="revisado_professor";$("edit-figures").value="";
 renderEditAlternatives();renderEditImages();$("edit-dialog").showModal();$("edit-text-fields").hidden=$("edit-mode").value==="facsimile"
}
async function fileImage(file,slot){
 if(!file.type.startsWith("image/")||file.size>12*1024*1024)throw Error("Selecione uma imagem de até 12 MB");
 const bm=await createImageBitmap(file),scale=Math.min(1,1600/Math.max(bm.width,bm.height)),canvas=document.createElement("canvas");canvas.width=Math.round(bm.width*scale);canvas.height=Math.round(bm.height*scale);const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bm,0,0,canvas.width,canvas.height);bm.close();
 return {data:canvas.toDataURL("image/png"),alt:file.name,slot,width:canvas.width,height:canvas.height}
}
function renderEditImages(){
 const container=$("edit-figure-list");container.replaceChildren();(editDraft.imagens||[]).forEach((img,i)=>{const b=node("button",(img.alt||"Figura")+" ×");b.type="button";b.onclick=()=>{editDraft.imagens.splice(i,1);renderEditImages()};container.append(b)});
 for(const l of LETTERS){const box=$("edit-img-"+l);if(!box)continue;box.replaceChildren();(editDraft.altImages[l]||[]).forEach((img,i)=>{const b=node("button",(img.alt||"Figura")+" ×");b.type="button";b.onclick=()=>{editDraft.altImages[l].splice(i,1);renderEditImages()};box.append(b)})}
}
function renderEditAlternatives(){
 $("edit-alternatives").replaceChildren(...LETTERS.map(l=>{const row=node("div",null,"alt-edit-row"),body=node("div"),ta=node("textarea");ta.rows=2;ta.id="edit-alt-"+l;ta.value=editDraft.alternativas[l]||"";ta.setAttribute("aria-label","Alternativa "+l);const label=node("label","Figura da alternativa "+l),input=node("input");input.type="file";input.accept="image/*";input.multiple=true;input.onchange=async()=>{try{editDraft.altImages[l]=[...(editDraft.altImages[l]||[]),...await Promise.all([...input.files].map(f=>fileImage(f,l)))];renderEditImages()}catch(e){toast(e.message)}input.value=""};label.append(input);const imgs=node("div",null,"file-list");imgs.id="edit-img-"+l;body.append(ta,label,imgs);row.append(node("strong",l),body);return row}))
}
async function saveEdit(){
 if(!editing)return;const c=editDraft;c.modo=$("edit-mode").value;c.texto_base=$("edit-base").value;c.comando=$("edit-command").value;c.referencia=$("edit-reference").value;LETTERS.forEach(l=>c.alternativas[l]=$("edit-alt-"+l).value);
 c.status=contentReady(c)?($("edit-reviewed").checked?"revisado_professor":"edicao_local_revisar"):"pendente";if(!c.source)c.source={nome:"Edição local",url:PROOFS+"/"+editing.question.ano};
 overrides[key(editing.question)]=structuredClone(c);editing.content=structuredClone(c);entries.set(key(editing.question),editing);await persistOverrides();$("edit-dialog").close();if(current&&key(current.question)===key(editing.question)){current=editing;renderDetail(current)}renderCart();renderList();renderFormat();toast(contentReady(c)?"Conteúdo salvo.":"Rascunho salvo; ainda há campos pendentes.")
}
async function restoreContent(){if(!editing||!confirm("Restaurar o conteúdo da fonte? As edições locais deste item serão substituídas."))return;delete overrides[key(editing.question)];entries.delete(key(editing.question));await persistOverrides();$("edit-dialog").close();openQuestion(editing.question,false);renderCart()}
async function doPDF(file){if(!current)return;const e=current,ref=e.refs?.pdf?.[0];if(!ref)return;set("pdf-message","Lendo o caderno e preparando a questão…");$("pdf-auto").disabled=true;try{const c=await importPDF(e.question,ref,file,$("pdf-mode").value);overrides[key(e.question)]=c;e.content=c;entries.set(key(e.question),e);await persistOverrides();if(current===e)renderDetail(e);renderCart();toast(c.modo==="facsimile"?"Recorte original importado.":"Rascunho extraído; revise os campos.")}catch(err){set("pdf-message","Não foi possível importar: "+err.message+" Se a leitura online falhar, abra o PDF oficial e selecione o arquivo baixado.");toast("Confira o arquivo PDF indicado.")}finally{$("pdf-auto").disabled=false;$("pdf-file").value=""}}
function openData(){renderCart();$("data-dialog").showModal()}
async function exportData(type){
 if(!cart.length){set("data-status","Adicione questões à prova para exportar os dados.");return}
 const w=$("data-width").value,widths=w==="all"?WIDTHS:[Number(w)],base=filename(settings);set("data-status","Preparando dados…");
 try{const items=await loadSelected(),files=dataFiles(items,settings,widths);
  if(type==="zip")saveFile(await makeZip(files),base+"-dados.zip","application/zip");
  else if(type==="sqlite")saveFile(await makeSQLite(items,settings,widths),base+"-dados.sqlite","application/x-sqlite3");
  else saveFile(files[type],base+"-"+type,type.endsWith(".json")?"application/json":"text/tab-separated-values;charset=utf-8");
  set("data-status","Arquivo gerado. As colunas de estatísticas não publicadas permanecem vazias.");toast("Dados exportados.")
 }catch(e){set("data-status","Não foi possível exportar: "+String(e.message||e))}
}
const planejador=iniciarPlanejador({
 dados:()=>({ja:cart,taxonomia:taxonomy,matriz:pedagogy.matrix,escala:pedagogy.scale,local:overrides,contextual:!!aiInfo.lite}),
 hydrate,imagem:examImage,adicionar:(selecionadas,codigos)=>{
  const usadas=new Set(cart.flatMap(q=>[key(q),identidadeSugestao(q)])),novas=[],fichas={};
  for(const q of selecionadas){
   const id=identidadeSugestao(q);
   if(usadas.has(id)||usadas.has(key(q)))continue;
   usadas.add(id);usadas.add(key(q));novas.push(q);
   if(codigos.length){
    const f=fichaLocal(q);fichas[f.chave]=vincularBNCC(f,[...(f.bncc||[]),...codigos])
   }
  }
  if(!novas.length)throw Error("Essas questões já estão na prova. Atualize a busca.");
  if(novas.length+cart.length>500)throw Error("Selecione menos questões. O painel aceita até 500 por prova.");
  if(codigos.length)salvarFichas(fichas);
  cart.push(...novas.map(compactQ));persist();renderCart();renderList();
  if(current){
   renderAddButton(current.question);
   if(fichas[key(current.question)])exibirFicha($("view-descritores"),current.question,current.content,skillText(current.question,pedagogy.matrix))
  }
  examCurves.open();
  toast(novas.length+(novas.length===1?" questão adicionada à prova":" questões adicionadas à prova"));
  hydrateCart()
 }
});
$("menu-planejar").onclick=()=>{showExam();planejador.abrir()};
async function init(){
 restore();overrides=await readOverrides();$("exam-title").value=settings.title;renderCart();set("bank-status","Carregando acervo…");if(emProva()){mostrarPaginaProva();if(new URLSearchParams(location.search).get("planejar")==="1")planejador.abrir()}
 try{[overview,taxonomy,pedagogy,aiInfo]=await Promise.all([getOverview(),getTaxonomy(),getPedagogy(),semanticAvailable(),carregarFichas()]);$("ai-engine").querySelector('option[value="neural"]').disabled=!aiInfo.neural;if(!aiInfo.neural)$("ai-engine").querySelector('option[value="neural"]').textContent="Neural E5 / índice indisponível";$("ai-engine").querySelector('option[value="lite"]').disabled=!aiInfo.lite;if(!aiInfo.lite&&aiInfo.neural)$("ai-engine").value="neural";renderCart();set("edition-progress",overview.available.length+"/17 edições com microdados / "+overview.partial.length+(overview.partial.length===1?" parcial / ":" parciais / ")+fmt(overview.published??overview.content.reduce((a,b)=>a+b.n_itens,0))+(overview.published?" itens publicados":" vínculos de origem"));
  if(!overview.years.length)throw Error("Nenhuma edição disponível");
  $("year").replaceChildren(new Option("Todas as edições","all"),...overview.years.map(y=>new Option(overview.official.some(e=>e.ano===y)?"ENEM "+y:y+(overview.partial.some(e=>e.ano===y)?" · Parcial":" · Referência"),String(y))));
  const args=new URLSearchParams(location.search),ano=Number(args.get("ano")),area=args.get("area"),id=args.get("id");
  if(Object.hasOwn(AREAS,area))$("area").value=area;
  const note=Number(args.get("proficiencia"));
  if(args.get("proficiencia")?.trim()&&Number.isInteger(note)&&note>=-100&&note<=1999)$("curve-note").value=note;
  $("only-content").checked=!!overview.published&&!id;
  if(id)$("hide-canceled").checked=false;
  $("year").value=String(overview.years.includes(ano)?ano:overview.years.includes(2023)?2023:overview.official.at(0)?.ano||overview.years[0]);refreshSkills();await changeYear();
  if(id){
   const idx=filtered.findIndex(q=>q.id===id&&q.area===area);
   if(idx<0){toast("O código informado não foi encontrado nesta área e edição.")}
   else{page=Math.floor(idx/PAGE_SIZE);await openQuestion(filtered[idx],paginaProva.hidden);if(["stats","descritores","source"].includes(args.get("aba")))switchTab(args.get("aba"));$("question-list").querySelector(".active")?.scrollIntoView({block:"nearest"})}}
  if(args.get("busca")==="ia"){setSearchMode("ai");$("ai-query").focus({preventScroll:true})}
 }catch(e){showError("Acervo indisponível.",()=>location.reload())}
 $("repo-data-link").href="https://github.com/rizomaeducacao/Banco-ENEM/tree/data/microdados-v2/dados/v2";$("catalog-link").href=roots.reference+"/catalogo.csv";hydrateCart()
}
$("year").onchange=()=>changeYear();
$("area").onchange=()=>{refreshBankQuality();refreshThemeFilters();refreshSkills();applyFilters();if(filtered.length&&current?.question.area!==$("area").value&&$("area").value!=="all")openQuestion(filtered[0],false)};
$("mode-word").onclick=()=>{setSearchMode("word");$("search").focus()};$("mode-ai").onclick=()=>{filters.open=false;setSearchMode(searchMode==="ai"?"word":"ai");if(searchMode==="ai")$("ai-query").focus()};$("ai-go").onclick=runAI;$("ai-query").onkeydown=e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();runAI()}};$("ai-engine").onchange=()=>{set("ai-status",$("ai-engine").value==="neural"?"Modelo neural multilíngue: download inicial de cerca de 135 MB. A consulta é processada no dispositivo.":"Modelo leve de associação semântica, treinado no acervo. Não envia tua consulta.");};
$("discipline").onchange=()=>{refreshThemeFilters();applyFilters()};
$("topic").onchange=applyFilters;
$("skill").onchange=()=>{renderSelectedSkill();applyFilters()};for(const id of ["difficulty","only-content","only-validated","hide-canceled","sort-bank"])$(id).onchange=applyFilters;$("search").oninput=applyFilters;$("reset-filters").onclick=resetFilters;
$("prev-page").onclick=()=>stepPage(-1);$("next-page").onclick=()=>stepPage(1);$("prev-item").onclick=()=>stepItem(-1);$("next-item").onclick=()=>stepItem(1);$("detail-add").onclick=()=>{if(current)toggleCart(current.question)};$("edit-current").onclick=openEdit;
for(const b of document.querySelectorAll("[data-detail-tab]"))b.onclick=()=>switchTab(b.dataset.detailTab);
for(const b of document.querySelectorAll("[data-mobile]"))b.onclick=()=>mobile(b.dataset.mobile);
$("jump-exam").onclick=showExam;
$("close-exam").onclick=()=>voltarBanco();
$("browse-bank").onclick=$("more-items").onclick=()=>mobile("bank");
for(const grupo of ["habilidades","bncc"])$("lote-"+grupo).onclick=()=>editarLote(plano.linhas,()=>{
 renderCart();abrirMapa(grupo);
 if(current)exibirFicha($("view-descritores"),current.question,current.content,skillText(current.question,pedagogy.matrix))
},grupo==="bncc");
$("baixar-mapa").onclick=()=>saveFile(tsv(linhasMapa(plano)),"mapa-da-prova.tsv","text/tab-separated-values;charset=utf-8");
$("close-filters").onclick=()=>{filters.open=false;filters.querySelector("summary").focus()};
$("ai-close").onclick=()=>{$("ai-search-panel").hidden=true;if(!aiEmbed&&!aiBusy)setSearchMode("word");$("mode-ai").focus()};
$("ai-summary").onclick=()=>{$("ai-search-panel").hidden=false;$("ai-query").focus()};
const portalToggle=$("portal-toggle"),portalNav=$("portal-nav");
function setPortalOpen(open){
 portalNav.hidden=!open;
 portalToggle.setAttribute("aria-expanded",String(open))
}
portalToggle.onclick=()=>setPortalOpen(portalNav.hidden);
$("menu-data").onclick=()=>{setPortalOpen(false);portalToggle.focus();openData()};
portalNav.addEventListener("click",e=>{if(e.target.closest("a"))setPortalOpen(false)});
function closePortalOutside(e){
 if(!portalNav.hidden&&!e.target.closest(".portal-menu"))setPortalOpen(false)
}
document.addEventListener("focusin",closePortalOutside);
document.addEventListener("click",e=>{
 closePortalOutside(e);
 if(!filters.contains(e.target))filters.open=false;
 if(!e.target.closest(".search-modes")&&!$("ai-search-panel").hidden){$("ai-search-panel").hidden=true;if(!aiEmbed&&!aiBusy)setSearchMode("word")}
});
document.addEventListener("keydown",e=>{
 if(e.key!=="Escape"||document.querySelector("dialog[open]"))return;
 if(!paginaProva.hidden){voltarBanco();return}
 if(!portalNav.hidden){setPortalOpen(false);portalToggle.focus();return}
 if(filters.open)$("close-filters").click();
 if(!$("ai-search-panel").hidden)$("ai-close").click()
});
function viewStats(mode="alternativas"){switchTab("stats",mode);mobile("detail");document.querySelector('[data-detail-tab="stats"]').focus({preventScroll:true})}
$("expand-curve").onclick=()=>viewStats(miniCurve);$("see-stats").onclick=()=>viewStats();$("preview-curve").onclick=()=>viewStats(miniCurve);
for(const b of document.querySelectorAll("[data-mini-curve]"))b.onclick=()=>{miniCurve=b.dataset.miniCurve;if(current)renderMini(current.question)};
for(const b of document.querySelectorAll("[data-stats-curve]"))b.onclick=()=>{statsCurve=b.dataset.statsCurve;renderChart()};
$("clear-exam").onclick=()=>{if(cart.length&&confirm("Remover todas as questões da prova? As edições locais serão mantidas.")){cart=[];persist();renderCart();renderList();if(current)renderAddButton(current.question)}};
$("sort-exam").onchange=()=>orderCart($("sort-exam").value);$("exam-title").oninput=()=>{settings.title=$("exam-title").value;persist()};
for(const id of ["curve-width","curve-den","curve-note","show-cci"])$(id).oninput=renderChart;$("curve-chart").onclick=e=>{if(!chartScale)return;const rect=$("curve-chart").getBoundingClientRect(),v=(e.clientX-rect.left)/rect.width*720,m=chartScale;const n=Math.min(1999,Math.max(-100,Math.round(m.min+(v-m.X0)/m.W*(m.max-m.min))));$("curve-note").value=n;renderChart()};
$("item-json").onclick=()=>{if(current)saveFile(JSON.stringify({...current.question,conteudo:current.content},null,2),"enem-"+current.question.ano+"-"+current.question.id+".json","application/json")};
$("pdf-auto").onclick=()=>doPDF(null);$("pdf-file").onchange=()=>{const f=$("pdf-file").files[0];if(f)doPDF(f)};
$("open-format").onclick=openFormat;for(const e of document.querySelectorAll("[data-setting]"))e.oninput=()=>{readSettings();renderFormat()};for(const [id,tp] of [["export-docx","docx"],["export-pdf","pdf"],["export-txt","txt"],["copy-prova","copy"],["export-outline","outline"]])$(id).onclick=()=>exportDoc(tp);
$("edit-mode").onchange=()=>$("edit-text-fields").hidden=$("edit-mode").value==="facsimile";$("edit-figures").onchange=async()=>{try{editDraft.imagens.push(...await Promise.all([...$("edit-figures").files].map(f=>fileImage(f,"base"))));renderEditImages()}catch(e){toast(e.message)}$("edit-figures").value=""};$("save-content").onclick=saveEdit;$("reset-content").onclick=restoreContent;
$("analisar-prova").onclick=ev=>{
 try{localStorage.setItem(STORAGE,JSON.stringify({settings,cart:cartEntries().map(e=>compactQ(e.question))}))}
 catch{ev.preventDefault();toast("Armazenamento indisponível. Exporte prova.json para abrir no painel.")}
};
$("open-data").onclick=openData;$("about-data").onclick=openData;$("download-pack").onclick=()=>exportData("zip");$("download-sqlite").onclick=()=>exportData("sqlite");for(const a of document.querySelectorAll("[data-tsv]"))a.onclick=()=>exportData(a.dataset.tsv);
for(const b of document.querySelectorAll("[data-close]"))b.onclick=()=>$(b.dataset.close).close();
init();
