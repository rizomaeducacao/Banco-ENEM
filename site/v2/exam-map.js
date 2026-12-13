import {DADOS_BNCC} from "./bncc-dados.js";
import {AREAS} from "./data.js";
import {listaDescritores} from "./descritores.js";
import {difficulty} from "./pedagogy.js";
import {disciplineLabels,topicLabels} from "./search.js";

export const gruposProva={
 matriz:{titulo:"Matriz do ENEM",nota:"Habilidade oficial por área. Confira o texto e a posição de cada questão."},
 bncc:{titulo:"Habilidades da BNCC",nota:"Vínculos escolhidos pelo professor. Uma questão pode trabalhar apenas parte da habilidade."},
 conteudos:{titulo:"Conteúdos",nota:"Assuntos sugeridos pelo banco. Confira a classificação antes de usar."},
 habilidades:{titulo:"Habilidades necessárias",nota:"Habilidades centrais e de apoio que você selecionou nas fichas."},
 descritores:{titulo:"Descritores",nota:"Descritores principais e secundários registrados nas fichas."},
 disciplinas:{titulo:"Disciplinas",nota:"Classificação sugerida pelo banco. Uma questão pode envolver mais de uma disciplina."},
 areas:{titulo:"Áreas do ENEM",nota:"Dificuldade média e TRI separadas por área."}
};
const titulos=Object.keys(gruposProva);
const media=valores=>valores.length?valores.reduce((s,v)=>s+v,0)/valores.length:null;
const numero=i=>"Q"+String(i+1).padStart(2,"0");
const formato=v=>v.toLocaleString("pt-BR",{maximumFractionDigits:1});
const qtd=n=>n+(n===1?" questão":" questões");

// A posição é a da avaliação montada. Um mesmo item conta uma única vez
// em cada linha, mesmo se a taxonomia repetir uma classificação.
export function mapaProva(itens,taxonomia,escala){
 const grupos=Object.fromEntries(titulos.map(t=>[t,new Map()]));
 const linhas=itens.map(({question:q,ficha:f,content},i)=>{
  const ativa=f.ativo,temas=topicLabels(q,taxonomia),disciplinas=disciplineLabels(q,taxonomia);
  const d=ativa?difficulty(q,escala):null;
  const texto=[content?.comando,content?.texto_base].filter(Boolean).join(" ").trim()||q.publicado?.inicio||"";
  const linha={q,f,i,ativa,conteudo:content,temas,disciplinas,d,trecho:texto.slice(0,200),marcas:{}};
  function adicionar(tipo,codigo,nome,papel=""){
   if(!ativa)return;
   const chave=JSON.stringify([codigo,nome]),colecao=grupos[tipo];
   const g=colecao.get(chave)||{codigo,nome,posicoes:[],papeis:{},notas:[],pontos:[]};
   if(g.posicoes.at(-1)===i)return;
   g.posicoes.push(i);if(papel)g.papeis[papel]=(g.papeis[papel]||0)+1;
   if(d){g.notas.push(d.score);g.pontos.push(d.b)}
   linha.marcas[tipo]=true;colecao.set(chave,g)
  }
  adicionar("areas",q.area,AREAS[q.area]);
  if(f.habilidade)adicionar("matriz",f.habilidade.codigo,f.habilidade.texto||"Texto da matriz indisponível");
  for(const codigo of f.bncc||[])adicionar("bncc",codigo,DADOS_BNCC.get(codigo).texto);
  for(const x of temas)adicionar("conteudos",x.id,x.label);
  for(const nome of disciplinas)adicionar("disciplinas","",nome);
  for(const h of f.habilidades||[])adicionar("habilidades",h.codigo,h.texto,h.exigencia);
  listaDescritores(f).forEach((x,j)=>adicionar("descritores",x.codigo,x.texto,j?"secundário":"principal"));
  return linha
 });
 const ativas=linhas.filter(x=>x.ativa).length;
 const secoes=titulos.map(tipo=>{
  const faltam=linhas.filter(x=>x.ativa&&!x.marcas[tipo]).map(x=>x.i);
  const gruposOrdenados=Array.from(grupos[tipo].values(),({notas,pontos,...g})=>({
   ...g,n:g.posicoes.length,dificuldade:media(notas),comDificuldade:notas.length,tri:tipo==="areas"?media(pontos):null
  })).sort((a,b)=>b.n-a.n||a.nome.localeCompare(b.nome,"pt-BR")||a.codigo.localeCompare(b.codigo));
  return {tipo,...gruposProva[tipo],grupos:gruposOrdenados,faltam,mapeadas:ativas-faltam.length}
 });
 return {linhas,secoes,ativas,total:itens.length}
}

export function linhasMapa(mapa){
 const rows=[["grupo","codigo","texto","questoes","total_ativas","posicoes_na_prova","papeis","media_0_10","com_dificuldade","tri_media_area"]];
 for(const s of mapa.secoes){
  for(const g of s.grupos)rows.push([s.titulo,g.codigo,g.nome,g.n,mapa.ativas,g.posicoes.map(numero).join(", "),papeis(g),g.dificuldade?.toFixed(2),g.comDificuldade,g.tri?.toFixed(1)]);
  if(s.faltam.length)rows.push([s.titulo,"","Sem mapeamento",s.faltam.length,mapa.ativas,s.faltam.map(numero).join(", "),"","","",""])
 }
 const fora=mapa.linhas.filter(x=>!x.ativa);
 if(fora.length)rows.push(["Excluídas","","Sem gabarito válido ou anuladas",fora.length,mapa.ativas,fora.map(x=>numero(x.i)).join(", "),"","","",""]);
 return rows
}
const papeis=g=>Object.entries(g.papeis).map(([nome,n])=>nome+" · "+n).join(" / ");
const el=(tag,texto,cls)=>{
 const x=document.createElement(tag);if(texto!=null)x.textContent=texto;
 if(cls)x.className=cls;return x
};
function acao(txt,cls,fn){
 const b=el("button",txt,cls);b.type="button";b.onclick=fn;return b
}
function barra(n,total){
 const faixa=el("span",null,"mapa-faixa"),valor=el("span");
 faixa.setAttribute("aria-hidden","true");valor.style.width=(total?100*n/total:0)+"%";faixa.append(valor);return faixa
}
function tituloGrupo(tipo,g){
 if(["matriz","bncc","descritores","areas"].includes(tipo))return g.codigo+" · "+g.nome;
 return g.nome
}
export function resumoQuestao(linha,botao){
 const {q,f,d,temas,disciplinas,trecho}=linha;
 const titulo=temas[0]?.label||disciplinas[0]||AREAS[q.area];
 botao.append(el("span","ENEM "+q.ano+" · "+q.area+" · "+(q.printed!=null?"Q"+q.printed:"Item "+q.id),"prova-ref"),
  el("strong",titulo,"prova-tema"));
 if(trecho)botao.append(el("span",trecho,"prova-trecho"));
 const tags=el("span",null,"prova-tags");
 if(!f.ativo)tags.append(el("span","Excluída dos indicadores","nota-inativa"));
 else{
  if(f.habilidade)tags.append(el("span",f.habilidade.codigo,"tag-matriz"));
  for(const codigo of f.bncc||[]){const t=el("span",codigo,"tag-bncc");t.title=DADOS_BNCC.get(codigo).texto;tags.append(t)}
  for(const h of f.habilidades||[])tags.append(el("span",h.texto+(h.exigencia==="apoio"?" · apoio":""),"tag-habilidade"));
  for(const [j,x] of listaDescritores(f).entries())tags.append(el("span",x.codigo+" · "+x.texto+(j?" (secundário)":""),"tag-descritor"))
 }
 if(tags.childElementCount)botao.append(tags);
 const nota=el("span",null,"prova-dificuldade");
 if(d){
  const medidor=el("span",null,"barra-prova");medidor.style.setProperty("--porcao",d.score*10+"%");medidor.style.setProperty("--tinta",d.color);
  nota.append(el("strong",d.label),medidor,el("span",formato(d.score)+"/10"),el("span","TRI "+formato(d.b)))
 }else nota.append(el("span","Sem dificuldade calculada"));
 botao.append(nota)
}
export function renderMapa(mapa,{abrirMapa,ir,editar}){
 const resumo=document.getElementById("mapa-resumo"),lista=document.getElementById("mapa-lista");
 const atalhos=document.getElementById("mapa-atalhos");atalhos.replaceChildren();
 for(const id of ["lote-habilidades","lote-bncc"])document.getElementById(id).disabled=!mapa.ativas;
 resumo.replaceChildren();lista.replaceChildren();resumo.hidden=!mapa.total;
 if(!mapa.total)return;
 const topo=el("div",null,"mapa-topo");
 topo.append(el("h3","Mapa da prova"),acao("Ver completo","text-btn",()=>abrirMapa()));resumo.append(topo);
 const excluidas=mapa.total-mapa.ativas;
 const aviso=qtd(mapa.ativas)+(mapa.ativas===1?" ativa":" ativas")+(excluidas?" · "+excluidas+" fora do cálculo por anulação ou falta de gabarito":"");
 document.getElementById("mapa-base").textContent=aviso+". Cada questão pode contar em mais de um grupo. Selecione o número para localizá-la na prova.";
 resumo.append(el("p",aviso,"nota-mapa"));
 for(const s of mapa.secoes){
  atalhos.append(acao(s.titulo+" · "+s.grupos.length,"atalho-mapa",()=>abrirMapa(s.tipo)));
  if(!["areas","disciplinas"].includes(s.tipo)){
   const bloco=acao(null,"mapa-resumo-linha",()=>abrirMapa(s.tipo));
   const nome=el("span"),cobertura=el("span",s.mapeadas+"/"+mapa.ativas,"mapa-contador");
   nome.append(el("strong",s.titulo),cobertura);bloco.append(nome,barra(s.mapeadas,mapa.ativas));
   const amostra=s.grupos.slice(0,3).map(g=>(s.tipo==="bncc"||s.tipo==="matriz"||s.tipo==="descritores"?g.codigo:g.nome)+" ("+g.n+")");
   bloco.append(el("small",amostra.join(" · ")+(s.grupos.length>3?" e mais "+(s.grupos.length-3):"")||"Sem mapeamento"));resumo.append(bloco)
  }
  const sec=el("section",null,"mapa-secao");sec.id="mapa-"+s.tipo;sec.tabIndex=-1;
  const cab=el("div",null,"mapa-topo");
  cab.append(el("h3",s.titulo),el("span",s.mapeadas+"/"+mapa.ativas+" mapeadas","mapa-contador"));
  sec.append(cab,el("p",s.nota,"nota-mapa"));
  for(const [idx,g] of s.grupos.entries()){
   const item=el("div",null,"mapa-item"),rotulo=el("div",null,"mapa-rotulo");
   rotulo.append(el("strong",tituloGrupo(s.tipo,g)),el("b",qtd(g.n)));
   item.append(rotulo,barra(g.n,mapa.ativas));
   const info=[papeis(g),g.dificuldade!=null?"Dificuldade "+formato(g.dificuldade)+"/10"+(g.comDificuldade!==g.n?" ("+g.comDificuldade+" de "+g.n+")":""):"",g.tri!=null?"TRI "+formato(g.tri):""].filter(Boolean);
   if(info.length)item.append(el("p",info.join(" · "),"nota-mapa"));
   const refs=el("div",null,"mapa-refs");
   for(const i of g.posicoes){
    const b=acao(numero(i),"referencia-prova",()=>ir(i));
    b.setAttribute("aria-label","Localizar questão "+(i+1)+" na prova");refs.append(b)
   }
   item.append(refs);item.hidden=idx>=5;sec.append(item)
  }
  if(s.grupos.length>5){
   const expandir=acao("Ver todos os grupos ("+s.grupos.length+")","text-btn mais-grupos",()=>{
    const aberto=expandir.getAttribute("aria-expanded")==="true";
    sec.querySelectorAll(".mapa-item").forEach((el,i)=>el.hidden=aberto&&i>=5);
    expandir.setAttribute("aria-expanded",String(!aberto));expandir.textContent=aberto?"Ver todos os grupos ("+s.grupos.length+")":"Mostrar menos"
   });
   expandir.setAttribute("aria-expanded","false");sec.append(expandir)
  }
  if(s.faltam.length){
   const editavel=["habilidades","descritores","bncc"].includes(s.tipo);
   const falta=el("details",null,"mapa-falta");falta.open=!s.mapeadas&&editavel;
   falta.append(el("summary",qtd(s.faltam.length)+" sem mapeamento"));
   if(editavel)falta.append(el("p","Selecione uma questão para preencher a ficha.","nota-mapa"));
   const refs=el("div",null,"mapa-refs");
   for(const i of s.faltam){
    const b=acao(numero(i),"referencia-prova",()=>editavel?editar(i):ir(i));
    b.setAttribute("aria-label",(editavel?"Editar ficha da questão ":"Localizar questão ")+(i+1));refs.append(b)
   }
   falta.append(refs);sec.append(falta)
  }
  lista.append(sec)
 }
 resumo.append(el("p","As barras mostram quantas questões ativas têm cada informação. Os números entre parênteses contam as questões por tema ou habilidade.","nota-mapa"))
}
