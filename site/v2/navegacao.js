// O clássico é a apresentação padrão. Links explícitos conservam a outra apresentação.
export const visualAtual=()=>document.documentElement.dataset.layout==="internacional"?"internacional":"classico";
export function urlPortal(pagina,params="",hash="",visual=visualAtual()){
 const paths={inicio:"./",banco:visual==="internacional"?"./internacional.html":"./banco.html",aprendizagem:"./aprendizagem.html",integrar:"./integrar.html"};
 if(!Object.hasOwn(paths,pagina))throw Error("Página desconhecida");
 const args=new URLSearchParams(params);
 args.delete("visual");
 if(pagina!=="banco"&&visual==="internacional")args.set("visual","internacional");
 return paths[pagina]+(args.size?"?"+args.toString():"")+(hash||"");
}
export function atualizarLinks(){
 const visual=visualAtual(),next=visual==="internacional"?"classico":"internacional";
 for(const a of document.querySelectorAll("a[data-portal]")){
  const old=new URL(a.getAttribute("href"),location.href);
  a.href=urlPortal(a.dataset.portal,old.searchParams,old.hash,visual);
 }
 for(const a of document.querySelectorAll("a[data-trocar-visual]")){
  const page=document.documentElement.dataset.page;
  const args=new URLSearchParams(location.search);
  if(page&&page!=="banco")a.href=urlPortal(page,args,location.hash,next);
  else a.href=urlPortal("banco",args,"",next);
  a.textContent=next==="internacional"?"Visual tipográfico":"Visual clássico";
  a.setAttribute("aria-label",next==="internacional"?"Usar o estilo tipográfico internacional":"Usar o visual clássico");
 }
}
export function iniciarNavegacao(){
 atualizarLinks();
 if(document.documentElement.dataset.page!=="banco"){
  for(const a of document.querySelectorAll("[data-trocar-visual]")){
   a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault();
    const next=visualAtual()==="internacional"?"classico":"internacional";
    history.replaceState(null,"",a.href);
    document.documentElement.dataset.layout=next;
    atualizarLinks()
   }
  }
 }
}
export function atualizarTrocaBanco(q,aba){
 const visual=visualAtual()==="internacional"?"classico":"internacional";
 const params={ano:q.ano,area:q.area,id:q.id};
 if(aba&&aba!=="question")params.aba=aba;
 for(const a of document.querySelectorAll("[data-trocar-visual],#edition-switch"))a.href=urlPortal("banco",params,"",visual)
}
