import {itemProprio} from "./prova-propria.js";
import {urlPortal} from "./navegacao.js";
import {OPCOES,listaDescritores} from "./descritores.js";
import {desempenho,evidencias,estimativas} from "./apuracao.js";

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
  card("Questões",p.itens.length,mapeados+" com descritor principal","questoes"))
}
function heading(box,title,note){
 box.append(node("h2",title),node("p",note,"legenda"))
}
function questoes(box,p,r,id){
 const aluno=id?p.alunos.find(a=>a.id===id):null;
 heading(box,"Desempenho por questão",id?"Abra uma questão para conferir a marcação, o gabarito e as evidências.":"Abra uma questão para ver a distribuição entre A e E. A barra mostra a proporção de acertos.");
 p.itens.forEach((q,i)=>{
  const {n,k,counts}=r.itens[i],f=q.ficha,a=aluno?.respostas[i],ds=listaDescritores(f);
  const wrap=node("details",null,"item"),sum=node("summary"),item=node("div",null,"origem");
  const estado=!f.ativo?"Excluída":!aluno?pc(k,n):a==="*"?"Múltipla":!a?"Branco":a+" · "+(k?"Acerto":"Erro");
  const titulo=itemProprio(q)?q.tema||"Questão própria":f.principal?.texto||f.habilidade?.codigo||q.chave.split("/")[1];
  item.append(node("strong",titulo),node("small",rotulo(q)));
  sum.append(node("span",numero(i),"num"),item,barra(k,n,k===0&&aluno?"sem":""),node("b",estado,aluno&&n&&!k?"erro":""),node("span","+","mais"));
  const corpo=node("div",null,"conteudo");
  if(f.habilidade?.texto)corpo.append(node("p",f.habilidade.codigo+" · "+f.habilidade.texto));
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
   if(f.ativo&&ds.length)signo.append(node("small",ds.map((d,j)=>d.codigo+" "+(alt.sinais[j]>0?"+1":alt.sinais[j])).join(" / ")));
   linha.append(signo);corpo.append(linha)
  }
  if(f.verificar)corpo.append(node("p","Para verificar · "+f.verificar));
  if(!itemProprio(q)&&f.origem==="pendente")corpo.append(node("p","A ficha ainda está em branco. Nenhuma hipótese foi atribuída."));
  if(!itemProprio(q)){const acoes=node("div",null,"acoes");acoes.append(linkItem(q,"Enunciado"),linkItem(q,"Ficha da questão","descritores"));corpo.append(acoes)}
  wrap.append(sum,corpo);box.append(wrap)
 })
}
function dominio(box,p,anteriores,id){
 const grupos=evidencias(anteriores,p.turma,id);
 heading(box,"Evidências acumuladas","Até "+dia(p)+" · Última resposta válida por questão e estudante. O índice de 0 a 10 exige sinais em pelo menos três itens distintos.");
 if(!grupos.length){
  const empty=node("div",null,"empty");
  empty.append(node("h3","Ainda sem evidências por descritor"),node("p",p.itens.every(itemProprio)?"Os resultados de uma prova própria estão na aba Questões. Para usar descritores do acervo, importe itens do ENEM com seus códigos.":"Abra uma ficha no banco. Preencha os descritores e escolha os sinais de cada alternativa. Depois, em Meus dados, atualize as fichas da prova aplicada."));
  box.append(empty)
 }
 const etapas=anteriores.filter(a=>a.turma===p.turma&&(!id||a.alunos.some(x=>x.id===id)));
 let serie;
 for(const g of grupos){
  const row=node("section",null,"grupo"),t=node("div"),nota=node("div");
  t.append(node("small",g.codigo+" · "+g.estado),node("h3",g.texto),node("p",g.itens+" itens com sinal · "+g.positivos+" favoráveis · "+g.negativos+" contrárias · "+g.neutros+" neutras"+(id?"":" · "+g.alunos+" estudantes com sinal")));
  if(etapas.length>1){
   const detalhe=node("details",null,"trajetoria");
   detalhe.append(node("summary","Ver evolução por avaliação"));
   detalhe.ontoggle=()=>{
    if(!detalhe.open||detalhe.children.length>1)return;
    serie??=etapas.map((a,i)=>evidencias(etapas.slice(0,i+1),p.turma,id));
    etapas.forEach((a,i)=>{
     const valor=serie[i].find(v=>v.codigo===g.codigo&&v.texto===g.texto);
     const item=node("div");
     item.append(node("span",dia(a)+" · "+a.nome),node("b",!valor?"Sem registro":valor.indice===null?"Pouca evidência":indice(valor.indice)+" / 10"));
     detalhe.append(item)
    })
   };
   t.append(detalhe)
  }
  nota.append(node("strong",g.indice===null?"—":indice(g.indice)+" / 10"),barra(g.indice||0,10));row.append(t,nota);box.append(row)
 }
 const faltam=p.itens.filter(q=>!itemProprio(q)&&!q.ficha.principal);
 if(faltam.length){
  const menu=node("details",null,"info"),links=node("div",null,"acoes");
  menu.append(node("summary",faltam.length+" questões sem descritor principal nesta prova"));
  for(const q of faltam)links.append(linkItem(q,rotulo(q),"descritores"));
  menu.append(links);box.append(menu)
 }
}
function proficiencia(box,p,id,select){
 heading(box,"Proficiência por área","Estimativa exploratória com intervalo de 90%. São necessárias cinco respostas válidas em itens distintos com parâmetros TRI na mesma área. Não corresponde à nota oficial.");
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
 for(const a of provas.filter(a=>a.turma===p.turma&&(!id||a.alunos.some(x=>x.id===id))).reverse()){
  const r=desempenho(a,id),row=node("button",null,"hist"),titulo=node("div");
  titulo.append(node("strong",a.nome),node("small",dia(a)+" · "+r.acertos+"/"+r.total+" válidas"));
  row.append(titulo,barra(r.acertos,r.total),node("strong",pc(r.acertos,r.total)),node("span",p===a?"Atual":"Abrir"));
  row.onclick=()=>abrir(a);box.append(row)
 }
}
export function renderizar(provas,p,id,aba,select,abrir){
 const box=document.getElementById("painel"),r=desempenho(p,id);box.replaceChildren();resumo(p,r,id);
 document.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tab===aba)));
 if(aba==="itens")questoes(box,p,r,id);
 if(aba==="dominio")dominio(box,p,provas.slice(0,provas.indexOf(p)+1),id);
 if(aba==="tri")proficiencia(box,p,id,select);
 if(aba==="historico")historico(box,provas,p,id,abrir)
}
