import {escolherBNCC,listarBNCC} from "./bncc.js";
import {urlPortal} from "./navegacao.js";
import {incluirHabilidades,niveis,rotuloPeso,leituraAlternativa,sugerirHabilidades} from "./habilidades.js";
import {vincularBNCC,HABILIDADES_BASE,MAX_HABILIDADES,validarHabilidades,validarFichaDaProva,OPCOES,fichaLocal,listaDescritores,validarProposta,linkProposta,minhasFichas,salvarFichas,vocabulario,PREFIXO_FICHA,validarCatalogo} from "./descritores.js";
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
function campoPeso(box,valor=0){
 const bloco=el("div",null,"f-peso"),label=el("label"),titulo=el("span"),s=el("select"),manual=el("input");
 for(const [v,nome] of niveis)s.add(new Option(nome,String(v)));
 s.add(new Option("Ajustar peso…","livre"));
 manual.type="number";manual.min="-1";manual.max="1";manual.step="any";manual.placeholder="De −1 a +1";
 s.value=niveis.some(([v])=>v===valor)?String(valor):"livre";manual.value=String(valor);
 function valorAtual(){return s.value==="livre"?manual.valueAsNumber:Number(s.value)}
 function cor(){
  const v=valorAtual();bloco.dataset.direcao=v>0?"favoravel":v<0?"contraria":"neutra";
  manual.hidden=s.value!=="livre";s.title=Number.isFinite(v)?rotuloPeso(v):"Informe o peso"
 }
 s.onchange=()=>{cor();if(!manual.hidden)manual.focus()};manual.oninput=cor;
 label.append(titulo,s);bloco.append(label,manual);box.append(bloco);cor();
 return {bloco,valor:valorAtual,nome(txt){
  titulo.textContent=txt;
  const nome="Alternativa "+box.dataset.letra+" · "+txt;
  s.setAttribute("aria-label",nome);manual.setAttribute("aria-label",nome+" · Peso de −1 a +1")
 }}
}
export function editarFicha(f,c,refresh,config={}){
 const avaliacao=!!config.salvar,{d,body,footer,status}=modal(avaliacao?"Ficha · "+config.titulo:"Ficha da questão");
 const lista=el("datalist");lista.id="f-codigos";let termos=new Map(),extras=new Map();
 try{termos=vocabulario();extras=vocabulario(true)}catch{}
 for(const ficha of config.fichas||[]){
  for(const x of listaDescritores(ficha))termos.set(x.codigo,x.texto);
  for(const x of ficha.habilidades||[])extras.set(x.codigo,x.texto)
 }
 for(const [k,v] of termos)lista.append(new Option(v,k));body.append(lista);
 body.append(el("p",avaliacao?"As alterações valem para esta avaliação e atualizam o painel.":f.chave+" · "+(f.habilidade?.texto||"Sem texto de habilidade na matriz."),"muted"));
 if(c?.texto_base||c?.comando){
  const base=el("details",null,"f-base");base.append(el("summary","Consultar o enunciado"));
  for(const v of [c.texto_base,c.comando])if(v)base.append(el("p",v));body.append(base)
 }
 if(c?.tema)body.append(el("strong",c.tema));
 const area=el("div"),linhas=[],opcoes={},add=botao("+ Descritor secundário",()=>linha(null));
 const habilidades=el("section",null,"f-escolha"),escolhas=el("div",null,"f-chips"),selecionadas=el("div",null,"f-selecionadas");
 const sugestoes=sugerirHabilidades(c),ativas=new Map(),botoes=new Map();
 habilidades.append(el("h3","Habilidades necessárias"),el("p","Selecione o que a questão exige. Indique se cada habilidade é central ou serve de apoio. Você pode marcar várias.","muted"));
 if(sugestoes.length)habilidades.append(el("p","As sugestões vêm de palavras do enunciado. Confira antes de selecionar.","f-aviso"));
 habilidades.append(escolhas,selecionadas);
 const propria=el("details",null,"f-propria"),campos=el("div",null,"f-nova");
 propria.append(el("summary","Criar outra habilidade"),campos);habilidades.append(propria);
 const cod=input(campos,"Código","",36),nome=input(campos,"Nome da habilidade","",220);
 cod.placeholder="Ex. ORIENTACAO";nome.placeholder="Ex. Orientação espacial";
 campos.append(botao("Incluir",()=>{
  try{
   const h=validarHabilidades([{codigo:cod.value,texto:nome.value,exigencia:"central"}])[0];
   if(ativas.has(h.codigo))throw Error("Essa habilidade já está selecionada.");
   if(extras.has(h.codigo)&&extras.get(h.codigo)!==h.texto)throw Error("Já existe uma habilidade com esse código.");
   selecionar(h);if(!botoes.has(h.codigo))adicionarBotao(h);
   extras.set(h.codigo,h.texto);cod.value=nome.value="";propria.open=false
  }catch(e){status.textContent=e.message}
 }));
 let codigos=[...(f.bncc||[])];
 const curricular=el("section",null,"bn-campo"),selecionados=el("div");
 const escolher=botao("Vincular BNCC",()=>escolherBNCC(codigos,lista=>{codigos=lista;atualizarBNCC()}));
 function atualizarBNCC(){
  selecionados.replaceChildren();listarBNCC(selecionados,codigos);
  escolher.textContent=codigos.length?"Editar vínculos da BNCC":"Vincular BNCC"
 }
 atualizarBNCC();
 curricular.append(el("h3","Habilidades da BNCC"),el("p","Vincule os objetivos que a questão ajuda a avaliar. A matriz do ENEM e os pesos das alternativas permanecem separados.","muted"),selecionados,escolher);
 body.append(curricular,habilidades,el("h3","Descritores"));
 const tarefa=input(body,"O que a questão pede",f.tarefa,300,2);
 body.append(area,add,el("h3","Evidências por alternativa"),el("p","Uma mesma resposta pode sugerir que o estudante compreendeu uma parte e teve dificuldade em outra. Se a escolha não permite concluir, deixe sem evidência.","muted"));
 const ajuda=el("details",null,"f-propria");
 ajuda.append(el("summary","Como escolher a intensidade?"),el("p","Leve (0,25) quando há mais de uma explicação possível. Moderada (0,5) quando a escolha dá uma pista mais específica. Forte (1) quando a resposta exige diretamente o raciocínio. Use Ajustar peso para definir um valor de −1 a +1. O zero fica fora do índice."));
 body.append(ajuda);
 for(const l of OPCOES){
  const a=el("section",null,"f-alt"),s=el("div",null,"f-sinais"),h=el("div",null,"f-sinais");
  s.dataset.letra=h.dataset.letra=l;
  a.append(el("strong",l+(l===f.gabarito?" · Gabarito":"")+(c?.alternativas?.[l]?" — "+c.alternativas[l]:"")));
  opcoes[l]={hipotese:input(a,"O que essa escolha pode indicar",f.alternativas[l].hipotese,320,2),s,h};
  a.append(s,h);body.append(a)
 }
 function linha(desc,i){
  const row=el("div",null,"f-linha"),principal=!linhas.length;
  const code=input(row,"Código",desc?.codigo,36),txt=input(row,principal?"Descritor principal":"Descritor secundário",desc?.texto,220,2);
  code.setAttribute("list",lista.id);code.autocomplete="off";code.spellcheck=false;
  if(principal)code.id="f-principal";
  const sinais={},entry={row,code,txt,sinais};linhas.push(entry);
  if(!principal)row.append(botao("Remover",()=>{
   row.remove();for(const s of Object.values(sinais))s.bloco.remove();linhas.splice(linhas.indexOf(entry),1);add.disabled=false
  }));
  for(const l of OPCOES)sinais[l]=campoPeso(opcoes[l].s,f.alternativas[l].sinais[i]??0);
  function sync(){
   const k=code.value.toUpperCase().trim();
   for(const s of Object.values(sinais)){
    s.nome(k||(principal?"Principal":"Secundário"));
    s.bloco.hidden=!k&&!txt.value.trim()&&principal
   }
  }
  txt.oninput=code.oninput=sync;code.onchange=()=>{const nome=termos.get(code.value.trim().toUpperCase());if(nome)txt.value=nome;sync()};
  sync();area.append(row);add.disabled=linhas.length>=6
 }
 function remover(h){
  const entry=ativas.get(h.codigo);
  if(Object.values(entry.sinais).some(s=>s.valor()!==0)&&!confirm("Remover esta habilidade e seus pesos de A a E?"))return;
  entry.row.remove();for(const s of Object.values(entry.sinais))s.bloco.remove();
  ativas.delete(h.codigo);botoes.get(h.codigo).setAttribute("aria-pressed","false");status.textContent=""
 }
 function selecionar(h,i){
  if(ativas.size>=MAX_HABILIDADES)throw Error("Use até "+MAX_HABILIDADES+" habilidades por questão.");
  const row=el("div",null,"f-exigencia"),papel=el("select"),sinais={};
  papel.add(new Option("Central","central"));papel.add(new Option("De apoio","apoio"));
  papel.value=h.exigencia||"central";papel.setAttribute("aria-label","Papel de "+h.texto);
  const tirar=botao("Remover",()=>remover(h));tirar.setAttribute("aria-label","Remover "+h.texto);
  row.append(el("span",h.texto),papel,tirar);selecionadas.append(row);
  for(const l of OPCOES){
   const sinal=campoPeso(opcoes[l].h,i==null?0:f.alternativas[l].sinais_habilidades[i]);
   sinal.nome(h.texto);sinais[l]=sinal
  }
  ativas.set(h.codigo,{h,row,papel,sinais});botoes.get(h.codigo)?.setAttribute("aria-pressed","true");status.textContent=""
 }
 function adicionarBotao(h){
  const b=botao(h.texto,()=>{
   try{ativas.has(h.codigo)?remover(h):selecionar(h)}catch(e){status.textContent=e.message}
  },"f-chip");
  b.setAttribute("aria-pressed",String(ativas.has(h.codigo)));b.dataset.habilidade=h.codigo;
  if(sugestoes.includes(h.codigo))b.append(el("small","Sugestão"));
  botoes.set(h.codigo,b);escolhas.append(b)
 }
 linha(f.principal,0);f.secundarios.forEach((x,i)=>linha(x,i+1));
 const opcoesH=new Map(HABILIDADES_BASE.map(h=>[h.codigo,h]));
 for(const [codigo,texto] of extras)opcoesH.set(codigo,{codigo,texto});
 for(const h of f.habilidades||[])opcoesH.set(h.codigo,h);
 [...opcoesH.values()].sort((a,b)=>Number(sugestoes.includes(b.codigo))-Number(sugestoes.includes(a.codigo))).forEach(adicionarBotao);
 (f.habilidades||[]).forEach(selecionar);
 const verificar=input(body,"Pergunta para verificar o raciocínio",f.verificar,240,2);
 const save=botao(avaliacao?"Salvar na avaliação":"Salvar neste navegador",()=>{
  try{
   const vazia=linhas.length===1&&!linhas[0].code.value.trim()&&!linhas[0].txt.value.trim();
   if(vazia&&Object.values(linhas[0].sinais).some(s=>s.valor()!==0))throw Error("Defina o descritor antes de usar pesos.");
   if(cod.value.trim()||nome.value.trim())throw Error("Clique em Incluir ou limpe os campos da nova habilidade.");
   const defs=vazia?[]:linhas.map(r=>({codigo:r.code.value,texto:r.txt.value})),selecionadas=[...ativas.values()];
   const habilidades=selecionadas.map(x=>({...x.h,exigencia:x.papel.value}));
   const alternativas=Object.fromEntries(OPCOES.map(l=>[l,{hipotese:opcoes[l].hipotese.value,sinais:vazia?[]:linhas.map(x=>x.sinais[l].valor()),sinais_habilidades:selecionadas.map(x=>x.sinais[l].valor())}]));
   const validar=avaliacao?validarFichaDaProva:validarProposta;
   const p=validar({...f,versao:2,bncc:codigos,habilidades,principal:defs[0]||null,secundarios:defs.slice(1),tarefa:tarefa.value,verificar:verificar.value,alternativas});
   const vazio=!p.bncc?.length&&!p.principal&&!p.habilidades.length&&!p.tarefa&&!p.verificar&&!Object.values(p.alternativas).some(a=>a.hipotese);
   if(avaliacao)config.salvar({...p,ativo:f.ativo,habilidade:f.habilidade,origem:vazio?"pendente":"local"});
   else{
    if(vazio&&!f.bncc?.length)throw Error("Preencha ao menos um campo para salvar.");
    salvarFichas({[p.chave]:p})
   }
   d.close();refresh()
  }catch(e){status.textContent=e.message}
 },"btn primary");save.id="f-salvar";footer.append(save)
}
export function exibirFicha(box,q,c,skill){
 const f=fichaLocal(q,skill),ds=listaDescritores(f),refresh=()=>exibirFicha(box,q,c,skill);
 box.replaceChildren();
 const top=el("div",null,"f-top"),btn=botao(f.origem==="pendente"?"Preencher ficha":"Editar ficha",()=>editarFicha(f,c,refresh),"btn primary");btn.id="f-editar";
 top.append(el("span",({local:"Versão local",revisada:"Revisada",pendente:"A preencher"})[f.origem],"f-etiqueta"),btn);box.append(top);
 if(f.habilidade)box.append(el("h4","Matriz ENEM · "+f.habilidade.codigo),el("p",f.habilidade.texto||"Sem texto disponível."));
 const alterar=()=>escolherBNCC(f.bncc,lista=>{
  if(!lista.length&&!f.bncc?.length)return;
  salvarFichas({[f.chave]:vincularBNCC(f,lista)});refresh()
 },{titulo:"Vincular à BNCC",acao:"Salvar vínculos",aviso:"Marque o que esta questão permite avaliar. Os vínculos ficam neste navegador e podem ser revistos na ficha."});
 const ancoragem=document.getElementById("bncc-item");
 if(ancoragem){
  const vinculo=botao(f.bncc?.length?"Editar BNCC":"Vincular BNCC",alterar,"bn-atalho");
  ancoragem.replaceChildren(vinculo);listarBNCC(ancoragem,f.bncc)
 }
 box.append(el("h3","Habilidades da BNCC"));
 listarBNCC(box,f.bncc);
 box.append(botao(f.bncc?.length?"Editar vínculos":"Vincular BNCC",alterar));
 box.append(el("h3","Habilidades necessárias"));
 if(!f.habilidades?.length)box.append(el("p","Selecione habilidades como leitura de mapas, gráficos ou textos na ficha da questão.","muted"));
 else{
  const hs=el("div",null,"f-chips");
  for(const h of f.habilidades)hs.append(el("span",h.texto+" · "+(h.exigencia==="central"?"Central":"Apoio"),"f-tag"));
  box.append(hs)
 }
 if(f.tarefa)box.append(el("h4","Tarefa"),el("p",f.tarefa));
 box.append(el("h3","Descritor principal"),el("p",f.principal?f.principal.codigo+" · "+f.principal.texto:"Ainda sem descritor. A habilidade da matriz serve de referência para o preenchimento."));
 if(f.secundarios.length){box.append(el("h4","Secundários"));for(const d of f.secundarios)box.append(el("p",d.codigo+" · "+d.texto))}
 box.append(el("h3","Alternativas"),el("p",f.ativo?"Uma marcação pode sugerir diferentes raciocínios. Confirme a hipótese com o estudante.":"Item excluído da correção e dos indicadores.","muted"));
 for(const l of OPCOES){
  const a=f.alternativas[l],row=el("div",null,"f-resposta"),b=el("b",l,l===f.gabarito?"f-certa":""),t=el("div");
  if(l===f.gabarito)t.append(el("strong","Gabarito"));
  if(c?.alternativas?.[l])t.append(el("p",c.alternativas[l]));
  t.append(el("p",a.hipotese||"Sem hipótese registrada.",a.hipotese?"f-nota":"muted"));
  for(const leitura of leituraAlternativa(f,l,ds))t.append(el("small",leitura));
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

export function editarLote(linhas,refresh,modoBNCC=false){
 const {d,body,footer,status}=modal(modoBNCC?"Vincular BNCC em lote":"Adicionar habilidade em lote");
 const opcoes=new Map(HABILIDADES_BASE.map(h=>[h.codigo,h.texto]));
 try{for(const [k,v] of vocabulario(true))opcoes.set(k,v)}catch{}
 const campos=el("div",null,"lote-campos"),label=el("label","Habilidade"),papel=el("label","Papel na questão"),lista=el("select"),nivel=el("select");
 lista.add(new Option("Escolher habilidade",""));
 for(const [k,v] of opcoes)lista.add(new Option(v,k));
 nivel.add(new Option("Central","central"));nivel.add(new Option("De apoio","apoio"));
 label.append(lista);papel.append(nivel);campos.append(label,papel);
 let bncc=[];
 if(modoBNCC){
  const links=el("div");
  body.append(el("p","Escolha as habilidades e marque as questões correspondentes. Os vínculos anteriores serão preservados.","muted"),
   botao("Escolher habilidades da BNCC",()=>escolherBNCC(bncc,codigos=>{
    bncc=codigos;links.replaceChildren();listarBNCC(links,bncc);lista.onchange()
   }),"btn quiet bn-lote"),links)
 }else body.append(el("p","Adicione a mesma habilidade às questões selecionadas. Os pesos de A a E começam neutros. As marcações que já existem serão preservadas.","muted"),campos);
 const marcar=botao("Selecionar todas",()=>{
  const m=checks.filter(x=>!x.input.disabled),ativo=m.every(x=>x.input.checked);
  for(const {input} of m)input.checked=!ativo;atualizar()
 });
 const itens=el("div",null,"lote-itens"),checks=[];
 body.append(marcar,itens);
 for(const linha of linhas.filter(x=>x.ativa)){
  const l=el("label"),input=el("input"),txt=el("span"),aviso=el("small");
  input.type="checkbox";input.onchange=atualizar;
  txt.append(el("strong","Q"+String(linha.i+1).padStart(2,"0")+" · "+(linha.temas[0]?.label||linha.q.area)+" · "+linha.q.ano));
  if(linha.trecho)txt.append(el("span",linha.trecho));
  txt.append(aviso);l.append(input,txt);itens.append(l);
  checks.push({linha,input,aviso,sugestoes:sugerirHabilidades(linha.conteudo)})
 }
 const aplicar=botao("Salvar neste navegador",()=>{
  try{
   if(modoBNCC?!bncc.length:!lista.value)throw Error("Selecione uma habilidade.");
   const novas={},h={codigo:lista.value,texto:opcoes.get(lista.value),exigencia:nivel.value};
   for(const {linha,input} of checks)if(input.checked&&!input.disabled)novas[linha.f.chave]=modoBNCC?vincularBNCC(linha.f,[...(linha.f.bncc||[]),...bncc]):incluirHabilidades(linha.f,[h]);
   if(!Object.keys(novas).length)throw Error("Selecione ao menos uma questão.");
   salvarFichas(novas);d.close();refresh()
  }catch(e){status.textContent=e.message}
 },"btn primary");
 function atualizar(){
  const livres=checks.filter(x=>!x.input.disabled),n=livres.filter(x=>x.input.checked).length;
  status.textContent="";marcar.disabled=!livres.length;
  marcar.textContent=n===livres.length&&n?"Limpar seleção":"Selecionar todas";
  aplicar.disabled=!n;aplicar.textContent=n?"Salvar em "+n+(n===1?" questão":" questões"):"Salvar neste navegador"
 }
 lista.onchange=()=>{
  for(const {linha,input,aviso,sugestoes} of checks){
   const existe=modoBNCC?bncc.length>0&&bncc.every(c=>linha.f.bncc?.includes(c)):linha.f.habilidades?.some(x=>x.codigo===lista.value);
   input.checked=false;input.disabled=(modoBNCC?!bncc.length:!lista.value)||!!existe;
   aviso.textContent=existe?"Já incluída":modoBNCC?(linha.f.bncc||[]).join(" · "):sugestoes.includes(lista.value)?"Palavra relacionada no enunciado. Confira se a habilidade é necessária.":""
  }
  atualizar()
 };
 lista.onchange();footer.append(aplicar)
}
