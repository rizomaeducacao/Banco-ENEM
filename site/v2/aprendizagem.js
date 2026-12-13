import {lerGabarito,montarItens,textoPDF,gabaritoPDF,promptProva,promptRespostas,promptAnalise,dadosAnalise} from "./importacao.js";
import {visualAtual} from "./navegacao.js";
import {carregarFichas,questaoParaProva,OPCOES} from "./descritores.js";
import {cabecalho,lerRespostas,validarItens,validarHistorico,idAvaliacao,desempenho,estimativas,perfilAprendizagem,remapear,resumoNumerico} from "./apuracao.js";
import {editarFicha} from "./editor-ficha.js";
import {demonstracao,laboratorio} from "./demonstracao.js";
import {renderizar,node,numero,dia,rotulo} from "./painel.js";
import {saveFile} from "./export.js";

const $=id=>document.getElementById(id),KEY="enem-aprendizagem-1",CAT=carregarFichas();
const simulado=laboratorio(),demo=[...simulado,...demonstracao()],params=new URLSearchParams(location.search);
const tabInicial=["habilidades","bncc","dominio","tri","historico"].includes(params.get("aba"))?params.get("aba"):"itens";
let banco=[],provas=demo,atual=params.get("exemplo")==="1"?simulado.at(-1):demo.at(-1),aba=tabInicial,persistir=false,copiaLocal=null;
let itens=[],modoManual=false,edicao=null,semCopia=false,operacao=0,iaDados=null;
window.addEventListener("beforeunload",event=>{
 if(semCopia){event.preventDefault();event.returnValue=true}
});
$("lancar").onclose=()=>{
 $("linhas").replaceChildren();$("texto").value="";$("grupo").value="";$("nome").value="";
 $("origem").replaceChildren();edicao=null;itens=[];operacao++
};
const dizer=s=>$("msg").textContent=s;
const hoje=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const opcoes=(id,rows,value)=>{$(id).replaceChildren(...rows.map(([name,v])=>new Option(name,v)));$(id).value=value};
const arquivo=async input=>{
 const file=input.files?.[0];input.value="";if(!file)return;
 if(file.size>30000000)throw Error("Use um arquivo menor que 30 MB.");return (await file.text()).replace(/^\uFEFF/,"")
};
function abrirFicha(i){
 const p=atual,q=p.itens[i],id=$("aluno").value,menu=document.querySelector(".mapear")?.open;
 const fichas=provas.filter(a=>a.turma===p.turma).flatMap(a=>a.itens.map(x=>x.ficha));
 editarFicha(q.ficha,{tema:q.tema},()=>{
  const ficha=document.querySelector(".mapear");if(ficha)ficha.open=menu;
  const linha=document.querySelectorAll("#painel .item")[i];if(linha)linha.open=true;
  const destino=linha||ficha?.querySelectorAll("button")[p.itens.slice(0,i).filter(q=>q.ficha.ativo).length]||$("painel");
  destino.scrollIntoView({block:"nearest"});destino.focus({preventScroll:true})
 },{fichas,titulo:"Q"+numero(i),salvar:ficha=>{
  const itens=validarItens(p.itens.map((item,j)=>i===j?{...item,ficha}:item));
  if(simulado.includes(p)){p.itens=itens;atualizar(id);return}
  gravar(banco.map(a=>a===p?{...p,itens}:a),persistir,idAvaliacao(p),id)
 }})
}
function atualizar(id=$("aluno").value){
 provas=banco.length?banco:demo;
 if(!provas.includes(atual))atual=provas.at(-1);
 const turmas=[...new Set(provas.map(a=>a.turma))];
 $("mode").classList.toggle("real",!!banco.length);$("primeira-avaliacao").hidden=!!banco.length;
 if(!banco.length)$("mode").textContent=simulado.includes(atual)?"Demonstração · Questões, respostas e pesos fictícios. Teste as fichas à vontade. As edições deste exemplo se perdem ao recarregar.":"Demonstração · Dados fictícios para explorar o painel. Crie uma avaliação para usar suas próprias respostas.";
 else $("mode").textContent=persistir?"Histórico salvo neste navegador. Mantenha uma cópia privada em Meus dados.":"Somente nesta sessão. Baixe o histórico em Meus dados antes de sair.";
 opcoes("turma",turmas.map(x=>[x,x]),atual.turma);
 opcoes("prova",provas.filter(a=>a.turma===atual.turma).reverse().map(a=>[a.nome+" · "+dia(a),idAvaliacao(a)]),idAvaliacao(atual));
 opcoes("aluno",[["Turma inteira",""],...atual.alunos.map(a=>[a.id,a.id])],atual.alunos.some(a=>a.id===id)?id:"");
 renderizar(provas,atual,$("aluno").value,aba,atualizar,p=>{atual=p;aba="itens";atualizar()},{
  selecionadas:async()=>{
   await CAT;
   const itens=cartData().cart;
   return itens?.length?validarItens(itens.map(q=>questaoParaProva(q))):[]
  },
  editar:banco.length||simulado.includes(atual)?abrirFicha:null,
  exemplo:!banco.length&&!simulado.includes(atual)?()=>{atual=simulado.at(-1);atualizar("")}:null
 })
}
$("turma").onchange=()=>{atual=provas.filter(a=>a.turma===$("turma").value).at(-1);atualizar("")};
$("prova").onchange=()=>{atual=provas.find(a=>idAvaliacao(a)===$("prova").value);atualizar()};
$("aluno").onchange=()=>atualizar();
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{aba=b.dataset.tab;atualizar()});
document.querySelectorAll("[data-fechar]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
function gravar(novas,guardar,alvo,id=""){
 const limpas=validarHistorico({versao:1,avaliacoes:novas});
 const proximo=guardar&&limpas.length?JSON.stringify({versao:1,avaliacoes:limpas}):null;
 if(proximo!==null||copiaLocal!==null){
  if(localStorage.getItem(KEY)!==copiaLocal)throw Error("O histórico mudou em outra aba. Exporte uma cópia antes de recarregar a página.");
  if(!proximo)localStorage.removeItem(KEY);else try{localStorage.setItem(KEY,proximo)}catch{throw Error("Sem espaço para guardar no navegador. Baixe uma cópia e use o modo de sessão.")}
 }
 copiaLocal=proximo;banco=limpas;persistir=proximo!==null;
 atual=banco.find(a=>idAvaliacao(a)===alvo)||banco.at(-1);semCopia=banco.length>0&&!persistir;dizer("");atualizar(id)
}
function modo(manual){
 modoManual=manual;$("por-mao").setAttribute("aria-pressed",String(manual));$("por-arquivo").setAttribute("aria-pressed",String(!manual));
 $("manual").hidden=!manual;$("planilha").hidden=manual;$("erro").textContent="";previa()
}
function linha(estudante=null){
 const tr=node("tr"),td=node("td"),input=node("input");input.maxLength=40;input.placeholder="Código";input.autocomplete="off";input.value=estudante?.id||"";
 input.setAttribute("aria-label","Código de estudante");td.append(input);tr.append(td);
 itens.forEach((q,i)=>{
  const td=node("td"),s=node("select");s.setAttribute("aria-label","Q"+numero(i));
  s.add(new Option("–",""));for(const l of [...OPCOES,"*"])s.add(new Option(l,l));
  s.value=estudante?.respostas[i]||"";td.append(s);tr.append(td)
 });
 const remove=node("button","×","remover");remove.setAttribute("aria-label","Remover estudante");
 remove.onclick=()=>{tr.remove();if(!$("linhas").rows.length)linha()};tr.append(node("td"));tr.lastChild.append(remove);
 $("linhas").append(tr);
 return input
}
function selecionar(titulo,qs,alunos=null,revisar=false){
 itens=validarItens(qs);
 $("nome").value=(titulo||"Avaliação").slice(0,80);
 const origem=node("details",null,"ordem");origem.open=revisar;
 origem.append(node("summary",itens.length+" questões · Conferir ordem e gabarito"));
 const lista=node("ol");for(const q of itens)lista.append(node("li",rotulo(q)+" · "+(q.ficha.ativo?q.ficha.gabarito:"Excluída")+(q.ficha.principal?.codigo?" · "+q.ficha.principal.codigo:"")));
 origem.append(lista);$("origem").replaceChildren(origem);
 $("fontes-prova").hidden=true;$("importar-prova").hidden=true;$("trocar-prova").hidden=!!edicao;
 $("proximo-passo").textContent="Confira os dados e veja os resultados.";
 $("prompt-respostas").textContent=promptRespostas(itens.length);
 $("texto").placeholder=cabecalho(itens.length).join(";")+"\n"+["E01",...itens.map(()=> "A")].join(";");
 $("copiado-respostas").textContent="";
 $("dados").hidden=false;$("salvar").disabled=false;$("erro").textContent="";
 const row=node("tr");for(const v of ["Aluno",...itens.map((_,i)=>"Q"+numero(i)),""])row.append(node("th",v));$("colunas").replaceChildren(row);
 $("linhas").replaceChildren();$("texto").value="";modo(false);
 if(alunos){
  const certeza=alunos.some(a=>a.certeza);
  const h=cabecalho(itens.length);if(certeza)h.push(...itens.map((_,i)=>"C"+numero(i)));
  $("texto").value=[h,...alunos.map(a=>[a.id,...a.respostas,...(certeza?a.certeza||itens.map(()=>null):[])])].map(r=>r.join("\t")).join("\n");
  if(!certeza&&alunos.length*itens.length<1800)alunos.forEach(a=>linha(a));else linha();
  modo(false)
 }else linha();previa()
}
function cartData(){
 try{return JSON.parse(localStorage.getItem("enem-professor-v2")||"{}")}catch{return {}}
}
function fontes(){
 operacao++;
 itens=[];$("texto").value="";$("linhas").replaceChildren();$("dados").hidden=true;$("salvar").disabled=true;$("origem").replaceChildren();
 $("fontes-prova").hidden=false;$("trocar-prova").hidden=true;$("importar-prova").hidden=true;
 $("gabarito-texto").value="";$("pdf-texto").hidden=true;$("texto-pdf").value="";
 $("erro").textContent="";$("proximo-passo").textContent="Escolha a prova para começar.";
 const cart=Array.isArray(cartData().cart)?cartData().cart:[];
 $("usar-banco").disabled=!cart.length;$("usar-json").disabled=false;$("usar-gabarito").disabled=false;
 $("cart-info").textContent=cart.length?cart.length+" questões selecionadas, prontas para usar.":"Nenhuma questão selecionada. Monte uma prova no banco."
}
async function cart(){
 const data=cartData(),token=++operacao;
 try{
  if(!data.cart?.length)throw Error("Monte uma prova no banco ou importe seu gabarito.");
  $("origem").textContent="Preparando as questões do Banco ENEM…";await CAT;
  if(token===operacao&&$("lancar").open)selecionar(data.settings?.title,data.cart.map(q=>questaoParaProva(q)))
 }catch(e){if(token===operacao){$("origem").replaceChildren();$("erro").textContent=e.message}}
}
async function abrir(p=null){
 edicao=p;$("grupo").value=p?.turma||(banco.length?atual.turma:"");$("dia").value=p?.data||hoje();
 $("guardar").checked=persistir;$("titulo-lancar").textContent=p?"Editar respostas":"Nova avaliação";
 $("turmas").replaceChildren(...[...new Set(banco.map(a=>a.turma))].map(t=>new Option(t,t)));
 fontes();$("lancar").showModal();
 if(p)selecionar(p.nome,p.itens,p.alunos);else if(cartData().cart?.length)await cart()
}
$("novo").onclick=()=>abrir();
$("usar-banco").onclick=cart;
$("usar-json").onclick=()=>$("json").click();
$("trocar-prova").onclick=()=>{if(($("texto").value.trim()||$("linhas").querySelector("input")?.value)&&!confirm("Escolher outra prova e descartar as respostas ainda não salvas?"))return;fontes()};
function entradaGabarito(titulo="Cole o gabarito ou a planilha da prova"){
 $("importar-prova").hidden=false;$("trocar-prova").hidden=false;$("titulo-importar").textContent=titulo;
 $("status-prova").textContent="Exemplo: A B C D E. Também aceitamos CSV com ordem e gabarito.";
 $("prompt-prova").textContent=promptProva();$("gabarito-texto").value="";$("texto-pdf").value="";$("pdf-texto").hidden=true;
 $("copiado-prova").textContent="";$("erro").textContent="";
}
$("usar-gabarito").onclick=()=>{operacao++;tituloImportado="Avaliação";entradaGabarito();$("gabarito-texto").focus()};
let tituloImportado="Avaliação";
$("json").onchange=async()=>{
 const file=$("json").files?.[0];$("json").value="";if(!file)return;
 const token=++operacao;
 try{
  if(file.size>30000000)throw Error("Use um arquivo menor que 30 MB.");
  tituloImportado=file.name.replace(/\.[^.]+$/,"").slice(0,80)||"Avaliação";
  if(file.name.toLowerCase().endsWith(".json")){
   const obj=JSON.parse(await file.text());if(obj.versao!==1||!obj.itens)throw Error("Este arquivo não contém uma prova do Banco ENEM. Escolha uma prova, CSV ou um gabarito.");
   if(token===operacao&&$("lancar").open)selecionar(String(obj.nome||tituloImportado),obj.itens,null,true);return
  }
  entradaGabarito("Revisar "+tituloImportado);
  if(file.name.toLowerCase().endsWith(".pdf")){
   $("status-prova").textContent="Lendo o texto do PDF neste navegador…";
   const txt=await textoPDF(file);if(token!==operacao||!$("lancar").open)return;
   $("texto-pdf").value=txt;$("pdf-texto").hidden=!txt;
   const key=gabaritoPDF(txt);$("gabarito-texto").value=key;
   $("status-prova").textContent=key?"Encontramos um possível gabarito. Confira todas as letras e a ordem antes de continuar.":txt?"Texto extraído. Cole o gabarito confirmado ou use o prompt abaixo com o PDF.":"PDF sem texto extraível. Cole o gabarito ou use o prompt com o documento original.";
  }else{
   const raw=await file.text();if(token!==operacao||!$("lancar").open)return;
   $("gabarito-texto").value=raw.replace(/^\uFEFF/,"");
   $("status-prova").textContent="Confira a planilha e a ordem das questões antes de continuar."
  }
 }catch(e){if(token===operacao&&$("lancar").open)$("erro").textContent=e.message}
};
$("confirmar-gabarito").onclick=async()=>{
 const token=++operacao,btn=$("confirmar-gabarito");btn.disabled=true;
 try{
  const rows=lerGabarito($("gabarito-texto").value);
  $("status-prova").textContent="Conferindo "+rows.length+" questões…";
  const qs=await montarItens(rows,CAT);
  if(token!==operacao||!$("lancar").open)return;
  selecionar(tituloImportado,qs,null,true)
 }catch(e){if(token===operacao){$("erro").textContent=e.message;$("status-prova").textContent="Confira o arquivo e corrija o que for necessário."}}
 finally{btn.disabled=false}
};
$("modelo-prova").onclick=()=>saveFile("ordem;gabarito;ano;area;id;tema;habilidades;bncc\n1;B;;;;Urbanização;MAPA|LEITURA:apoio;\n2;D;;;;Clima;GRAFICO;\n","modelo-prova.csv","text/csv;charset=utf-8");
function previa(){
 if(!itens.length||modoManual)return;
 const p=$("previa-respostas"),v=$("texto").value.trim();
 p.classList.remove("invalida");
 if(!v){p.textContent="Cole o cabeçalho e as respostas ou abra um arquivo.";return}
 try{const alunos=lerRespostas($("texto").value,itens.length);p.textContent=alunos.length+" estudante(s) · "+itens.length+" questões · Confira a ordem e clique em Ver resultados."}
 catch(e){p.classList.add("invalida");p.textContent=e.message}
}
let previewTimer;
$("texto").oninput=()=>{clearTimeout(previewTimer);previewTimer=setTimeout(previa,200)};
async function copiar(text,status){
 try{await navigator.clipboard.writeText(text);$(status).textContent="Copiado."}
 catch{saveFile(text,"texto-para-ia.txt","text/plain;charset=utf-8");$(status).textContent="Texto baixado para copiar."}
}
$("copiar-prova").onclick=()=>copiar(promptProva(),"copiado-prova");
$("copiar-respostas").onclick=()=>copiar(promptRespostas(itens.length),"copiado-respostas");
$("abrir-ia").onclick=()=>{
 try{
  iaDados=dadosAnalise(provas,atual,$("aluno").value);
  $("ia-escopo").textContent=(banco.length?"Avaliação selecionada":"Demonstração com dados fictícios")+" · "+($("aluno").value?"estudante sem identificação":"turma inteira");
  $("prompt-analise").textContent=promptAnalise(!banco.length);$("copiado-analise").textContent="";
  $("analise-ia").showModal()
 }catch(e){dizer(e.message)}
};
$("baixar-ia").onclick=()=>saveFile(JSON.stringify(iaDados,null,2),"analise-da-aprendizagem.json","application/json");
$("copiar-analise").onclick=()=>copiar($("prompt-analise").textContent,"copiado-analise");
$("copiar-tudo").onclick=()=>copiar($("prompt-analise").textContent+"\n\nDados:\n"+JSON.stringify(iaDados),"copiado-analise");
$("por-mao").onclick=()=>{
 if(modoManual)return;
 try{
  if($("texto").value.trim()){
   const alunos=lerRespostas($("texto").value,itens.length);
   if(alunos.length*itens.length>10000)throw Error("A planilha é grande. Edite as respostas no campo de planilha.");
   if(alunos.some(a=>a.certeza)&&!confirm("A edição manual não conserva os graus de certeza. Continuar?"))return;
   $("linhas").replaceChildren();alunos.forEach(a=>linha(a))
  }
  modo(true)
 }catch(e){$("erro").textContent=e.message}
};
$("por-arquivo").onclick=()=>{
 if(modoManual){
  const registros=[...$("linhas").rows].map(tr=>[tr.querySelector("input").value,...[...tr.querySelectorAll("select")].map(x=>x.value)]).filter(r=>r.some(Boolean));
  if(registros.length)$("texto").value=[cabecalho(itens.length),...registros].map(r=>r.join("\t")).join("\n");
  else $("texto").value="";
 }
 modo(false)
};
$("outra-linha").onclick=()=>linha().focus();
$("modelo").onclick=()=>tsv([cabecalho(itens.length)],"respostas-modelo");
$("ler").onclick=()=>$("arquivo").click();
$("arquivo").onchange=async()=>{try{const s=await arquivo($("arquivo"));if(s){$("texto").value=s;$("erro").textContent="";previa()}}catch(e){$("erro").textContent=e.message}};
$("salvar").onclick=()=>{
 try{
  const alunos=modoManual?[...$("linhas").rows].map(tr=>({id:tr.querySelector("input").value,respostas:[...tr.querySelectorAll("select")].map(x=>x.value)})):lerRespostas($("texto").value,itens.length);
  const [nova]=validarHistorico({versao:1,avaliacoes:[{turma:$("grupo").value,data:$("dia").value,nome:$("nome").value,itens,alunos}]});
  const alvo=idAvaliacao(nova);
  if(banco.some(p=>p!==edicao&&idAvaliacao(p)===alvo)&&!confirm("Já existe uma avaliação com essa turma, data e nome. Substituir todas as respostas dela?"))return;
  if(persistir&&!$("guardar").checked&&!confirm("O histórico inteiro ficará só nesta sessão e a cópia deste navegador será removida. Continuar?"))return;
  if(edicao&&modoManual&&edicao.alunos.some(a=>a.certeza)&&!confirm("A edição manual descarta os graus de certeza. Para mantê-los, edite a planilha. Continuar?"))return;
  aba="itens";gravar([...banco.filter(p=>p!==edicao&&idAvaliacao(p)!==alvo),nova],$("guardar").checked,alvo);$("lancar").close();
 }catch(e){$("erro").textContent=e.message}
};
$("abrir-arquivos").onclick=()=>{
 $("erro-arq").textContent="";
 $("memoria").textContent=banco.length?banco.length+" avaliações · "+(persistir?"Salvas neste navegador.":"Somente nesta sessão."):"A demonstração não faz parte do seu histórico. Importe uma cópia ou lance respostas para começar.";
 $("sobre-resumo").textContent="Exporta "+($("aluno").value?"o estudante selecionado":"a turma inteira")+" até esta avaliação. Inclui códigos de descritores e habilidades, contagens, pesos e índices, sem nomes, IDs de estudantes, hipóteses ou respostas individuais. Mantenha o arquivo privado.";
 for(const key of ["compacto","backup","reusar","corrigir","recalcular","apagar","limpar","relatorio","extrato"])$(key).disabled=!banco.length;
 $("arquivos").showModal()
};
$("backup").onclick=()=>{
 saveFile(JSON.stringify({versao:1,avaliacoes:banco}),"historico-"+hoje()+".json","application/json");
 semCopia=false
};
$("compacto").onclick=()=>{
 try{saveFile(JSON.stringify(resumoNumerico(banco,atual,$("aluno").value)),"resumo-numerico.json","application/json")}
 catch(e){$("erro-arq").textContent=e.message}
};
$("recuperar").onclick=()=>$("voltar").click();
$("voltar").onchange=async()=>{
 try{
  const s=await arquivo($("voltar"));if(!s)return;
  const incoming=validarHistorico(JSON.parse(s));if(!incoming.length)throw Error("Arquivo sem avaliações.");
  const map=new Map(banco.map(p=>[idAvaliacao(p),p])),n=incoming.filter(p=>map.has(idAvaliacao(p))).length;
  if(n&&!confirm("Substituir "+n+" avaliações coincidentes com a cópia do arquivo?"))return;
  for(const p of incoming)map.set(idAvaliacao(p),p);
  gravar([...map.values()],persistir,idAvaliacao(incoming.at(-1)));$("arquivos").close()
 }catch(e){$("erro-arq").textContent=e.message}
};
$("corrigir").onclick=()=>{$("arquivos").close();abrir(atual)};
for(const key of ["apagar","limpar","recalcular"])$(key).onclick=async()=>{
 try{
  const m={apagar:"Excluir esta avaliação e suas respostas?",limpar:"Apagar todas as avaliações deste navegador?",recalcular:"Substituir nesta avaliação as fichas que tenham uma versão local ou pública disponível? A cópia anterior só poderá ser recuperada a partir de um arquivo de histórico."};
  if(!confirm(m[key]))return;
  let novos=banco.filter(p=>p!==atual);
  if(key==="limpar")novos=[];
  if(key==="recalcular"){await CAT;novos=banco.map(a=>a===atual?{...a,itens:remapear(a.itens)}:a)}
  gravar(novos,persistir,idAvaliacao(atual));$("arquivos").close()
 }catch(e){$("erro-arq").textContent=e.message}
};
function tsv(rows,name){
 const clean=v=>String(v??"").replace(/[\t\r\n]/g," ").replace(/^\s*[=+@-]/,x=>"'"+x);
 saveFile("\uFEFF"+rows.map(row=>row.map(clean).join("\t")).join("\r\n")+"\r\n",name+".tsv","text/tab-separated-values;charset=utf-8")
}
$("relatorio").onclick=()=>{
 const head=["turma","data","avaliacao","id_aluno","acertos","validas","brancos","multiplas","excluidas","CH","CN","LC","MT",...cabecalho(atual.itens.length).slice(1)];
 const rows=atual.alunos.map(a=>{
  const r=desempenho(atual,a.id),est=estimativas(atual,a.id);
  return [atual.turma,atual.data,atual.nome,a.id,r.acertos,r.total,r.brancos,r.multiplas,r.excluidas,...["CH","CN","LC","MT"].map(area=>est.find(x=>x.area===area)?.pontos),...a.respostas]
 });
 tsv([head,...rows],"resultados")
};
$("reusar").onclick=()=>saveFile(JSON.stringify({versao:1,nome:atual.nome,itens:atual.itens},null,2),"prova-com-fichas.json","application/json");
$("extrato").onclick=()=>{
 const periodo=banco.slice(0,banco.indexOf(atual)+1);
 const rows=atual.alunos.flatMap(a=>{
  const perfil=perfilAprendizagem(periodo,atual.turma,a.id);
  return Object.entries(perfil).flatMap(([tipo,grupos])=>grupos.map(g=>[atual.turma,atual.data,a.id,tipo,g.codigo,g.texto,g.itens,g.positivos,g.negativos,g.neutros,g.pesoFavoravel,g.pesoContrario,g.indice?.toFixed(2),g.estado,g.sensibilidade?.min.toFixed(2),g.sensibilidade?.max.toFixed(2),g.itensContexto,g.acertos,g.validas,g.central.acertos,g.central.validas,g.apoio.acertos,g.apoio.validas,g.comCerteza,g.errosCertos,g.acertosIncertos]))
 });
 if(!rows.length){$("erro-arq").textContent="Ainda sem evidências por descritor ou habilidade nesta turma.";return}
 tsv([["turma","ate","id_aluno","tipo","codigo","texto","itens_com_sinal","favoraveis","contrarias","neutras","peso_favoravel","peso_contrario","indice","estado","min_sem_um_item","max_sem_um_item","itens_contexto","acertos","validas","acertos_central","validas_central","acertos_apoio","validas_apoio","com_certeza_informada","erros_certeza_3","acertos_certeza_0_1"],...rows],"evidencias")
};
try{
 const saved=localStorage.getItem(KEY);
 if(saved){banco=validarHistorico(JSON.parse(saved));persistir=true;copiaLocal=saved;atual=banco.at(-1)}
}catch{dizer("Não foi possível abrir o histórico local. O arquivo existente foi preservado.")}
atualizar("");
if(new URLSearchParams(location.search).get("prova")==="atual"){
 history.replaceState(null,"",location.pathname+(visualAtual()==="internacional"?"?visual=internacional":""));abrir()
}
