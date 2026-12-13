import {AREAS,LETTERS,key,getOverview,loadYear} from "./data.js";
import {embedLight,rankSemantic} from "./semantic.js";
import {escolherBNCC,listarBNCC} from "./bncc.js";
import {interpretarPedido,candidatas,classificar} from "./sugestoes.js";
import {fichaLocal} from "./descritores.js";
import {contentReady} from "./content.js";
import {prepararDitado} from "./ditado.js";
import {urlPortal} from "./navegacao.js";

const el=(t,v,c)=>{const x=document.createElement(t);if(v!=null)x.textContent=v;if(c)x.className=c;return x};
const ref=q=>"ENEM "+q.ano+" · "+q.area+" · "+(q.printed?"Q"+q.printed:"Item "+q.id);
const niveis={"":"Todos os níveis",auto:"Pelo pedido",leve:"Fácil ou muito fácil",alto:"Difícil ou muito difícil","0":"Muito fácil","1":"Fácil","2":"Média","3":"Difícil","4":"Muito difícil"};
const edicoes=new Map();
function carregar(ano){
 if(!edicoes.has(ano))edicoes.set(ano,loadYear(ano).catch(e=>{edicoes.delete(ano);throw e}));
 return edicoes.get(ano)
}

export function iniciarPlanejador({dados,adicionar,hydrate,imagem}){
 const root=document.getElementById("planejar");
 root.innerHTML='<details class="pl-caixa"><summary id="pl-abrir">'+
 '<svg class="ic" aria-hidden="true"><use href="#i-stars"/></svg><strong>Sugerir questões</strong><span>Descreva a prova por texto ou voz</span></summary>'+
 '<div class="pl-corpo"><div class="pl-entrada"><div class="pl-texto">'+
 '<label for="pl-pedido">O que você quer avaliar?</label>'+
 '<textarea rows="4" id="pl-pedido" maxlength="2400" placeholder="Quero seis questões de Geografia para o 2º ano, sobre urbanização e migrações. A turma trabalhou com mapas e gráficos."></textarea>'+
 '<div class="pl-exemplos"><button type="button" id="pl-ditar" class="btn quiet" aria-describedby="pl-voz">Ditar</button>'+
 '<button type="button" class="text-btn" id="pl-exemplo">Usar exemplo</button><button type="button" id="pl-limpar" class="text-btn">Limpar</button></div>'+
 '<small id="pl-voz" role="status"></small></div>'+
 '<div class="pl-escolhas"><label>Área<select id="pl-area"><option value="auto">Pelo pedido</option><option value="">Todas as áreas</option></select></label>'+
 '<label>Dificuldade<select id="pl-nivel"></select></label>'+
 '<button type="button" id="pl-bncc" class="btn quiet">Escolher BNCC</button><button type="button" id="pl-buscar" class="btn primary">Sugerir agora</button>'+
 '<small>Digite um tema ou selecione uma habilidade. A busca se atualiza enquanto você escreve.</small></div></div>'+
 '<div id="pl-codigos"></div><div class="pl-retorno"><div id="pl-leitura"></div><div id="pl-status" role="status" aria-live="polite"></div></div>'+
 '<div id="pl-revisao" hidden><div class="pl-selecao"><button type="button" class="text-btn" id="pl-todas">Selecionar sugestões</button>'+
 '<label id="pl-salvar-bncc"><input type="checkbox" id="pl-vincular">Vincular a BNCC escolhida a todas as questões marcadas</label>'+
 '<button type="button" class="btn primary" id="pl-adicionar" disabled>Adicionar à prova</button></div>'+
 '<div id="pl-lista"></div><div class="pl-fim"><button type="button" id="pl-mais" class="btn quiet">Ver mais sugestões</button><button type="button" class="btn quiet" id="pl-rever" hidden>Revisar seleção</button></div></div></div></details>';
 const $=k=>root.querySelector("#pl-"+k),caixa=root.querySelector("details"),pedido=$("pedido"),status=$("status"),lista=$("lista");
 for(const [a,nome] of Object.entries(AREAS))$("area").add(new Option(nome,a));
 for(const n of ["auto","","leve","2","alto","0","1","3","4"])$("nivel").add(new Option(niveis[n],n));
 let escolhidas=[],resultados=[],visiveis=0,rodada=0,timer,plano=null;
 const marcadas=new Set();
 function marcar(){
  const n=marcadas.size;
  $("adicionar").disabled=!n;
  $("rever").hidden=!n;
  $("rever").textContent="Revisar seleção ("+n+") ↑";
  $("adicionar").textContent=n?"Adicionar "+n+(n===1?" questão":" questões"):"Adicionar à prova";
  $("todas").textContent=n===visiveis?"Limpar seleção":"Marcar as "+visiveis+" visíveis";
  if(visiveis===1&&!n)$("todas").textContent="Marcar a questão"
 }
 async function previa(d,q){
  if(!d.open||d.childElementCount>1)return;
  const corpo=el("div","Carregando o enunciado…","pl-enunciado");d.append(corpo);
  try{
   const {content:c}=await hydrate(q);
   if(!contentReady(c))throw Error();
   corpo.replaceChildren();
   if(c.modo==="facsimile"&&c.facsimile)corpo.append(imagem(c.facsimile));
   else{
    for(const valor of [c.texto_base,c.referencia])if(valor)corpo.append(el("p",String(valor).replace(/\*\*([^*]+)\*\*/g,"$1")));
    for(const fig of (c.imagens||[]).filter(x=>x.slot!=="comando"))corpo.append(imagem(fig));
    if(c.comando)corpo.append(el("strong",c.comando));
    for(const fig of (c.imagens||[]).filter(x=>x.slot==="comando"))corpo.append(imagem(fig));
    for(const l of LETTERS){
     const linha=el("div",null,"pl-alt");linha.append(el("b",l),el("span",c.alternativas?.[l]||""));
     for(const fig of c.altImages?.[l]||[])linha.append(imagem(fig));
     corpo.append(linha)
    }
   }
  }catch{corpo.textContent="Não foi possível exibir o enunciado agora. Confira a questão no banco antes de usar."}
  const link=el("a","Abrir questão e estatísticas em outra aba");link.href=urlPortal("banco",{ano:q.ano,area:q.area,id:q.id});link.target="_blank";link.rel="noopener noreferrer";corpo.append(link)
 }
 function mostrar(quantidade){
  const antes=visiveis;
  visiveis=Math.min(antes+quantidade,resultados.length);
  for(const r of resultados.slice(antes,visiveis)){
   const {q,k,d}=r;
   const row=el("article",null,"pl-item"),label=el("label"),marcarItem=el("input"),info=el("span",null,"pl-detalhe");
   marcarItem.type="checkbox";marcarItem.setAttribute("aria-label","Selecionar "+ref(q));marcarItem.value=k;
   marcarItem.onchange=()=>{marcarItem.checked?marcadas.add(k):marcadas.delete(k);marcar()};
   const tags=el("span",null,"pl-tags");
   tags.append(el("b",ref(q)));
   if(d)tags.append(el("span",d.label+" · "+d.score.toLocaleString("pt-BR",{maximumFractionDigits:1})+"/10 · TRI "+Math.round(d.b)));
   else tags.append(el("span","Dificuldade indisponível"));
   info.append(tags,el("strong",r.temas[0]||r.disciplina));
   if(r.trecho)info.append(el("span",r.trecho.slice(0,230),"pl-trecho"));
   info.append(el("small",r.motivo));
   label.append(marcarItem,info);
   const dmais=el("details");dmais.append(el("summary","Ler questão"));dmais.ontoggle=()=>previa(dmais,q);
   row.append(label,dmais);lista.append(row)
  }
  $("mais").hidden=visiveis>=resultados.length;
  marcar();
  if(antes)lista.children[antes]?.querySelector("input").focus()
 }
 function opcoes(){
  return interpretarPedido(pedido.value,{codigos:escolhidas,area:$("area").value,nivel:$("nivel").value})
 }
 function limparResultados(){
  $("revisao").hidden=true;lista.replaceChildren();$("vincular").checked=false;
  visiveis=0;resultados=[];marcadas.clear();status.textContent="";$("leitura").replaceChildren()
 }
 function agendar(agora=false){
  clearTimeout(timer);const token=++rodada;
  limparResultados();plano=opcoes();
  const p=plano;
  $("codigos").replaceChildren();listarBNCC($("codigos"),p.objetivos.map(h=>h.codigo));
  $("bncc").textContent=escolhidas.length?"Editar BNCC ("+escolhidas.length+")":"Escolher BNCC";
  if(p.erros.length){status.textContent=p.erros.join(" ");return}
  if(!p.palavras.length&&!p.objetivos.length&&!p.areas.length){
   if(agora||pedido.value.trim())status.textContent="Inclua um assunto, uma área ou um código da BNCC para começar.";
   return
  }
  for(const t of [...p.areas.map(a=>AREAS[a]),...p.edicoes.map(y=>"ENEM "+y),p.nivel?niveis[p.nivel]:"",p.quantidade?p.quantidade+(p.quantidade===1?" questão":" questões"):""].filter(Boolean))$("leitura").append(el("span",t));
  timer=setTimeout(()=>buscar(token,p),agora?0:510)
 }
 async function buscar(token,p){
  const atual=()=>token===rodada&&caixa.open&&!root.closest("[hidden]");
  if(!atual())return;
  status.textContent="Consultando as edições do ENEM…";
  try{
   const ov=await getOverview();
   const anos=ov.years.filter(y=>!p.edicoes.length||p.edicoes.includes(y));
   if(!anos.length){if(atual())status.textContent="Essa edição não está disponível no banco.";return}
   const questoes=[];let falhas=0;
   for(let i=0;i<anos.length;i+=4){
    if(!atual())return;
    const lote=await Promise.allSettled(anos.slice(i,i+4).map(carregar));
    for(const r of lote)r.status==="fulfilled"?questoes.push(...r.value.list):falhas++;
    if(!atual())return;
    status.textContent="Consultando edições · "+Math.min(i+4,anos.length)+" de "+anos.length
   }
   if(!questoes.length)throw Error();
   const config=dados();
   const candidatasAgora=candidatas(questoes,p,config);
   let semantica=new Map();
   if(p.consulta&&config.contextual&&candidatasAgora.length){
    status.textContent="Comparando os temas e o sentido da descrição…";
    try{
     const vetor=await embedLight(p.consulta);
     if(!atual())return;
     semantica=await rankSemantic(candidatasAgora,vetor)
    }catch{/* Busca por palavras e temas continua sem o índice contextual. */}
   }
   if(!atual())return;
   resultados=classificar(candidatasAgora,p,{...config,vinculos:q=>fichaLocal(q).bncc||[],semantica});
   const n=resultados.length;
   const aviso=falhas?" "+falhas+" edições indisponíveis.":"";
   if(!n){status.textContent="Nenhuma questão nova com esses critérios. Experimente outros termos ou amplie a área e a dificuldade."+aviso;return}
   $("revisao").hidden=false;$("salvar-bncc").hidden=!p.objetivos.length;
   mostrar(Math.min(p.quantidade||6,30));
   status.textContent=(semantica.size?"Busca contextual e por termos. ":"Busca por termos e temas. ")+
    (p.quantidade>n?"Encontrei "+n+" de "+p.quantidade+" questões pedidas. ":"")+
    "Confira as sugestões antes de adicionar à prova."+(p.objetivos.length?" A semelhança com a BNCC precisa ser confirmada.":"")+aviso;
  }catch{if(atual())status.textContent="Não foi possível carregar o acervo. Verifique a conexão e tente novamente."}
 }
 const parar=prepararDitado(pedido,$("ditar"),$("voz"),()=>agendar());
 pedido.oninput=()=>agendar();$("area").onchange=$("nivel").onchange=()=>agendar(true);
 $("exemplo").onclick=()=>{parar();pedido.value=pedido.placeholder;agendar(true);pedido.focus()};
 $("limpar").onclick=()=>{
  parar();pedido.value="";escolhidas=[];$("area").value=$("nivel").value="auto";agendar();pedido.focus()
 };
 $("bncc").onclick=()=>{parar();escolherBNCC(escolhidas,lista=>{escolhidas=lista;agendar(true)},{titulo:"O que a prova deve avaliar?",acao:"Usar na busca",aviso:"Escolha habilidades para orientar as sugestões. Você decide depois se quer vinculá-las às questões."})};
 $("buscar").onclick=()=>{parar();agendar(true)};
 $("todas").onclick=()=>{
  const marcarTudo=marcadas.size<visiveis;
  lista.querySelectorAll("input[type=checkbox]").forEach(b=>{
   b.checked=marcarTudo;marcarTudo?marcadas.add(b.value):marcadas.delete(b.value)
  });
  marcar()
 };
 $("mais").onclick=()=>mostrar(6);
 $("rever").onclick=()=>{
  $("adicionar").focus({preventScroll:true});$("adicionar").scrollIntoView({block:"center"})
 };
 $("adicionar").onclick=()=>{
  const selecionadas=resultados.filter(r=>marcadas.has(r.k)).map(r=>r.q);
  if(!selecionadas.length)return;
  parar();
  try{
   adicionar(selecionadas,$("vincular").checked?plano.objetivos.map(h=>h.codigo):[]);
   caixa.open=false;limparResultados();$("abrir").focus({preventScroll:true});$("abrir").scrollIntoView({block:"nearest"})
  }catch(e){status.textContent=e.message}
 };
 function suspender(){parar();clearTimeout(timer);rodada++}
 caixa.ontoggle=()=>{if(!caixa.open)suspender();else agendar()};
 function abrir(){caixa.open=true;pedido.focus({preventScroll:true});pedido.scrollIntoView({block:"nearest"})}
 return {abrir,suspender,aoVoltar(){if(caixa.open)agendar(true)}}
}
