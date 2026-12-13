import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chaveItem,descrever,validarCatalogo,validarProposta,linkProposta,questaoParaProva} from "../site/v2/descritores.js";
import {validarItens,lerRespostas,desempenho,evidencias,estimativas,validarHistorico,remapear,resumoNumerico} from "../site/v2/apuracao.js";
import {demonstracao} from "../site/v2/demonstracao.js";
import {dataFiles,dataset,DEFAULTS} from "../site/v2/export.js";
import worker from "../api/v2-worker.js";

const q=id=>({ano:2023,area:"MT",id:String(id),co_item:id,habilidade:9,gabarito:"A",origem:"inep_download_integral",tri:{a_discriminacao:1.3,b_dificuldade:.7,c_chute:.2}});
const item=i=>{
 const f=descrever(q(i));
 f.principal={codigo:"TESTE_1",texto:"X"};
 f.secundarios=[{codigo:"TESTE_2",texto:"Y"}];
 for(const [l,v] of Object.entries(f.alternativas))v.sinais=l==="A"?[1,0]:l==="B"?[-1,1]:[0,0];
 f.origem="local";return questaoParaProva(q(i),f)
};
const prova=(respostas=["A","A","A"],data="2026-01-01")=>({nome:"P",data,turma:"T",itens:respostas.map((_,i)=>item(i+1)),alunos:[{id:"S1",respostas}]});
test("catálogo validável, habilidade isolada e ausência de inferência por padrão",()=>{
 const dados=JSON.parse(readFileSync(new URL("../site/v2/fichas.json",import.meta.url),"utf8"));validarCatalogo(dados);
 const ficha=descrever(q(1),"Referência");
 assert.equal(ficha.origem,"pendente");assert.equal(ficha.principal,null);assert.deepEqual(ficha.secundarios,[]);
 for(const alt of Object.values(ficha.alternativas))assert.deepEqual(alt,{hipotese:null,sinais:[]});
 assert.equal(ficha.habilidade.texto,"Referência");
 const demo=demonstracao();assert.deepEqual(evidencias(demo,demo[0].turma),[])
});
test("ficha rejeita dimensões, sinais, códigos repetidos, chave ou gabarito trocados",()=>{
 const f=item(1).ficha;
 for(const valor of [[1],[0,2],[true,0]])assert.throws(()=>validarProposta({...f,alternativas:{...f.alternativas,A:{sinais:valor}}}));
 assert.throws(()=>validarProposta({...f,secundarios:[f.principal]}));
 assert.throws(()=>validarCatalogo({"2023/MT/2":f}));
 const other=item(2).ficha;other.principal.texto="Z";
 assert.throws(()=>validarCatalogo({[f.chave]:f,[other.chave]:other}));
 assert.equal(descrever({...q(1),gabarito:"C"},null,{[f.chave]:f}).principal,null);
 assert.equal(descrever(q(1),null,{[f.chave]:f}).origem,"revisada")
});
test("a proposta pública mantém somente os campos pedagógicos",()=>{
 const f=item(1).ficha;f.alunos=prova().alunos;f.turma="PRIVADO";f.alternativas.A.respostas=["B"];
 const p=linkProposta(f);assert.equal(new URL(p.url).hostname,"github.com");
 assert.doesNotMatch(p.corpo,/alunos|turma|PRIVADO|respostas|habilidade/);
 assert.ok(p.corpo.includes(f.chave))
});
test("modelo TSV, CSV, última célula vazia, certeza 0 e erros de entrada",()=>{
 assert.deepEqual(lerRespostas("\uFEFFid_aluno\tQ01\tQ02\r\nS1\tb\t\r\n",2)[0].respostas,["B",""]);
 assert.deepEqual(lerRespostas("id_aluno;Q01;C01\nS1;B;0",1)[0].certeza,[0]);
 assert.equal(lerRespostas("id_aluno,Q01\nS1,*",1)[0].respostas[0],"*");
 for(const entrada of ["id_aluno,Q02\nS1,A","id_aluno,Q01\nS1,F","id_aluno,Q01\nS1,A\nS1,B","id_aluno,Q01\n=1,A","id_aluno,Q01,C01\nS1,A,5","id_aluno,Q01\nS1,A,B"])assert.throws(()=>lerRespostas(entrada,1))
});
test("sinais independentes, mínimo de itens distintos e índice suavizado",()=>{
 const a=prova(["A","A","B","D"]);
 const [x,y]=evidencias([a],"T","S1");
 assert.deepEqual([x.positivos,x.negativos,x.neutros,x.indice],[2,1,1,6]);assert.equal(y.positivos,1);assert.equal(y.indice,null);
 assert.equal(evidencias([prova()],"T")[0].indice,8);
 assert.equal(evidencias([prova(["B","B","B"])],"T")[0].indice,2);
 assert.deepEqual(evidencias([a],"OUTRA"),[]);assert.deepEqual(evidencias([a],"T","S2"),[])
});
test("mesma aplicação não inflaciona domínio e ausência não apaga evidência válida",()=>{
 const a=prova(),b=prova(["B","","*"],"2026-02-01");
 assert.deepEqual(evidencias([b,a],"T").map(g=>g.indice),[6,null]);
 const r=desempenho(b);assert.deepEqual([r.total,r.brancos,r.multiplas],[1,1,1]);
 a.itens.forEach(q=>q.ficha.ativo=false);assert.equal(desempenho(a).total,0);assert.deepEqual(evidencias([a],"T"),[])
});
test("a turma com muitos alunos e um item continua sem índice",()=>{
 const a=prova(["A"]);a.alunos=Array.from({length:50},(_,i)=>({id:"S"+i,respostas:["A"]}));
 assert.equal(evidencias([a],"T")[0].indice,null)
});
test("EAP exige cinco respostas em itens diferentes da mesma área",()=>{
 const a=prova(Array(8).fill("A")),b=prova(Array(8).fill("B")),c=prova(Array(4).fill("A"));
 const e=estimativas(a,"S1")[0];
 assert.ok(e.pontos>estimativas(b,"S1")[0].pontos&&e.inferior<e.pontos&&e.superior>e.pontos);
 assert.equal(estimativas(c,"S1")[0].pontos,null);
 a.itens.forEach(x=>x.co_item=2);assert.equal(estimativas(a,"S1")[0].n,1);
 b.itens.slice(0,4).forEach(x=>x.chave=x.chave.replace("MT","CH"));
 assert.equal(estimativas(b,"S1").filter(e=>e.pontos!==null).length,0)
});
test("reimportação mantém cópias independentes e rejeita datas e avaliações duplicadas",()=>{
 const p=prova(),copia=validarHistorico({versao:1,avaliacoes:[p]})[0];p.itens[0].ficha.principal.texto="ALTERADO";
 assert.equal(copia.itens[0].ficha.principal.texto,"X");assert.deepEqual(remapear(copia.itens),copia.itens);
 assert.throws(()=>validarHistorico({versao:1,avaliacoes:[copia,copia]}));
 assert.throws(()=>validarHistorico({versao:1,avaliacoes:[{...copia,data:"2025-02-31"}]}));
 assert.throws(()=>validarItens([{...item(1),tri:[1,1,5]}]))
});
test("pacote mantém ordem e não contém dados do professor em prova.json",()=>{
 const items=[{question:q(2)},{question:q(1)}],s={...DEFAULTS,teacher:"DADO_PRIVADO"};
 const files=dataFiles(items,s),itens=validarItens(JSON.parse(files["prova.json"]).itens);
 assert.equal(itens[0].chave,chaveItem(q(2)));assert.doesNotMatch(files["prova.json"],/DADO_PRIVADO/);
 const d=dataset(items,s);assert.equal(d.qFields.length,d.questoes[0].length)
});
test("rota pública só devolve metadados da ficha, sem perfil de alunos",async()=>{
 const orig=globalThis.fetch;
 try{
  globalThis.fetch=async url=>Response.json(String(url).endsWith("indice.json")?{status:"validado_inep",areas:{MT:[q(1)]}}:String(url).endsWith("/1.json")?q(1):{});
  const res=await worker.fetch(new Request("https://local.test/v2/descritores?ano=2023&area=MT&id=1"));
  assert.equal(res.status,200);const r=await res.json();assert.equal(r.origem,"pendente");assert.equal(r.principal,null);assert.equal(r.chave,"2023/MT/1")
 }finally{globalThis.fetch=orig}
});

test("resumo numérico usa somente sinais até o corte, sem identificação ou texto livre",()=>{
 const a=prova(),b=prova(["B","B","B"],"2026-04-10");
 a.nome="NOME PRIVADO";a.itens[0].ficha.alternativas.A.hipotese="TEXTO PRIVADO";
 const r=resumoNumerico([a,b],a,"S1");
 assert.deepEqual(r.descritores[0],["TESTE_1",3,0,0,3,8]);
 assert.doesNotMatch(JSON.stringify(r),/PRIVADO|S1|respostas|turma|hipotese/);
 assert.deepEqual(resumoNumerico([a,b],b).descritores[0],["TESTE_1",0,3,0,3,2])
});

test("prova própria importada por gabarito ou planilha, inclusive anulação",async()=>{
 const {lerGabarito,montarItens,gabaritoPDF,dadosAnalise}=await import("../site/v2/importacao.js");
 const rows=lerGabarito('ordem;gabarito;ano;area;id;tema\n1;B;;;;"Rios; clima"\n2;D;;;;Relevo\n3;X;;;;Anulada');
 assert.equal(rows[0].tema,"Rios; clima");
 assert.equal(gabaritoPDF("Prova\nGabarito:\n1 - B\n2 - D\n3 - X"),"B D X");
 assert.equal(gabaritoPDF("Questão 1\nA B C"),"");
 assert.throws(()=>lerGabarito("ordem,gabarito\n1,A\n3,C"));
 const itens=await montarItens(rows);
 const [p]=validarHistorico({versao:1,avaliacoes:[{turma:"T",nome:"P",data:"2026-12-13",itens,alunos:lerRespostas("Aluno;Questão 1;Q2;Q03\nE01;B;D;A\nE02;B;;",3)}]});
 assert.equal(desempenho(p).acertos,3);assert.equal(desempenho(p).excluidas,2);
 assert.deepEqual(estimativas(p,"E01"),[]);assert.deepEqual(remapear(p.itens),p.itens);
 const analise=dadosAnalise([p],p);
 assert.equal(analise.questoes.length,3);assert.equal(analise.questoes[0].referencia_enem,null);
 assert.doesNotMatch(JSON.stringify(analise),/E01|E02/);
 assert.equal(analise.distribuicao_de_acertos.estudantes.reduce((a,b)=>a+b,0),2);
});

import {HABILIDADES_BASE,validarFichaDaProva,PREFIXO_FICHA} from "../site/v2/descritores.js";
import {incluirHabilidades,sugerirHabilidades,rotuloPeso} from "../site/v2/habilidades.js";
import {perfilAprendizagem,compararContextos} from "../site/v2/evidencias.js";
import {laboratorio} from "../site/v2/demonstracao.js";
import {dadosAnalise,lerGabarito,montarItens} from "../site/v2/importacao.js";
import {mapaProva,linhasMapa} from "../site/v2/exam-map.js";

const habilidade=(codigo="MAPA",exigencia="central")=>({...HABILIDADES_BASE.find(x=>x.codigo===codigo),exigencia});
function fichaFlexivel(f){
 const nova=incluirHabilidades(f,[habilidade(),habilidade("VOCAB","apoio")]);
 nova.alternativas.A.sinais=[.5,.25];nova.alternativas.B.sinais=[-.25,.3];
 nova.alternativas.A.sinais_habilidades=[.25,0];nova.alternativas.B.sinais_habilidades=[-.75,.5];
 return nova
}
test("ficha v2 permite pesos contínuos, veta vetores trocados e protege a matriz oficial",()=>{
 const f=fichaFlexivel(item(1).ficha),normal=validarProposta(f);
 assert.equal(normal.alternativas.B.sinais[1],.3);
 assert.ok(rotuloPeso(.3).includes("0,3"));
 assert.ok(!Object.hasOwn(normal,"habilidade"));
 for(const erro of [[NaN,0],[Infinity,0],[null,0],[false,1],[1,-1.01],[.4],["1",0]]){
  const invalida=structuredClone(f);invalida.alternativas.E.sinais_habilidades=erro;
  assert.throws(()=>validarProposta(invalida))
 }
 assert.throws(()=>validarProposta({...f,versao:1}));
 assert.throws(()=>validarProposta({...f,habilidades:[habilidade(),habilidade()]}));
 assert.throws(()=>validarProposta({...f,habilidades:[habilidade("MAPA","opcional"),habilidade("VOCAB")]}));
 const outra=fichaFlexivel(item(2).ficha);outra.habilidades[0].texto="Outro sentido";
 assert.throws(()=>validarCatalogo({[f.chave]:f,[outra.chave]:outra}));
 assert.deepEqual(sugerirHabilidades({comando:"Consulte o mapa e o gráfico."}),["MAPA","GRAFICO"]);
 assert.deepEqual(sugerirHabilidades({comando:"Há algum problema?"}),[])
});
test("acertos nas tarefas e evidência direta de cada habilidade são independentes",()=>{
 const a=prova(["A","B","B","D"]);
 a.itens.forEach(q=>q.ficha=fichaFlexivel(q.ficha));
 a.alunos[0].certeza=[0,3,null,2];
 const r=perfilAprendizagem([a],"T"),x=r.descritores.find(g=>g.codigo==="TESTE_1");
 assert.equal(x.pesoFavoravel,.5);assert.equal(x.pesoContrario,.5);assert.equal(x.indice,5);
 const m=r.habilidades.find(g=>g.codigo==="MAPA"),v=r.habilidades.find(g=>g.codigo==="VOCAB");
 assert.equal(m.indice,10*1.25/3.75);
 assert.equal(m.sensibilidade,null);
 assert.deepEqual([m.comCerteza,m.errosCertos,m.acertosIncertos],[3,1,1]);
 assert.deepEqual(m.central,{acertos:1,validas:4});assert.deepEqual(v.apoio,{acertos:1,validas:4});
 assert.equal(v.indice,null);assert.equal(v.neutros,2);
 assert.equal(v.positivos,2);assert.equal(v.negativos,0);
 assert.equal(r.descritores[0].fontes.length,4);
 assert.equal(desempenho(a).acertos,1)
});
test("a sensibilidade retira todas as respostas do item e não altera a contagem do histórico",()=>{
 const a=prova(["A","A","A","B"]);a.alunos.push({id:"S2",respostas:["A","A","A","B"]});
 const g=evidencias([a],"T")[0];
 assert.equal(g.itens,4);assert.equal(g.sensibilidade.min,6.25);assert.equal(g.sensibilidade.max,8.75);
 assert.equal(g.sensibilidade.mudaLeitura,true);
 const b=structuredClone(a);b.data="2026-01-12";b.alunos[0].respostas[3]="";
 assert.deepEqual(evidencias([a,b],"T")[0].sensibilidade,g.sensibilidade)
});
test("a comparação no descritor não trata ficha sem habilidades como ausência da habilidade",()=>{
 const a=prova(["A","B","B","A"]);
 a.itens.slice(0,3).forEach((q,j)=>q.ficha=incluirHabilidades(q.ficha,[habilidade(j?"MAPA":"GRAFICO")]));
 const p=perfilAprendizagem([a],"T"),x=compararContextos(p.descritores[0]).find(h=>h.codigo==="MAPA");
 assert.deepEqual(x.com,{acertos:0,validas:2,itens:2});assert.deepEqual(x.outras,{acertos:1,validas:1,itens:1});
 assert.ok(p.habilidades.every(h=>h.indice===null&&h.itens===0));
 assert.equal(p.habilidades.reduce((n,g)=>n+g.validas,0),3)
});
test("edição em lote conserva pesos, papéis e ordem ao acrescentar uma habilidade",()=>{
 const f=fichaFlexivel(item(1).ficha);
 const g=validarProposta(incluirHabilidades(f,[habilidade("VOCAB"),habilidade("GRAFICO")]));
 assert.deepEqual(g.habilidades.map(x=>x.codigo),["MAPA","VOCAB","GRAFICO"]);
 assert.equal(g.habilidades[1].exigencia,"apoio");
 assert.deepEqual(g.alternativas.B.sinais_habilidades,[-.75,.5,0]);assert.equal(f.habilidades.length,2)
});
test("fichas de questões próprias e CSV sobrevivem ao backup sem publicação ou TRI",async()=>{
 const itens=await montarItens(lerGabarito("ordem;gabarito;habilidades\n1;A;MAPA|VOCAB:apoio\n2;B;LEITURA\n3;X;MAPA"));
 const [x,y,z]=itens;
 assert.equal(x.ficha.habilidades[1].exigencia,"apoio");assert.equal(z.ficha.ativo,false);
 assert.throws(()=>lerGabarito("ordem;gabarito;habilidades\n1;A;INEXISTENTE"));
 assert.throws(()=>validarProposta(x.ficha));assert.throws(()=>linkProposta(x.ficha));
 x.ficha.alternativas.A.sinais_habilidades=[.65,-.42];x.ficha.verificar="Pergunta privada";
 assert.equal(validarFichaDaProva(x.ficha).alternativas.A.sinais_habilidades[1],-.42);
 const a={...prova(["A","B","D"]),itens};
 const [copia]=validarHistorico(JSON.parse(JSON.stringify({versao:1,avaliacoes:[a]})));
 assert.deepEqual(copia.itens,itens);assert.deepEqual(remapear(itens),itens);
 assert.deepEqual(estimativas(copia,"S1"),[]);assert.equal(y.ficha.habilidades.length,1);
 const perfil=perfilAprendizagem([copia],"T");
 assert.equal(perfil.habilidades.find(h=>h.codigo==="MAPA").itensContexto,1);
 for(const r of [dadosAnalise([copia],copia),resumoNumerico([copia],copia,"S1")]){
  assert.equal(r.habilidades.length,3);
  assert.doesNotMatch(JSON.stringify(r),/Pergunta privada|S1|local\/prova|hipotese/)
 }
});
test("demonstração separada contém apenas itens fictícios e respeita cortes e turmas",()=>{
 const demo=laboratorio(),p=demo[0];
 assert.ok(demo.every(t=>t.itens.every(q=>q.chave.startsWith("local/")&&!q.tri)));
 assert.equal(dadosAnalise([...demonstracao(),...demo],p,"F01").descritores[0].contexto.validas,6);
 assert.equal(dadosAnalise(demo,demo[1],"F01").descritores[0].contexto.validas,12);
 assert.deepEqual(demonstracao().flatMap(t=>t.itens.filter(q=>q.ficha.principal)),[])
});
test("o pacote de prova e o TSV de questões conservam a ficha validada",()=>{
 const anterior=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
 const f=fichaFlexivel(item(1).ficha);
 try{
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>k===PREFIXO_FICHA+f.chave?JSON.stringify(f):null}});
  const files=dataFiles([{question:q(1)}],DEFAULTS);
  assert.deepEqual(lerGabarito(files["questoes.tsv"])[0].ficha,validarProposta(f));
  assert.deepEqual(validarItens(JSON.parse(files["prova.json"]).itens)[0].ficha.habilidades,f.habilidades)
 }finally{if(anterior)Object.defineProperty(globalThis,"localStorage",anterior);else delete globalThis.localStorage}
});
test("mapa conta posições únicas, separa áreas e recalcula após reordenar ou excluir",()=>{
 const tax={disciplinas:{geo:{label:"Geografia"}},assuntos:{local:{label:"Território"}}};
 const escala={areas:{CH:{min:200,max:800},MT:{min:200,max:800}}};
 const entradas=[1,2,3,4].map(i=>{
  const question={...q(i),area:i===2?"CH":"MT",anulado_ou_abandonado:i===4,topicInfo:{assuntos:["local","local"],disciplinas:["geo"]}};
  question.tri.b_em_pontos_enem=500;
  let ficha=descrever(question,"Referência");
  if(i!==3)ficha=incluirHabilidades(ficha,[habilidade("MAPA",i===2?"apoio":"central")]);
  return {question,ficha}
 });
 const mapa=mapaProva(entradas,tax,escala),sec=(m,k)=>m.secoes.find(s=>s.tipo===k);
 assert.equal(mapa.ativas,3);assert.equal(sec(mapa,"matriz").grupos.length,2);
 assert.equal(sec(mapa,"conteudos").grupos[0].n,3);
 const h=sec(mapa,"habilidades");
 assert.equal(h.mapeadas,2);assert.deepEqual(h.faltam,[2]);assert.equal(h.grupos[0].dificuldade,5);
 assert.deepEqual(h.grupos[0].papeis,{central:1,apoio:1});assert.deepEqual(h.grupos[0].posicoes,[0,1]);
 const inversa=mapaProva(entradas.reverse(),tax,escala);
 assert.deepEqual(sec(inversa,"habilidades").grupos[0].posicoes,[2,3]);
 assert.ok(linhasMapa(inversa).some(l=>l[1]==="MAPA"&&l[5]==="Q03, Q04"));
 assert.equal(sec(mapaProva(entradas.slice(0,2),tax,escala),"habilidades").mapeadas,0)
});

import {prepararSimulacao,projetarAlternativas} from "../site/v2/previsao.js";
test("simulação usa somente a turma, a pessoa e as datas anteriores e separa indícios da chance",()=>{
 const a=prova(Array(6).fill("A")),b=prova(["A"],"2026-02-01");
 const outra=prova(Array(7).fill("B")),agora=prova(Array(9).fill("D"),b.data);
 outra.turma="Outra";b.itens=[item(12)];
 a.alunos.push({id:"S2",respostas:Array(6).fill("C")});
 const todas=[a,outra,agora,b,prova(["E"],"2026-03-01")];
 const sim=()=>prepararSimulacao(todas,b,"S1","antes")(b.itens[0]);
 const x=sim();
 assert.equal(x.n,6);assert.ok(x.acerto>.5&&x.acerto<1&&x.inferior<x.superior);
 assert.equal(x.revisar[0].itens,6);assert.ok(x.revisar[0].indice>7);
 b.alunos[0].respostas[0]="C";assert.deepEqual(sim(),x);
 a.itens.forEach(q=>q.ficha.alternativas.A.sinais=[0,0]);
 assert.equal(sim().acerto,x.acerto);assert.equal(sim().revisar[0].indice,null);
 a.alunos[0].respostas.fill("C");assert.ok(sim().acerto<x.acerto);
 const futuro=prepararSimulacao([a,b],b,"S1","proxima");
 assert.equal(futuro(item(15)).n,7);assert.match(futuro(b.itens[0]).motivo,/já respondeu/);
 assert.match(futuro({...item(11),co_item:2}).motivo,/já respondeu/);
 assert.match(futuro({...item(11),chave:"2023/CH/11"}).motivo,/0 de 5/);
 assert.throws(()=>prepararSimulacao([a,b],b,"S2","antes"))
});
test("simulação se abstém com poucas respostas válidas ou item inelegível",()=>{
 const a=prova(["A","B","*","A","","C"]),b=prova(["A"],"2026-02-01");
 const sim=prepararSimulacao([a,b],b,"S1","antes");
 assert.match(sim(item(15)).motivo,/4 de 5/);
 assert.match(sim({...item(15),tri:null}).motivo,/parâmetros/);
 assert.match(sim({...item(15),ficha:{ativo:false}}).motivo,/excluída/);
 assert.match(prepararSimulacao([a,b],a,"S1","antes")(item(1)).motivo,/0 de 5/)
});
test("a distribuição condicional usa apenas erros A–E com cobertura e gabarito verificados",()=>{
 const a=prova(Array(7).fill("B")),alvo=item(12);
 const sim=prepararSimulacao([a],a,"S1","proxima")(alvo);
 const dados={...q(12),qualidade_area:{status:"validado_inep"},
  proficiencia:{colunas:["inicio","A","B","C","D","E","em_branco"],serie:{25:Array.from({length:41},(_,i)=>[25*i,111,40,30,20,10,9999])}}};
 const {valores,cobertura}=projetarAlternativas(sim,alvo,dados);
 assert.ok(cobertura>.9999);assert.equal(valores.A,sim.acerto);
 assert.ok(Math.abs(valores.B-.4*(1-sim.acerto))<1e-9);
 assert.ok(Math.abs(Object.values(valores).reduce((a,b)=>a+b)-1)<1e-9);
 for(const patch of [{gabarito:"B"},{id:"13"},{anulado_ou_abandonado:true},{qualidade_area:{status:"validado_inep_parcial"}},{origem:"referencia"}])
  assert.equal(projetarAlternativas(sim,alvo,{...dados,...patch}),null);
 dados.proficiencia.serie[25].splice(1);
 assert.equal(projetarAlternativas(sim,alvo,dados),null);
 dados.proficiencia.serie[25]=Array.from({length:41},(_,i)=>[25*i,200,10,5,5,9,900]);
 assert.equal(projetarAlternativas(sim,alvo,dados),null)
});

import {DADOS_BNCC} from "../site/v2/bncc-dados.js";
import {validarBNCC,vincularBNCC} from "../site/v2/descritores.js";
import {filtrarBNCC,resultadosBNCC} from "../site/v2/bncc.js";
import {interpretarPedido,candidatas,classificar} from "../site/v2/sugestoes.js";
import {prepararDitado} from "../site/v2/ditado.js";
import {hashWord} from "../site/v2/search.js";

test("catálogo de EF, EM e Computação, busca por texto, código ou ano",()=>{
 assert.equal(DADOS_BNCC.size,1617);
 for(const h of filtrarBNCC())assert.ok(h.texto&&h.nome&&h.pagina>0&&/^(EF|EM)/.test(h.codigo));
 assert.equal(filtrarBNCC("ef 07 ge 01")[0].codigo,"EF07GE01");
 assert.equal(filtrarBNCC("estereotipos","7","GE").some(h=>h.codigo==="EF07GE01"),true);
 assert.equal(filtrarBNCC("EF07GE01","8").length,0);
 assert.equal(filtrarBNCC("EM13CO01","EM","CO").length,1);
 assert.equal(filtrarBNCC("EM13CHS101","EF").length,0);
 assert.ok(filtrarBNCC("migrações","5","GE").some(h=>h.codigo==="EF05GE01"));
 assert.ok(filtrarBNCC("mapas","EM","CHS").some(h=>h.codigo==="EM13CHS103"));
 assert.throws(()=>validarBNCC(["EF07GE999"]));assert.throws(()=>validarBNCC("EM13CHS101"));
 assert.deepEqual(validarBNCC(["em13chs101","EM13CHS101"]),["EM13CHS101"])
});
test("vínculos da BNCC preservam sinais e percorrem proposta, arquivo, mapa e apuração",()=>{
 const p=prova(["A","B","A",""]),codigos=["EM13CHS101","EF07GE01"];
 for(const x of p.itens)x.ficha=vincularBNCC(x.ficha,codigos);
 p.itens[2].ficha.ativo=false;
 assert.equal(p.itens[0].ficha.habilidade.codigo,"MT.H09");
 assert.deepEqual(p.itens[0].ficha.alternativas.A.sinais,[1,0]);
 assert.deepEqual(validarProposta(p.itens[0].ficha).bncc,codigos);
 const itens=validarItens(p.itens);
 assert.deepEqual(itens[0].ficha.bncc,codigos);
 const m=mapaProva(itens.map((x,i)=>({question:q(i+1),ficha:x.ficha})),{},{});
 assert.equal(m.secoes.find(t=>t.tipo==="bncc").mapeadas,3);
 assert.equal(linhasMapa(m).find(l=>l[1]==="EF07GE01")[5],"Q01, Q02, Q04");
 const g=resultadosBNCC(p,desempenho(p))[0];
 assert.equal(g.itens.length,3);assert.equal(g.validas,2);assert.equal(g.acertos,1);
 assert.throws(()=>validarProposta({...itens[0].ficha,bncc:["EM13CHS999"]}));
 assert.ok(!validarProposta(vincularBNCC(itens[0].ficha,[])).bncc?.length)
});
test("BNCC em planilhas próprias, sem inventar pesos ou hipóteses",async()=>{
 const itens=await montarItens(lerGabarito("ordem;gabarito;bncc\n1;B;EF07GE01|EM13CHS101\n2;C;"),Promise.resolve());
 assert.deepEqual(validarItens(itens)[0].ficha.bncc,["EF07GE01","EM13CHS101"]);
 assert.deepEqual(itens[0].ficha.alternativas.A.sinais_habilidades,[]);
 assert.throws(()=>lerGabarito("ordem;gabarito;bncc\n1;B;EM13ABC90"),/Linha 2/);
 assert.equal(itens[0].ficha.principal,null)
});
test("pedido oral ou escrito identifica área, edição, dificuldade e código e aceita ajuste",()=>{
 const p=interpretarPedido("Quero cinco questões fáceis do ENEM de 2023, de Geografia, sobre migrações e urbanização para o 2º ano do ensino médio.");
 assert.deepEqual(p.areas,["CH"]);assert.deepEqual(p.edicoes,[2023]);assert.equal(p.nivel,"leve");
 assert.equal(p.quantidade,5);assert.equal(p.eixos.length,2);
 const x=interpretarPedido("Duas questões de matemática para o ensino médio");
 assert.equal(x.nivel,"");assert.equal(x.quantidade,2);assert.deepEqual(x.areas,["MT"]);
 assert.equal(interpretarPedido("EM13CHS999").erros.length,1);
 assert.equal(interpretarPedido("História sobre a Idade Média").nivel,"");
 assert.equal(interpretarPedido("Calcular média aritmética").nivel,"");
 assert.equal(interpretarPedido("Três questões de dificuldade média").nivel,"2");
 const y=interpretarPedido("EM13CHS106 e ef07ge01",{area:"CN",nivel:"alto"});
 assert.deepEqual(y.areas,["CN"]);assert.equal(y.objetivos.length,2);assert.equal(y.nivel,"alto")
});
test("sugestões excluem anuladas, duplicatas, itens sem conteúdo e já usados",()=>{
 const p=interpretarPedido("urbanização"),itens=Array.from({length:7},(_,i)=>({...q(i+1),hasContent:true}));
 itens[1].anulado_ou_abandonado=true;itens[2].hasContent=false;itens[3].gabarito=null;
 itens[4].co_item=1;itens[5].publicado={tokens:[hashWord("urbanizacao")]};
 assert.deepEqual(candidatas(itens,p,{ja:[itens[0]]}).map(x=>x.id),["6","7"]);
 const filtradas=classificar(itens.slice(5),p,{taxonomia:{}});
 assert.deepEqual(filtradas.map(x=>x.q.id),["6"]);
 assert.equal(classificar(itens.slice(5),interpretarPedido("zxxyqq"),{taxonomia:{}}).length,0);
 const geo=itens.slice(5).map(item=>({...item,topicInfo:{disciplinas:["G"]}}));
 const config={taxonomia:{disciplinas:{G:{label:"Geografia"}}}};
 assert.deepEqual(classificar(geo,interpretarPedido("Geografia sobre urbanização"),config).map(r=>r.q.id),["6"]);
 assert.equal(classificar(geo,interpretarPedido("Geografia sobre zxxyqq"),config).length,0);
 const bn=interpretarPedido("EM13MAT101");
 const porBNCC=classificar(itens.slice(5),bn,{taxonomia:{},vinculos:q=>q.id==="7"?["EM13MAT101"]:[]});
 assert.deepEqual(porBNCC[0].confirmado,["EM13MAT101"]);
 assert.deepEqual(classificar(itens.slice(5),p,{taxonomia:{},semantica:new Map([["2023/MT/7",.8]])}).length,2)
});
test("ditado preserva o que já foi digitado e lida com erro, cancelamento e falta de suporte",()=>{
 const campo={value:"Quero",maxLength:2400},botao={setAttribute(){}},estado={};
 let ultima,n=0;
 class Motor{
  start(){ultima=this}
  stop(){this.onend()}
  abort(){this.onend()}
 }
 const doc=globalThis.document,win=globalThis.window;
 try{
  globalThis.document=globalThis.window={addEventListener(){}};
  const fim=prepararDitado(campo,botao,estado,()=>n++,Motor);
  assert.equal(ultima,undefined);botao.onclick();assert.equal(ultima.lang,"pt-BR");
  ultima.onresult({results:[[{transcript:"mapa"}]]});
  ultima.onresult({results:[[{transcript:"mapas"}],[{transcript:"e gráficos"}]]});
  assert.equal(campo.value,"Quero mapas e gráficos");assert.equal(n,2);
  botao.onclick();assert.equal(campo.readOnly,false);
  botao.onclick();ultima.onerror({error:"not-allowed"});assert.match(estado.textContent,/negado/);
  botao.onclick();fim();ultima.onresult({results:[[{transcript:"ignorar"}]]});assert.equal(n,2);
  prepararDitado(campo,botao,estado,()=>{},null);assert.equal(botao.hidden,true)
 }finally{
  if(doc)globalThis.document=doc;else delete globalThis.document;
  if(win)globalThis.window=win;else delete globalThis.window
 }
});
