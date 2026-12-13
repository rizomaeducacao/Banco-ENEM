import {descrever,questaoParaProva} from "./descritores.js";
import {validarAvaliacao} from "./apuracao.js";
// Metadados públicos do banco. As respostas são fictícias. Nenhuma ficha preenchida.
const dados=[
 [2023,"140581",49,"E",8,2.88883,0.67105,0.18912],
 [2023,"141118",62,"C",7,2.58516,0.39346,0.17772],
 [2023,"140476",85,"D",14,2.98259,1.04358,0.22825],
 [2023,"140815",83,"C",28,1.15078,0.24134,0.01092],
 [2023,"140499",67,"B",30,1.53812,0.12887,0.18969],
 [2023,"140453",48,"A",17,3.06915,0.94872,0.17725],
 [2023,"141350",81,"A",12,1.97882,2.37904,0.24518],
 [2023,"140612",46,"C",6,1.82461,0.19307,0.25114],
 [2022,"140631",55,"B",28,1.57605,2.33974,0.25072],
 [2022,"87207",51,"E",17,4.79392,1.19623,0.12998],
 [2022,"141030",61,"E",16,3.15825,0.30776,0.14196],
 [2022,"141384",72,"D",18,3.39376,1.05605,0.15958],
 [2022,"140572",87,"B",19,2.46583,0.73772,0.17053],
 [2019,"95648",88,"C",8,2.21046,1.12907,0.18621],
 [2019,"86934",56,"D",17,0.61655,1.00168,0.04145],
 [2019,"66498",49,"C",30,1.31749,0.44063,0.18259]
];
export function demonstracao(){
 const itens=dados.map(([ano,id,printed,gabarito,habilidade,a_discriminacao,b_dificuldade,c_chute])=>{
  const q={ano,id,printed,area:"CH",co_item:Number(id),gabarito,habilidade,tri:{a_discriminacao,b_dificuldade,c_chute}};
  return questaoParaProva(q,descrever(q,null,{}))
 });
 return [0,1].map(p=>{
  const itensProva=p?itens.slice(0,8):itens.slice(8);
  const alunos=Array.from({length:24},(_,i)=>({id:"E"+String(i+1).padStart(2,"0"),respostas:itensProva.map((q,j)=>{
   const g=q.ficha.gabarito;
   if((i*3+j*7)%43===18)return "";
   if((i*11+j*5)%23 < [15,10,19,13,7,16,10,14][j]+(p?2:-1))return g;
   return "ABCDE".replace(g,"")[(i+j*2)%4]
  })}));
  return validarAvaliacao({data:p?"2026-05-20":"2026-03-18",turma:"Exemplo · 3º ano",nome:p?"Humanas II":"Humanas I",itens:itensProva,alunos})
 })
}

import {criarItemProprio} from "./prova-propria.js";
import {HABILIDADES_BASE,OPCOES} from "./descritores.js";

// Laboratório isolado. Os códigos locais e pesos inventados não correspondem
// a questões reais nem podem ser incorporados ao catálogo do ENEM.
export function laboratorio(){
 const categorias=[["MAPA","LEITURA"],["GRAFICO","VOCAB"],["MAPA","VOCAB"],["GRAFICO","LEITURA"],["LEITURA"],["VOCAB","MAPA"]];
 return [0,1].map(etapa=>{
  const itens=categorias.map((codigos,i)=>{
   const gabarito=OPCOES[(i+etapa)%5];
   const q=criarItemProprio("local/prova/00000000-0000-4000-8000-00000000000"+etapa+"-q"+(i+1),gabarito,i+1,"Tarefa simulada "+(i+1));
   const f=q.ficha;f.versao=2;f.origem="local";
   f.principal={codigo:"DEMO",texto:"Descritor de demonstração"};
   f.habilidades=codigos.map((codigo,j)=>({...HABILIDADES_BASE.find(h=>h.codigo===codigo),exigencia:j?"apoio":"central"}));
   OPCOES.forEach((letra,k)=>{
    const pos=(k-OPCOES.indexOf(gabarito)+5)%5;
    f.alternativas[letra].sinais=[[1,-.5,.25,-1,0][pos]];
    f.alternativas[letra].sinais_habilidades=codigos.map((_,j)=>(j?[.25,0,-.5,.25,0]:[1,-1,.25,-.5,0])[pos])
   });
   return q
  });
  const alunos=Array.from({length:12},(_,j)=>({
   id:"F"+String(j+1).padStart(2,"0"),
   respostas:itens.map((q,i)=>{
    const erro=(i*7+j*3+etapa*4)%12>=[3,9,4,8,9,5][i]+etapa;
    return erro?OPCOES[(i+etapa+1+(j%3))%5]:q.ficha.gabarito
   }),certeza:itens.map((q,i)=>(i+j*3+etapa)%4)
  }));
  return validarAvaliacao({nome:etapa?"Segunda atividade":"Primeira atividade",turma:"Simulação · Habilidades",data:etapa?"2026-05-21":"2026-03-19",itens,alunos})
 })
}
