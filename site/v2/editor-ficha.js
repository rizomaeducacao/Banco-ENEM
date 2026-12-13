import {urlPortal} from "./navegacao.js";
import {OPCOES,fichaLocal,listaDescritores,validarProposta,linkProposta,minhasFichas,salvarFichas,vocabulario,PREFIXO_FICHA,validarCatalogo} from "./descritores.js";
import {saveFile} from "./export.js";

const el=(t,v,c)=>{const x=document.createElement(t);if(v!=null)x.textContent=v;if(c)x.className=c;return x};
function botao(txt,fn,c="btn quiet"){const x=el("button",txt,c);x.type="button";x.onclick=fn;return x}
function modal(titulo){
 const d=el("dialog",null,"ed-ficha"),top=el("header",null,"dialog-head"),body=el("div",null,"f-corpo"),footer=el("footer",null,"f-acoes");
 const h=el("h2",titulo);h.id="f-titulo";d.setAttribute("aria-labelledby",h.id);
 top.append(h,botao("Fechar",()=>d.close()));const status=el("p",null,"f-status");status.setAttribute("role","status");
 d.append(top,body,status,footer);document.body.append(d);d.onclose=()=>d.remove();d.showModal();
 return {d,body,footer,status}
}
function input(parent,rotulo,valor,tam,linhas=0){
 const label=el("label",rotulo),x=el(linhas?"textarea":"input");
 x.value=valor||"";x.maxLength=tam;if(linhas)x.rows=linhas;label.append(x);parent.append(label);return x
}
function propor(p){
 const {body,footer,status}=modal("Revisão pública"),link=linkProposta(p);
 body.append(el("p","Revise o conteúdo antes de continuar. A proposta será pública com seu usuário do GitHub quando você confirmar a publicação lá. Não inclua dados de estudantes, turmas ou avaliações."));
 const ta=el("textarea");ta.readOnly=true;ta.rows=13;ta.value=link.corpo;ta.setAttribute("aria-label","Conteúdo da proposta");body.append(ta);
 if(link.copiar)body.append(el("p","A proposta é longa. Copie o texto e cole no corpo da nova issue."));
 const a=el("a","Abrir no GitHub","btn primary");a.href=link.url;a.target="_blank";a.rel="noreferrer noopener";
 footer.append(botao("Copiar proposta",async()=>{try{await navigator.clipboard.writeText(link.corpo);status.textContent="Copiada."}catch{ta.select();status.textContent="Selecione Copiar no seu dispositivo."}}),a)
}
function editar(f,c,refresh){
 const {d,body,footer,status}=modal("Ficha da questão");
 const lista=el("datalist");lista.id="f-codigos";let termos=new Map();
 try{termos=vocabulario()}catch{}
 for(const [k,v] of termos)lista.append(new Option(v,k));body.append(lista);
 body.append(el("p",f.chave+" · "+(f.habilidade?.texto||"Sem texto de habilidade na matriz."),"muted"));
 if(c?.texto_base||c?.comando){
  const base=el("details",null,"f-base");
  base.append(el("summary","Consultar o enunciado"));
  for(const v of [c.texto_base,c.comando])if(v)base.append(el("p",v));
  body.append(base)
 }
 const tarefa=input(body,"O que a questão pede",f.tarefa,300,2);
 const area=el("div"),linhas=[],opcoes={},add=botao("+ Descritor secundário",()=>linha(null));
 body.append(area,add,el("h3","Evidências por alternativa"),el("p","Para cada descritor, escolha +1 (favorável), 0 (sem evidência) ou −1 (contrária). Um erro pode ser neutro. As hipóteses são opcionais.","muted"));
 for(const l of OPCOES){
  const a=el("section",null,"f-alt"),s=el("div",null,"f-sinais");
  a.append(el("strong",l+(l===f.gabarito?" · Gabarito":"")+(c?.alternativas?.[l]?" — "+c.alternativas[l]:"")));
  opcoes[l]={hipotese:input(a,"O que essa escolha pode indicar",f.alternativas[l].hipotese,320,2),s};a.append(s);body.append(a)
 }
 function linha(desc,i){
  const row=el("div",null,"f-linha"),principal=!linhas.length;
  const code=input(row,"Código",desc?.codigo,36),txt=input(row,principal?"Descritor principal":"Descritor secundário",desc?.texto,220,2);
  code.setAttribute("list",lista.id);code.autocomplete="off";code.spellcheck=false;
  if(principal)code.id="f-principal";
  const sinais={};
  const entry={row,code,txt,sinais};linhas.push(entry);
  if(!principal)row.append(botao("Remover",()=>{
   row.remove();for(const s of Object.values(sinais))s.parentNode.remove();linhas.splice(linhas.indexOf(entry),1);add.disabled=false
  }));
  for(const l of OPCOES){
   const label=el("label"),s=el("select");
   for(const [value,name] of [[0,"0 · Neutra"],[1,"+1 · Favorável"],[-1,"−1 · Contrária"]])s.add(new Option(name,value));
   s.value=String(f.alternativas[l].sinais[i]??0);label.append(el("span"),s);sinais[l]=s;opcoes[l].s.append(label)
  }
  function sync(){const k=code.value.toUpperCase().trim();for(const [l,s] of Object.entries(sinais)){
   const rotulo=k||(principal?"Principal":"Secundário");s.parentNode.firstChild.textContent=rotulo;s.setAttribute("aria-label","Alternativa "+l+" · "+rotulo)
  }}
  code.oninput=sync;code.onchange=()=>{const nome=termos.get(code.value.trim().toUpperCase());if(nome)txt.value=nome;sync()};sync();area.append(row);add.disabled=linhas.length>=6
 }
 linha(f.principal,0);f.secundarios.forEach((x,i)=>linha(x,i+1));
 const verificar=input(body,"Pergunta para verificar o raciocínio",f.verificar,240,2);
 const save=botao("Salvar neste navegador",()=>{
  try{
   const vazia=linhas.length===1&&!linhas[0].code.value.trim()&&!linhas[0].txt.value.trim();
   if(vazia&&Object.values(linhas[0].sinais).some(s=>Number(s.value)))throw Error("Defina o descritor antes de usar sinais.");
   const defs=vazia?[]:linhas.map(r=>({codigo:r.code.value,texto:r.txt.value}));
   const alternativas=Object.fromEntries(OPCOES.map(l=>[l,{hipotese:opcoes[l].hipotese.value,sinais:vazia?[]:linhas.map(x=>Number(x.sinais[l].value))}]));
   const p=validarProposta({...f,principal:defs[0]||null,secundarios:defs.slice(1),tarefa:tarefa.value,verificar:verificar.value,alternativas});
   if(!p.principal&&!p.tarefa&&!p.verificar&&!Object.values(p.alternativas).some(a=>a.hipotese))throw Error("Preencha ao menos um campo para salvar.");
   salvarFichas({[p.chave]:p});d.close();refresh()
  }catch(e){status.textContent=e.message}
 },"btn primary");save.id="f-salvar";footer.append(save)
}
export function exibirFicha(box,q,c,skill){
 const f=fichaLocal(q,skill),ds=listaDescritores(f),refresh=()=>exibirFicha(box,q,c,skill);
 box.replaceChildren();
 const top=el("div",null,"f-top"),btn=botao(f.origem==="pendente"?"Preencher ficha":"Editar ficha",()=>editar(f,c,refresh),"btn primary");btn.id="f-editar";
 top.append(el("span",({local:"Versão local",revisada:"Revisada",pendente:"A preencher"})[f.origem],"f-etiqueta"),btn);box.append(top);
 if(f.habilidade)box.append(el("h4","Matriz ENEM · "+f.habilidade.codigo),el("p",f.habilidade.texto||"Sem texto disponível."));
 if(f.tarefa)box.append(el("h4","Tarefa"),el("p",f.tarefa));
 box.append(el("h3","Descritor principal"),el("p",f.principal?f.principal.codigo+" · "+f.principal.texto:"Ainda sem descritor. A habilidade da matriz serve de referência para o preenchimento."));
 if(f.secundarios.length){box.append(el("h4","Secundários"));for(const d of f.secundarios)box.append(el("p",d.codigo+" · "+d.texto))}
 box.append(el("h3","Alternativas"),el("p",f.ativo?"Uma marcação pode sugerir diferentes raciocínios. Confirme a hipótese com o estudante.":"Item excluído da correção e dos indicadores.","muted"));
 for(const l of OPCOES){
  const a=f.alternativas[l],row=el("div",null,"f-resposta"),b=el("b",l,l===f.gabarito?"f-certa":""),t=el("div");
  if(l===f.gabarito)t.append(el("strong","Gabarito"));
  if(c?.alternativas?.[l])t.append(el("p",c.alternativas[l]));
  t.append(el("p",a.hipotese||"Sem hipótese registrada.",a.hipotese?"f-nota":"muted"));
  if(ds.length)t.append(el("small",ds.map((d,i)=>d.codigo+" "+(a.sinais[i]>0?"+1":a.sinais[i])).join("   /   ")));
  row.append(b,t);box.append(row)
 }
 if(f.verificar)box.append(el("h4","Para verificar"),el("p",f.verificar));
 const actions=el("div",null,"f-acoes");
 if(f.origem==="local")actions.append(botao("Propor revisão pelo GitHub",()=>propor(f),"btn primary"),botao("Descartar edição local",()=>{if(confirm("Voltar à versão pública desta questão?")){localStorage.removeItem(PREFIXO_FICHA+f.chave);refresh()}}));
 const file=el("input");file.type="file";file.hidden=true;file.accept=".json";file.onchange=async()=>{
  try{
   if(!file.files.length)return;
   const dados=validarCatalogo(JSON.parse(await file.files[0].text()));
   if(confirm("Importar "+Object.keys(dados).length+" ficha(s)? Versões locais das mesmas questões serão substituídas.")){salvarFichas(dados);refresh()}
  }catch(e){alert("Arquivo incompatível. "+e.message)}finally{file.value=""}
 };
 actions.append(botao("Baixar minhas fichas",()=>saveFile(JSON.stringify(minhasFichas(),null,2),"minhas-fichas.json","application/json")),botao("Importar fichas",()=>file.click()),file);
 const l=el("a","Abrir painel de aprendizagem","f-link");l.href=urlPortal("aprendizagem");l.dataset.portal="aprendizagem";
 box.append(actions,el("p","Você pode usar a edição local na sua prova. Para integrar uma revisão ao acervo público, confirme a proposta no GitHub.","muted"),l)
}
