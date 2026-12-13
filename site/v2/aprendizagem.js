import {visualAtual} from "./navegacao.js";
import {carregarFichas,questaoParaProva,OPCOES} from "./descritores.js";
import {cabecalho,lerRespostas,validarItens,validarHistorico,idAvaliacao,desempenho,estimativas,evidencias,remapear,resumoNumerico} from "./apuracao.js";
import {demonstracao} from "./demonstracao.js";
import {renderizar,node,numero,dia,rotulo} from "./painel.js";
import {saveFile} from "./export.js";

const $=id=>document.getElementById(id),KEY="enem-aprendizagem-1",CAT=carregarFichas();
const demo=demonstracao();
let banco=[],provas=demo,atual=demo.at(-1),aba="itens",persistir=false,copiaLocal=null;
let itens=[],modoManual=true,edicao=null,semCopia=false;
window.addEventListener("beforeunload",event=>{
 if(semCopia){event.preventDefault();event.returnValue=true}
});
$("lancar").onclose=()=>{
 $("linhas").replaceChildren();$("texto").value="";$("grupo").value="";$("nome").value="";
 $("origem").replaceChildren();edicao=null;itens=[]
};
const dizer=s=>$("msg").textContent=s;
const hoje=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const opcoes=(id,rows,value)=>{$(id).replaceChildren(...rows.map(([name,v])=>new Option(name,v)));$(id).value=value};
const arquivo=async input=>{
 const file=input.files?.[0];input.value="";if(!file)return;
 if(file.size>30000000)throw Error("Use um arquivo menor que 30 MB.");return (await file.text()).replace(/^\uFEFF/,"")
};
function atualizar(id=$("aluno").value){
 provas=banco.length?banco:demo;
 if(!provas.includes(atual))atual=provas.at(-1);
 const turmas=[...new Set(provas.map(a=>a.turma))];
 $("mode").classList.toggle("real",!!banco.length);
 if(!banco.length)$("mode").textContent="Demonstração · Respostas fictícias em questões reais. Abra sua prova para começar.";
 else $("mode").textContent=persistir?"Histórico salvo neste navegador. Mantenha uma cópia privada em Meus dados.":"Somente nesta sessão. Baixe o histórico em Meus dados antes de sair.";
 opcoes("turma",turmas.map(x=>[x,x]),atual.turma);
 opcoes("prova",provas.filter(a=>a.turma===atual.turma).reverse().map(a=>[a.nome+" · "+dia(a),idAvaliacao(a)]),idAvaliacao(atual));
 opcoes("aluno",[["Turma inteira",""],...atual.alunos.map(a=>[a.id,a.id])],atual.alunos.some(a=>a.id===id)?id:"");
 renderizar(provas,atual,$("aluno").value,aba,atualizar,p=>{atual=p;aba="itens";atualizar()})
}
$("turma").onchange=()=>{atual=provas.filter(a=>a.turma===$("turma").value).at(-1);atualizar("")};
$("prova").onchange=()=>{atual=provas.find(a=>idAvaliacao(a)===$("prova").value);atualizar()};
$("aluno").onchange=()=>atualizar();
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{aba=b.dataset.tab;atualizar()});
document.querySelectorAll("[data-fechar]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
function gravar(novas,guardar,alvo){
 const limpas=validarHistorico({versao:1,avaliacoes:novas});
 const proximo=guardar&&limpas.length?JSON.stringify({versao:1,avaliacoes:limpas}):null;
 if(proximo!==null||copiaLocal!==null){
  if(localStorage.getItem(KEY)!==copiaLocal)throw Error("O histórico mudou em outra aba. Exporte uma cópia antes de recarregar a página.");
  if(!proximo)localStorage.removeItem(KEY);else try{localStorage.setItem(KEY,proximo)}catch{throw Error("Sem espaço para guardar no navegador. Baixe uma cópia e use o modo de sessão.")}
 }
 copiaLocal=proximo;banco=limpas;persistir=proximo!==null;
 atual=banco.find(a=>idAvaliacao(a)===alvo)||banco.at(-1);semCopia=banco.length>0&&!persistir;dizer("");atualizar("")
}
function modo(manual){
 modoManual=manual;$("por-mao").setAttribute("aria-pressed",String(manual));$("por-arquivo").setAttribute("aria-pressed",String(!manual));
 $("manual").hidden=!manual;$("planilha").hidden=manual;$("erro").textContent=""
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
function selecionar(titulo,qs,alunos=null){
 itens=validarItens(qs);
 $("nome").value=(titulo||"Avaliação").slice(0,80);
 const origem=node("details",null,"ordem");
 origem.append(node("summary",itens.length+" questões · Conferir ordem e gabarito"));
 const lista=node("ol");for(const q of itens)lista.append(node("li",rotulo(q)+" · "+(q.ficha.ativo?q.ficha.gabarito:"Excluída")+" · "+(q.ficha.principal?.codigo||"Sem descritor")));
 origem.append(lista);$("origem").replaceChildren(origem);
 $("dados").hidden=false;$("salvar").disabled=false;$("erro").textContent="";
 const row=node("tr");for(const v of ["Aluno",...itens.map((_,i)=>"Q"+numero(i)),""])row.append(node("th",v));$("colunas").replaceChildren(row);
 $("linhas").replaceChildren();$("texto").value="";modo(true);
 if(alunos){
  const certeza=alunos.some(a=>a.certeza);
  const h=cabecalho(itens.length);if(certeza)h.push(...itens.map((_,i)=>"C"+numero(i)));
  $("texto").value=[h,...alunos.map(a=>[a.id,...a.respostas,...(certeza?a.certeza||itens.map(()=>null):[])])].map(r=>r.join("\t")).join("\n");
  if(!certeza&&alunos.length*itens.length<1800)alunos.forEach(a=>linha(a));else linha();
  modo(false)
 }else linha()
}
async function cart(){
 try{
  const data=JSON.parse(localStorage.getItem("enem-professor-v2")||"{}");
  if(!data.cart?.length)throw Error("Monte uma prova no banco ou abra o arquivo prova.json baixado pelo professor.");
  await CAT;
  selecionar(data.settings?.title,data.cart.map(q=>questaoParaProva(q)))
 }catch(e){$("erro").textContent=e.message}
}
async function abrir(p=null){
 edicao=p;itens=[];$("grupo").value=p?.turma||(banco.length?atual.turma:"");$("dia").value=p?.data||hoje();
 $("guardar").checked=persistir;$("erro").textContent="";$("dados").hidden=true;$("salvar").disabled=true;$("origem").replaceChildren();
 $("titulo-lancar").textContent=p?"Editar respostas":"Lançar respostas";
 $("turmas").replaceChildren(...[...new Set(banco.map(a=>a.turma))].map(t=>new Option(t,t)));
 $("usar-banco").disabled=$("usar-json").disabled=!!p;
 $("lancar").showModal();
 if(p)selecionar(p.nome,p.itens,p.alunos);else await cart()
}
$("novo").onclick=()=>abrir();
$("usar-banco").onclick=cart;
$("usar-json").onclick=()=>$("json").click();
$("json").onchange=async()=>{
 try{
  const s=await arquivo($("json"));if(!s)return;
  const obj=JSON.parse(s);if(obj.versao!==1||!obj.itens)throw Error("Use prova.json do pacote de dados da prova.");
  selecionar(String(obj.nome||"Avaliação"),obj.itens)
 }catch(e){$("erro").textContent=e.message}
};
$("por-mao").onclick=()=>modo(true);$("por-arquivo").onclick=()=>modo(false);
$("outra-linha").onclick=()=>linha().focus();
$("modelo").onclick=()=>tsv([cabecalho(itens.length)],"respostas-modelo");
$("ler").onclick=()=>$("arquivo").click();
$("arquivo").onchange=async()=>{try{const s=await arquivo($("arquivo"));if(s){$("texto").value=s;$("erro").textContent=""}}catch(e){$("erro").textContent=e.message}};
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
 $("sobre-resumo").textContent="Exporta "+($("aluno").value?"o estudante selecionado":"a turma inteira")+" até esta avaliação. Inclui códigos, contagens e índices, sem nomes, IDs de estudantes, hipóteses ou respostas individuais. Mantenha o arquivo privado.";
 for(const key of ["compacto","backup","corrigir","recalcular","apagar","limpar","relatorio","extrato"])$(key).disabled=!banco.length;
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
$("extrato").onclick=()=>{
 const periodo=banco.slice(0,banco.indexOf(atual)+1);
 const rows=atual.alunos.flatMap(a=>evidencias(periodo,atual.turma,a.id).map(g=>[atual.turma,atual.data,a.id,g.codigo,g.texto,g.itens,g.positivos,g.negativos,g.neutros,g.indice?.toFixed(2),g.estado]));
 if(!rows.length){$("erro-arq").textContent="Ainda sem evidências por descritor nesta turma.";return}
 tsv([["turma","ate","id_aluno","codigo","descritor","itens","favoraveis","contrarias","neutras","indice","estado"],...rows],"evidencias")
};
try{
 const saved=localStorage.getItem(KEY);
 if(saved){banco=validarHistorico(JSON.parse(saved));persistir=true;copiaLocal=saved;atual=banco.at(-1)}
}catch{dizer("Não foi possível abrir o histórico local. O arquivo existente foi preservado.")}
atualizar("");
if(new URLSearchParams(location.search).get("prova")==="atual"){
 history.replaceState(null,"",location.pathname+(visualAtual()==="internacional"?"?visual=internacional":""));abrir()
}
