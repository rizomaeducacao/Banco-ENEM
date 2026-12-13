import {DADOS_BNCC} from "./bncc-dados.js";
import {fold,terms} from "./search.js";

const componentes={
 CHS:"Ciências Humanas e Sociais Aplicadas",CNT:"Ciências da Natureza e suas Tecnologias",
 MAT:"Matemática e suas Tecnologias",LGG:"Linguagens e suas Tecnologias",
 LP:"Língua Portuguesa",CO:"Computação",GE:"Geografia",HI:"História",AR:"Arte",MA:"Matemática",
 CI:"Ciências",LI:"Língua Inglesa",EF:"Educação Física",ER:"Ensino Religioso"
};
export const catalogoBNCC=Array.from(DADOS_BNCC,([codigo,{texto,pagina,anos}])=>{
 const sigla=codigo.slice(4).match(/^[A-Z]+/)[0],nome=componentes[sigla];
 const etapa=anos?"EF":"EM",serie=anos?(anos.length===1?anos[0]+"º ano":anos[0]+"º ao "+anos.at(-1)+"º ano"):"Ensino Médio";
 const subtitulo=serie+" · "+nome,base=[codigo,subtitulo,texto].join(" ");
 return {codigo,texto,pagina,anos,sigla,nome,etapa,subtitulo,indice:fold(base)+" "+terms(base).join(" ")}
});
export const porCodigo=new Map(catalogoBNCC.map(h=>[h.codigo,h]));
const semPontuacao=s=>fold(s).replace(/[^a-z0-9]/g,"");
export function filtrarBNCC(busca="",etapa="",sigla=""){
 const bruto=semPontuacao(busca);
 const tokens=/^e[fm]\d/.test(bruto)&&bruto.length<=10?[bruto]:terms(busca);
 return catalogoBNCC.filter(h=>(!etapa||h.etapa===etapa||h.anos?.includes(Number(etapa)))&&
  (!sigla||h.sigla===sigla)&&tokens.every(t=>h.indice.includes(t)))
}
export function resultadosBNCC(p,r){
 const grupos=new Map();
 p.itens.forEach((q,i)=>{
  if(!q.ficha.ativo)return;
  for(const codigo of new Set(q.ficha.bncc||[])){
   const g=grupos.get(codigo)||{codigo,texto:DADOS_BNCC.get(codigo).texto,itens:[],acertos:0,validas:0};
   const {k,n}=r.itens[i];
   g.itens.push({i,acertos:k,validas:n});g.acertos+=k;g.validas+=n;
   grupos.set(codigo,g)
  }
 });
 return [...grupos.values()].sort((a,b)=>b.itens.length-a.itens.length||a.codigo.localeCompare(b.codigo))
}
const el=(t,v,c)=>{const x=document.createElement(t);if(v!=null)x.textContent=v;if(c)x.className=c;return x};
const botao=(txt,fn,c="btn quiet")=>{const b=el("button",txt,c);b.type="button";b.onclick=fn;return b};
export function listarBNCC(box,codigos=[]){
 for(const codigo of codigos){
  const h=porCodigo.get(codigo),d=el("details",null,"bn-vinculo");
  const sum=el("summary");sum.append(el("b",codigo),el("span",h.subtitulo));
  d.append(sum,el("p",h.texto));box.append(d)
 }
}
export function escolherBNCC(inicio,confirmar,{titulo="Habilidades da BNCC",acao="Confirmar seleção",aviso=""}={}){
 const ativos=new Set(inicio||[]),d=el("dialog",null,"ed-ficha bn-dialog");
 d.setAttribute("aria-label",titulo);
 const topo=el("header",null,"dialog-head"),miolo=el("div",null,"f-corpo");
 topo.append(el("h2",titulo),botao("Cancelar",()=>d.close()));
 const filtros=el("div",null,"bn-filtros"),busca=el("input"),etapa=el("select"),comp=el("select");
 busca.type="search";busca.placeholder="Ex. migrações, mapas ou EM13CHS106";busca.autocomplete="off";
 for(const [nome,controle] of [["Código ou palavras da habilidade",busca],["Etapa ou ano",etapa],["Área ou componente",comp]]){
  const label=el("label",nome);label.append(controle);filtros.append(label)
 }
 etapa.add(new Option("Todas as etapas",""));etapa.add(new Option("Ensino Médio","EM"));
 etapa.add(new Option("Ensino Fundamental","EF"));
 for(let i=1;i<=9;i++)etapa.add(new Option(i+"º ano",String(i)));
 const marcas=el("div",null,"bn-marcas"),total=el("div",null,"bn-total"),lista=el("div",null,"bn-lista");
 total.setAttribute("role","status");
 const status=el("p",null,"f-status");status.setAttribute("role","alert");
 const mais=botao("Ver mais habilidades",()=>render(false),"btn quiet bn-mais");
 const fonte=el("small",null,"bn-fonte");
 function link(t,url){const a=el("a",t);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a}
 fonte.append("BNCC 2018 e Computação 2022 · Dados adaptados de ",link("bncc.dev (Profy)","https://github.com/bncc-dev/bncc-dados")," · ",link("CC BY 4.0","https://creativecommons.org/licenses/by/4.0/deed.pt-br"));
 const footer=el("footer",null,"f-acoes"),selecionadas=el("span");
 const salvar=botao(acao,()=>{
  try{confirmar([...ativos]);d.close()}catch(e){status.textContent=e.message}
 },"btn primary bn-confirmar");
 footer.append(selecionadas,salvar);
 function atualizar(){
  marcas.replaceChildren();status.textContent="";
  for(const codigo of ativos){
   const b=botao(codigo+" ×",()=>{ativos.delete(codigo);atualizar();busca.focus()},"bn-remover");
   b.setAttribute("aria-label","Remover "+codigo);b.title=porCodigo.get(codigo).texto;marcas.append(b)
  }
  selecionadas.textContent=ativos.size+(ativos.size===1?" selecionada":" selecionadas");
  lista.querySelectorAll("input").forEach(x=>x.checked=ativos.has(x.value))
 }
 let resultados=[],fim=0;
 function render(reiniciar=true){
  if(reiniciar){
   resultados=filtrarBNCC(busca.value,etapa.value,comp.value);fim=0;lista.replaceChildren();
   total.textContent=resultados.length?resultados.length.toLocaleString("pt-BR")+(resultados.length===1?" habilidade encontrada":" habilidades encontradas"):"Nenhuma habilidade encontrada. Confira o código ou limpe os filtros."
  }
  const antes=fim;fim=Math.min(fim+20,resultados.length);
  for(const h of resultados.slice(antes,fim)){
   const linha=el("label"),cx=el("input"),conteudo=el("span");
   cx.type="checkbox";cx.value=h.codigo;cx.checked=ativos.has(h.codigo);
   cx.onchange=()=>{cx.checked?ativos.add(h.codigo):ativos.delete(h.codigo);atualizar()};
   conteudo.append(el("b",h.codigo),el("small",h.subtitulo+" · p. "+h.pagina),el("span",h.texto));
   linha.append(cx,conteudo);lista.append(linha)
  }
  mais.hidden=fim>=resultados.length;
  if(!reiniciar)lista.children[antes]?.querySelector("input").focus()
 }
 function opcoes(){
  const anterior=comp.value,existentes=new Set(filtrarBNCC("",etapa.value).map(h=>h.sigla));
  comp.replaceChildren(new Option("Todas as áreas",""));
  for(const s of [...existentes].sort((a,b)=>componentes[a].localeCompare(componentes[b],"pt-BR")))comp.add(new Option(componentes[s],s));
  if(existentes.has(anterior))comp.value=anterior;
  render()
 }
 busca.oninput=comp.onchange=()=>render();etapa.onchange=opcoes;
 if(aviso)miolo.append(el("p",aviso,"muted"));
 miolo.append(filtros,marcas,total,lista,mais,fonte);d.append(topo,miolo,status,footer);
 document.body.append(d);d.addEventListener("close",()=>d.remove(),{once:true});
 opcoes();atualizar();d.showModal();busca.focus()
}
