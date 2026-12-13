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
