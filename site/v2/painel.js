import {listarBNCC,resultadosBNCC} from "./bncc.js";
import {itemProprio} from "./prova-propria.js";
import {urlPortal} from "./navegacao.js";
import {OPCOES,listaDescritores} from "./descritores.js";
import {compararContextos,perfilAprendizagem} from "./evidencias.js";
import {rotuloPeso,leituraAlternativa,orientar} from "./habilidades.js";
import {normaliza} from "./planilhas.js";
import {loadQuestion} from "./data.js";
import {prepararSimulacao,projetarAlternativas} from "./previsao.js";
import {desempenho,estimativas} from "./apuracao.js";

export const node=(tag,t,c)=>{const x=document.createElement(tag);if(t!=null)x.textContent=t;if(c)x.className=c;return x};
export const numero=i=>String(i+1).padStart(2,"0");
export const dia=a=>a.data.split("-").reverse().join("/");
const pc=(n,t)=>t?Math.round(100*n/t)+"%":"—";
const indice=v=>v===null?"—":v.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1});
function barra(n,t,c=""){
 const b=node("span",null,"barra "+c),v=node("span");v.style.width=t?n*100/t+"%":"0%";b.append(v);b.setAttribute("aria-hidden","true");return b
}
export function rotulo(q){
 if(itemProprio(q))return "Questão própria · "+q.numero;
 const [ano,area,id]=q.chave.split("/");return area+" "+ano+" · "+(q.numero?"Q"+q.numero:"#"+id)
}
function linkItem(q,t,aba=""){
 const [ano,area,id]=q.chave.split("/"),link=node("a",t,"link");
 link.href=urlPortal("banco",{ano,area,id,aba});link.dataset.portal="banco";link.target="_blank";link.rel="noopener noreferrer";return link
}
function card(titulo,valor,nota,cor){
 const x=node("div",null,cor);x.append(node("span",titulo),node("strong",valor),node("span",nota));return x
}
function resumo(p,r,id){
 const top=card("Acertos",pc(r.acertos,r.total),r.acertos+" de "+r.total+" respostas válidas","acertos");
 top.append(barra(r.acertos,r.total));
 const mapeados=p.itens.filter(q=>q.ficha.principal).length;
 document.getElementById("resumo").replaceChildren(top,
  card(id?"Respostas válidas":"Estudantes",id?r.total:r.alunos,r.brancos+" em branco · "+r.multiplas+" múltiplas","pessoas"),
  card("Questões",p.itens.length,mapeados+" com descritor · "+p.itens.filter(q=>q.ficha.habilidades?.length).length+" com habilidades","questoes"))
}
function heading(box,title,note){
 box.append(node("h2",title),node("p",note,"legenda"))
}
function ajuda(box,titulo,paragrafos){
 const d=node("details",null,"ajuda-indicador"),corpo=node("div");
 d.append(node("summary",titulo));
 for(const texto of paragrafos)corpo.append(node("p",texto));
 d.append(corpo);box.append(d)
}
function questoes(box,p,r,id,acoes){
 const aluno=id?p.alunos.find(a=>a.id===id):null;
 heading(box,"Desempenho por questão",id?"Abra uma questão para conferir a marcação, o gabarito e as evidências.":"Abra uma questão para ver a distribuição entre A e E. A barra mostra a proporção de acertos.");
 ajuda(box,"Como ler os números desta aba",[
  "O percentual divide os acertos pelas respostas válidas em cada questão. Exemplo: 6 acertos em 8 respostas válidas = 75%. Brancos e múltiplas ficam fora da divisão.",
  "Abra a questão para ver o gabarito, as marcações e as hipóteses registradas. Uma alternativa escolhida não revela, sozinha, o raciocínio do estudante."
 ]);
 p.itens.forEach((q,i)=>{
  const {n,k,counts}=r.itens[i],f=q.ficha,a=aluno?.respostas[i],ds=listaDescritores(f);
  const wrap=node("details",null,"item"),sum=node("summary"),item=node("div",null,"origem");
  const estado=!f.ativo?"Excluída":!aluno?pc(k,n):a==="*"?"Múltipla":!a?"Branco":a+" · "+(k?"Acerto":"Erro");
  const titulo=itemProprio(q)?q.tema||"Questão própria":f.principal?.texto||f.habilidade?.codigo||q.chave.split("/")[1];
  item.append(node("strong",titulo),node("small",rotulo(q)));
  sum.append(node("span",numero(i),"num"),item,barra(k,n,k===0&&aluno?"sem":""),node("b",estado,aluno&&n&&!k?"erro":""),node("span","+","mais"));
  const corpo=node("div",null,"conteudo");
  if(f.habilidade?.texto)corpo.append(node("p",f.habilidade.codigo+" · "+f.habilidade.texto));
  listarBNCC(corpo,f.bncc);
  if(f.habilidades?.length){
   const hs=node("div",null,"f-chips");
   for(const h of f.habilidades)hs.append(node("span",h.texto+" · "+(h.exigencia==="apoio"?"Apoio":"Central"),"f-tag"));
   corpo.append(hs)
  }
  if(ds.length)for(const [j,d] of ds.entries())corpo.append(node("p",(j?"Secundário":"Principal")+" · "+d.codigo+" · "+d.texto));
  if(f.tarefa)corpo.append(node("p",f.tarefa));
  if(!f.ativo)corpo.append(node("strong","Item sem gabarito válido ou anulado. Excluído dos cálculos."));
  if(!aluno)corpo.append(node("p",k+" acertos em "+n+" respostas válidas · "+counts[""]+" em branco · "+counts["*"]+" múltiplas"));
  if(aluno?.certeza?.[i]!=null)corpo.append(node("p","Certeza declarada · "+aluno.certeza[i]+"/3"));
  for(const l of OPCOES){
   const linha=node("div",null,"opcao"+(l===f.gabarito?" ok":"")+(a===l?" escolhida":""));
   const alt=f.alternativas[l];
   linha.append(node("b",l));
   if(!aluno)linha.append(barra(counts[l],n),node("span",counts[l]+" · "+pc(counts[l],n)));
   const signo=node("div",null,"sinal");
   if(a===l||l===f.gabarito)signo.append(node("strong",[a===l?"Escolhida":"",l===f.gabarito?"Gabarito":""].filter(Boolean).join(" · ")));
   if(alt.hipotese)signo.append(node("p","Hipótese · "+alt.hipotese));
   if(f.ativo)for(const leitura of leituraAlternativa(f,l,ds))signo.append(node("small",leitura));
   linha.append(signo);corpo.append(linha)
  }
  if(f.verificar)corpo.append(node("p","Para verificar · "+f.verificar));
  if(!itemProprio(q)&&f.origem==="pendente")corpo.append(node("p","A ficha ainda está em branco. Nenhuma hipótese foi atribuída."));
  if(!itemProprio(q)){const acoes=node("div",null,"acoes");acoes.append(linkItem(q,"Enunciado"),linkItem(q,"Ficha da questão","descritores"));corpo.append(acoes)}
  if(acoes.editar&&f.ativo){
   const editar=node("button",f.origem==="pendente"?"Preencher ficha":"Editar ficha desta avaliação","copy-btn");
   editar.onclick=()=>acoes.editar(i);corpo.append(editar)
  }
  wrap.append(sum,corpo);box.append(wrap)
 })
}
function proporcao(g){return pc(g.acertos,g.validas)+" · "+g.acertos+" de "+g.validas}
const peso=v=>v.toLocaleString("pt-BR",{maximumFractionDigits:3});
function contextos(t,g,habilidades){
 if(habilidades){
  const partes=[];
  for(const [tipo,x] of [["Central",g.central],["Apoio",g.apoio]])if(x.validas)partes.push(tipo+" · "+proporcao(x));
  t.append(node("p",partes.join("   /   ")));
  return
 }
 const dados=compararContextos(g);
 if(!dados.length)return;
 const d=node("details",null,"comparar");
 d.append(node("summary","Comparar habilidades no mesmo descritor"),node("p","Acertos em questões com a habilidade marcada e em outras questões mapeadas para o mesmo descritor. As dificuldades podem variar. A diferença não identifica uma causa."));
 for(const h of dados){
  const r=node("div",null,"contraste"),x=node("div"),y=node("div");
  x.append(node("b",proporcao(h.com)),node("small","Com a habilidade · "+h.com.itens+" quest."))
  y.append(node("b",proporcao(h.outras)),node("small","Outras · "+h.outras.itens+" quest."))
  r.append(node("strong",h.texto),x,y);d.append(r)
 }
 t.append(d)
}
function mostrarFontes(t,g,acoes,p){
 const detalhe=node("details",null,"fontes-perfil");
 detalhe.append(node("summary","Conferir questões e alternativas"));
 detalhe.ontoggle=()=>{
  if(!detalhe.open||detalhe.children.length>1)return;
  const conteudo=node("div");detalhe.append(conteudo);
  conteudo.append(node("p","Pesos acumulados · "+peso(g.pesoFavoravel)+" a favor e "+peso(g.pesoContrario)+" contra. Cada linha mostra as marcações que entraram na análise."));
  for(const x of g.fontes){
   const bloco=node("article"),f=x.q.ficha,top=node("div",null,"fonte-top");
   top.append(node("b",x.nome+" · Q"+numero(x.i)),node("span",x.papel+" · "+proporcao(x)));
   bloco.append(top,node("small",dia(x)+" · "+(x.q.tema||rotulo(x.q))));
   for(const l of OPCOES){
    const a=x.alternativas[l];if(!a)continue;
    const p=node("p",l+(f.gabarito===l?" ✓":"")+" × "+a.n+" · "+rotuloPeso(a.peso),"peso-rotulo");
    p.dataset.sinal=Math.sign(a.peso);bloco.append(p);
    if(f.alternativas[l].hipotese)bloco.append(node("small","Hipótese · "+f.alternativas[l].hipotese))
   }
   if(f.verificar)bloco.append(node("p","Para verificar · "+f.verificar));
   if(acoes.editar&&p.itens[x.i]===x.q){
    const editar=node("button","Editar ficha desta avaliação","link");editar.onclick=()=>acoes.editar(x.i);bloco.append(editar)
   }else if(!itemProprio(x.q))bloco.append(linkItem(x.q,"Ver no banco","descritores"));
   conteudo.append(bloco)
  }
 };
 t.append(detalhe)
}
function evolucao(t,g,etapas,serie){
 if(etapas.length<2)return;
 const detalhe=node("details",null,"trajetoria");
 detalhe.append(node("summary","Ver evolução por avaliação"));
 detalhe.ontoggle=()=>{
  if(!detalhe.open||detalhe.children.length>1)return;
  const valores=serie();
  etapas.forEach((a,i)=>{
   const valor=valores[i].find(v=>v.codigo===g.codigo&&v.texto===g.texto);
   const item=node("div");
   item.append(node("span",dia(a)+" · "+a.nome),node("b",!valor?"Sem registro":valor.indice===null?"Pouca evidência":indice(valor.indice)+" / 10"));
   if(valor)item.firstChild.append(node("small",proporcao(valor)+" · acumulado"));
   detalhe.append(item)
  })
 };
 t.append(detalhe)
}
function listarFichas(box,p,acoes,habilidades,expandir){
 const itemMapeado=q=>habilidades==="bncc"?q.ficha.bncc?.length:habilidades?q.ficha.habilidades?.length:q.ficha.principal;
 const ativos=p.itens.filter(q=>q.ficha.ativo),mapeados=ativos.filter(itemMapeado).length;
 if(!ativos.length)return;
 const menu=node("details",null,"mapear");
 menu.open=expandir;
 menu.append(node("summary","Fichas desta avaliação · "+mapeados+" de "+ativos.length+" questões mapeadas"));
 const lista=node("div",null,"mapa-fichas");
 p.itens.forEach((q,i)=>{
  if(!q.ficha.ativo)return;
  const linha=node("div"),tit=node("div"),f=q.ficha,txt=habilidades==="bncc"?f.bncc?.join(" · "):habilidades?f.habilidades?.map(h=>h.texto).join(" · "):listaDescritores(f).map(x=>x.codigo).join(" · ");
  tit.append(node("strong","Q"+numero(i)+" · "+(q.tema||rotulo(q))),node("small",txt||"A preencher"));
  linha.append(tit);
  if(acoes.editar){
   const b=node("button",itemMapeado(q)?"Editar ficha":"Preencher ficha","link");
   b.onclick=()=>acoes.editar(i);b.setAttribute("aria-label",b.textContent+" da questão "+numero(i));linha.append(b)
  }else if(!itemProprio(q))linha.append(linkItem(q,"Ver ficha","descritores"));
  lista.append(linha)
 });
 menu.append(lista);box.append(menu)
}
function dominio(box,p,anteriores,id,habilidades,acoes){
 const campo=habilidades?"habilidades":"descritores",grupos=perfilAprendizagem(anteriores,p.turma,id)[campo];
 heading(box,habilidades?"Habilidades necessárias":"Evidências por descritor","Até "+dia(p)+" · "+(id?"Estudante "+id:"Turma inteira")+". "+(habilidades?"Os acertos mostram o desempenho em tarefas que exigem cada habilidade. Só as evidências registradas para A–E alimentam o índice.":"Compare as escolhas em questões diferentes. O índice considera a direção e a intensidade de cada evidência."));
 ajuda(box,"Como funciona o índice de evidência",[
  "O professor define, na ficha de cada questão, quanto cada alternativa apoia ou contraria o descritor ou habilidade. Pesos positivos são favoráveis, negativos são contrários e zero não entra no índice. O gabarito começa com peso zero.",
  "Com pelo menos três questões distintas com sinal, o cálculo é 10 × (soma favorável + 1) ÷ (soma favorável + soma contrária + 2). Por exemplo, três pesos +1 e um peso −1 produzem 6,7 de 10. Os valores adicionados suavizam a conta.",
  "Até 4: vale retomar. Acima de 4 e abaixo de 7: em construção. A partir de 7: sinais favoráveis. Esses limites são exploratórios. O índice não é uma probabilidade de domínio.",
  "O percentual de acertos conta respostas válidas nas tarefas associadas. Ele pode aparecer mesmo sem pesos. A contagem de sinais e o índice acumulam a última resposta válida por pessoa e questão até esta avaliação."
 ]);
 if(acoes.exemplo){
  const b=node("button","Explorar exemplo fictício","copy-btn");b.onclick=acoes.exemplo;box.append(b)
 }
 if(!grupos.length){
  const empty=node("div",null,"empty");
  empty.append(node("h3",habilidades?"Quais habilidades a prova exige?":"Ainda sem evidências por descritor"),node("p",habilidades?"Marque as habilidades nas fichas abaixo. O painel calcula os acertos mesmo quando você ainda não definiu pesos para as alternativas.":"Escolha uma questão, cadastre o descritor e indique o que as alternativas sugerem. Para comparar questões, reutilize o mesmo código e texto."));
  box.append(empty)
 }
 listarFichas(box,p,acoes,habilidades,!grupos.length);
 if(!grupos.length)return;
 const etapas=anteriores.filter(a=>a.turma===p.turma&&(!id||a.alunos.some(x=>x.id===id)));
 let serie;
 const obterSerie=()=>serie??=etapas.map((a,i)=>perfilAprendizagem(etapas.slice(0,i+1),p.turma,id)[campo]);
 const linha=node("div",null,"perfil-filtro"),lista=node("div",null,"perfil-lista");
 const busca=node("input");busca.type="search";busca.placeholder=habilidades?"Filtrar habilidades":"Filtrar descritores";busca.setAttribute("aria-label",busca.placeholder);
 const filtro=node("select");filtro.setAttribute("aria-label","Filtrar por leitura");
 for(const k of ["Todas as leituras","Vale retomar","Em construção","Sinais favoráveis","Pouca evidência"])filtro.add(new Option(k,k));
 const contador=node("span",null,"muted");contador.setAttribute("role","status");
 linha.append(busca,filtro,contador);box.append(linha,lista);
 const cartoes=grupos.map(g=>{
  const row=node("section",null,"grupo perfil-grupo"),t=node("div",null,"conceito"),nota=node("div",null,"medidas");
  const status=node("span",g.estado,"estado");status.dataset.tipo=g.indice==null?"sem":g.indice<=4?"retomar":g.indice>=7?"positivo":"meio";
  const topo=node("div",null,"conceito-top");topo.append(status,node("small",g.codigo));
  t.append(topo,node("h3",g.texto));
  const resumo=node("div",null,"contagem");
  for(const [v,nome] of [[g.positivos,"favoráveis"],[g.negativos,"contrárias"],[g.neutros,"sem evidência"]])resumo.append(node("span",v+" "+nome));
  t.append(resumo,node("p",orientar(g),"orientacao"));
  if(g.comCerteza)t.append(node("p","Certeza informada em "+g.comCerteza+" respostas. Erros com certeza máxima (3) · "+g.errosCertos+". Acertos com pouca certeza (0 ou 1) · "+g.acertosIncertos+".","meta-sinais"));
  const ind=node("div"),taxa=node("div");
  ind.append(node("small","Índice de evidência"),node("strong",g.indice===null?"—":indice(g.indice)+" / 10"));
  if(g.indice!==null)ind.append(barra(g.indice,10));
  ind.append(node("small",g.itens+" questões com sinal"+(!id?" · "+g.alunos+" estudantes":"")));
  if(g.sensibilidade)ind.append(node("small","Sem uma questão por vez · "+indice(g.sensibilidade.min)+" a "+indice(g.sensibilidade.max)));
  taxa.append(node("small","Acertos nessas tarefas"),node("strong",pc(g.acertos,g.validas)),barra(g.acertos,g.validas,"contexto"),node("small",g.acertos+" de "+g.validas+" respostas em "+g.itensContexto+" questões"));
  const conta=node("details",null,"ajuda-conta");
  conta.append(node("summary","Entenda este resultado"));
  const calculo=g.indice===null
   ?"Há "+g.itens+" questões distintas com sinal. São necessárias pelo menos três para calcular o índice."
   :"10 × ("+peso(g.pesoFavoravel)+" + 1) ÷ ("+peso(g.pesoFavoravel)+" + "+peso(g.pesoContrario)+" + 2) = "+indice(g.indice)+" de 10.";
  conta.append(node("p","Soma favorável: "+peso(g.pesoFavoravel)+". Soma contrária: "+peso(g.pesoContrario)+". "+calculo),
   node("p","Os números de favoráveis, contrárias e sem evidência contam respostas. Os pesos mostram a intensidade total atribuída pelo professor. Acertos: "+g.acertos+" em "+g.validas+" respostas válidas nas tarefas associadas."));
  t.append(conta);
  nota.append(ind,taxa);contextos(t,g,habilidades);mostrarFontes(t,g,acoes,p);evolucao(t,g,etapas,obterSerie);
  row.append(t,nota);lista.append(row);return row
 });
 const atualizar=()=>{
  const termo=normaliza(busca.value);let n=0;
  grupos.forEach((g,i)=>{
   const visivel=(!filtro.selectedIndex||filtro.value===g.estado)&&normaliza(g.codigo+" "+g.texto).includes(termo);
   cartoes[i].hidden=!visivel;if(visivel)n++
  });contador.textContent=n+" de "+grupos.length
 };
 busca.oninput=filtro.onchange=atualizar;atualizar()
}
function proficiencia(box,p,id,select){
 heading(box,"Proficiência por área","Estimativa exploratória com intervalo de 90%. São necessárias cinco respostas válidas em itens distintos com parâmetros TRI na mesma área. Não corresponde à nota oficial.");
 ajuda(box,"Como interpretar a proficiência",[
  "A estimativa usa as respostas válidas desta avaliação e os parâmetros TRI de pelo menos cinco questões distintas da mesma área. O ponto é a média estimada na escala ENEM e a faixa corresponde aos percentis 5 e 95 do modelo.",
  "Uma faixa ampla indica mais incerteza. A estimativa depende das questões aplicadas e não é a nota oficial do ENEM. Selecione um estudante para explorar uma simulação de resposta."
 ]);
 if(p.itens.every(itemProprio)){box.append(node("div","Esta prova usa um gabarito próprio. Consulte os acertos por questão; vincule itens do ENEM para estimar proficiência.","empty"));return}
 for(const a of p.alunos){
  if(id&&a.id!==id)continue;
  for(const e of estimativas(p,a.id)){
   const linha=node("div",null,"tri-linha"),nome=node("button",a.id,"link"),escala=node("div",null,"faixa"),txt=node("div");
   nome.onclick=()=>select(a.id);
   txt.append(nome,node("small",e.area+" · "+e.n+" itens"));
   if(e.pontos!==null){
    const bar=node("div"),dot=node("i");bar.style.left=e.inferior/10+"%";bar.style.width=(e.superior-e.inferior)/10+"%";dot.style.left=e.pontos/10+"%";escala.append(bar,dot);
    const result=node("div");result.append(node("b",e.pontos+" pts"),node("small",e.inferior+" – "+e.superior));linha.append(txt,escala,result)
   }else linha.append(txt,node("p","Faltam "+(5-e.n)+" itens válidos para estimar.","insuf"));
   box.append(linha)
  }
 }
}
function historico(box,provas,p,id,abrir){
 heading(box,"Histórico de avaliações","Aplicações da turma"+(id?" com participação de "+id:"")+". Selecione uma para consultar o resultado e a evidência acumulada até a data.");
 ajuda(box,"Como ler o histórico",[
  "Cada linha mostra os acertos divididos pelas respostas válidas naquela aplicação. Ao abrir uma avaliação, os perfis por descritor e habilidade consideram as respostas da turma acumuladas até ela.",
  "Uma mudança de percentual entre provas diferentes também pode refletir a seleção e a dificuldade das questões."
 ]);
 for(const a of provas.filter(a=>a.turma===p.turma&&(!id||a.alunos.some(x=>x.id===id))).reverse()){
  const r=desempenho(a,id),row=node("button",null,"hist"),titulo=node("div");
  titulo.append(node("strong",a.nome),node("small",dia(a)+" · "+r.acertos+"/"+r.total+" válidas"));
  row.append(titulo,barra(r.acertos,r.total),node("strong",pc(r.acertos,r.total)),node("span",p===a?"Atual":"Abrir"));
  row.onclick=()=>abrir(a);box.append(row)
 }
}
export function renderizar(provas,p,id,aba,select,abrir,acoes={}){
 const box=document.getElementById("painel"),r=desempenho(p,id);box.replaceChildren();resumo(p,r,id);
 document.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tab===aba)));
 if(aba==="bncc")curriculo(box,p,r,id,acoes);
 if(aba==="itens")questoes(box,p,r,id,acoes);
 if(aba==="dominio"||aba==="habilidades")dominio(box,p,provas.slice(0,provas.indexOf(p)+1),id,aba==="habilidades",acoes);
 if(aba==="tri"){
  proficiencia(box,p,id,select);
  if(id)simulador(box,provas,p,id,acoes);
  else box.append(node("p","Selecione um estudante para simular a resposta a uma questão.","legenda"))
 }
 if(aba==="historico")historico(box,provas,p,id,abrir)
}

function simulador(box,provas,p,id,acoes){
 const bloco=node("section",null,"simulador");
 const controles=node("div",null,"sim-filtros"),nota=node("p",null,"legenda"),saida=node("div");
 const modo=node("select"),questao=node("select"),aluno=p.alunos.find(a=>a.id===id);
 modo.add(new Option("Antes desta avaliação","antes"));
 modo.add(new Option("Próxima questão de Minha prova","proxima"));
 for(const [nome,campo] of [["Histórico usado",modo],["Questão a simular",questao]]){
  const r=node("label",nome);r.append(campo);controles.append(r)
 }
 heading(bloco,"Simular uma resposta","Escolha uma questão para estimar a chance de acerto a partir das respostas anteriores na mesma área.");
 saida.setAttribute("aria-live","polite");
 bloco.append(controles,nota,saida);box.append(bloco);
 let rodada=0;
 async function carregar(){
  const atual=++rodada,antes=modo.value==="antes";
  nota.textContent=antes?"Usamos apenas as avaliações anteriores a "+dia(p)+". As respostas do dia ficam de fora.":"Usamos o histórico desta turma até a avaliação selecionada, inclusive. Escolha uma questão inédita.";
  questao.disabled=true;questao.replaceChildren();saida.replaceChildren();
  try{
   const itens=antes?p.itens:await acoes.selecionadas();
   if(atual!==rodada||!bloco.isConnected)return;
   if(!itens.length){
    const link=node("a","Escolher questões no banco","link");
    link.href=urlPortal("banco");link.target="_blank";link.rel="noopener";
    const recarregar=node("button","Atualizar seleção","copy-btn");recarregar.onclick=carregar;
    saida.append(node("p","Sua prova está vazia. Adicione questões e atualize a seleção."),link,recarregar);
    return
   }
   const simular=prepararSimulacao(provas,p,id,modo.value);
   itens.forEach((q,i)=>questao.add(new Option("Q"+numero(i)+" · "+rotulo(q),String(i))));
   questao.disabled=false;
   const pos=itens.findIndex(q=>q.ficha.ativo&&q.tri);
   questao.selectedIndex=Math.max(0,pos);
   questao.onchange=()=>{
    const i=questao.selectedIndex,alvo=itens[i],sim=simular(alvo);
    saida.replaceChildren();
    if(sim.motivo)saida.append(node("p",sim.motivo,"empty"));
    else{
     const resultado=node("div",null,"sim-resultado"),destaque=node("div"),contexto=node("div");
     destaque.append(node("span","Chance de acerto"),node("strong",pc(sim.acerto,1)),barra(sim.acerto,1));
     contexto.append(node("b","Faixa estimada de "+pc(sim.inferior,1)+" a "+pc(sim.superior,1)),
      node("p",sim.n+" questões anteriores de "+sim.area+". A faixa reflete a incerteza sobre a proficiência. Uma resposta individual pode surpreender."));
     resultado.append(destaque,contexto);
     saida.append(resultado,alternativasSimuladas(alvo,sim));
     if(antes){
      const real=node("details"),r=aluno.respostas[i];
      real.append(node("summary","Conferir a resposta observada"),node("p",(r==="*"?"Marcação múltipla":r?"Alternativa "+r:"Em branco")+" · Gabarito "+alvo.ficha.gabarito));
      saida.append(real)
     }
    }
    if(sim.revisar?.length){
     const lista=node("ul");
     for(const x of sim.revisar)lista.append(node("li",x.texto+" · "+x.estado+(x.indice==null?"":" · "+indice(x.indice)+"/10")));
     saida.append(node("h3","O que verificar com o estudante"),node("small","Os indícios anteriores ligados à ficha orientam a conversa e ficam fora do cálculo da chance."),lista)
    }
   };
   questao.onchange()
  }catch{if(atual===rodada)saida.textContent="Confira a seleção de questões e as fichas em Minha prova."}
 }
 modo.onchange=carregar;carregar()
}
function alternativasSimuladas(alvo,sim){
 const secao=node("div",null,"sim-opcoes"),btn=node("button","Estimar alternativas de A a E","copy-btn"),relato=node("div");
 const [ano,area,id]=alvo.chave.split("/");
 btn.onclick=async()=>{
  btn.disabled=true;relato.textContent="Consultando as frequências públicas da questão…";
  try{
   const dados=await loadQuestion({ano:Number(ano),area,id});
   if(!secao.isConnected)return;
   const estimativa=projetarAlternativas(sim,alvo,dados);
   if(!estimativa){relato.textContent="As faixas verificadas têm dados insuficientes para estimar a distribuição das alternativas.";return}
   relato.replaceChildren();
   for(const l of OPCOES){
    const v=estimativa.valores[l],correta=l===alvo.ficha.gabarito;
    const linha=node("div",null,"sim-letra"+(correta?" correta":""));
    linha.append(node("b",l+(correta?" · Gabarito":"")),barra(v,1),node("span",indice(v*100)+"%"));
    relato.append(linha)
   }
   relato.append(node("p","Simulação exploratória para uma resposta válida. A chance de erro foi distribuída conforme as escolhas de participantes do ENEM por proficiência. As faixas disponíveis cobrem "+pc(estimativa.cobertura,1)+" do erro estimado. Confirme o raciocínio com o estudante.","legenda"))
  }catch{relato.textContent="Não foi possível consultar as frequências agora. Tente novamente.";btn.disabled=false}
 };
 secao.append(btn,relato);return secao
}

function curriculo(box,p,r,id,acoes){
 const grupos=resultadosBNCC(p,r);
 heading(box,"Habilidades da BNCC",p.nome+" · "+(id?"Estudante "+id:"Turma inteira")+". A taxa de acerto considera apenas respostas válidas nesta avaliação. Uma questão pode trabalhar parte de uma habilidade e aparecer em mais de um grupo.");
 ajuda(box,"Como ler a BNCC",[
  "Cada grupo reúne as questões ativas vinculadas pelo professor àquela habilidade. O percentual é acertos ÷ respostas válidas nessas questões, nesta avaliação.",
  "Uma questão pode aparecer em mais de um grupo. O resultado mostra o desempenho nas tarefas vinculadas e não comprova, por si só, o domínio de toda a habilidade."
 ]);
 if(!grupos.length){
  const aviso=node("div",null,"empty");
  aviso.append(node("h3","Nenhuma questão vinculada à BNCC"),node("p",acoes.editar?"Abra uma ficha abaixo e procure a habilidade por código, ano ou palavras do texto.":"Para fazer vínculos, crie uma avaliação ou explore as fichas fictícias."));
  if(acoes.exemplo){const b=node("button","Explorar exemplo fictício","copy-btn");b.onclick=acoes.exemplo;aviso.append(b)}
  box.append(aviso)
 }
 listarFichas(box,p,acoes,"bncc",!grupos.length);
 for(const g of grupos){
  const linha=node("section",null,"bn-resultado"),t=node("div"),res=node("div"),det=node("details");
  t.append(node("b",g.codigo),node("p",g.texto));
  det.append(node("summary",g.itens.length+(g.itens.length===1?" questão vinculada":" questões vinculadas")));
  for(const x of g.itens){
   const q=p.itens[x.i],item=node("div",null,"bn-item");
   item.append(node("span","Q"+numero(x.i)+" · "+(q.tema||rotulo(q))+" · "+x.acertos+" de "+x.validas+" válidas"));
   if(acoes.editar){const b=node("button","Editar ficha","link");b.onclick=()=>acoes.editar(x.i);item.append(b)}
   else if(!itemProprio(q))item.append(linkItem(q,"Enunciado"));
   det.append(item)
  }
  t.append(det);res.append(node("strong",pc(g.acertos,g.validas)),barra(g.acertos,g.validas),
   node("small",g.validas?g.acertos+" acertos em "+g.validas+" respostas válidas":"Sem respostas válidas"));
  linha.append(t,res);box.append(linha)
 }
}
