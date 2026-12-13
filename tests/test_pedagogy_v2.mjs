import test from 'node:test';
import assert from 'node:assert/strict';
import {skillText,difficulty,examDifficulty} from '../site/v2/pedagogy.js';
import {lightEmbedding,cosineQuantized} from '../site/v2/semantic.js';
import {hashWord} from '../site/v2/search.js';
const profile={areas:{CH:{min:289.432,max:1614.224,quintis:[527.325,568.086,610.489,665.279],n:758},MT:{min:374.1,max:2262.443,quintis:[598.298,657.96,699.011,741.476]}}};
const q=(b,area="CH")=>({area,habilidade:6,origem:"inep_download_integral",tri:{b_em_pontos_enem:b}});
test("habilidade depende da área e texto ilegível é recusado",()=>{const m={matriz:{CH:{"6":"Interpretar diferentes representações gráficas."},MT:{"6":"Interpretar informações quantitativas."}}};assert(skillText(q(500),m).includes("gráficas"));assert(skillText(q(500,"MT"),m).includes("quantitativas"));assert.equal(skillText(q(500),{matriz:{CH:{"6":"þʍ˵Ʉɲˏ̛̌Ʉ͍ࢫɄ͛ࢫͩʍɲ̛̌˵̛ʳˏɄ͛"}}}),null)});
test("escala min-max por área, quintis e itens inválidos",()=>{assert.equal(difficulty(q(289.432),profile).score,0);assert.equal(difficulty(q(1614.224),profile).score,10);assert.equal(difficulty(q(737.6),profile).label,"Muito difícil");assert(Math.abs(difficulty(q(737.6),profile).score-3.3829)<.001);assert.equal(difficulty(q(550),profile).label,"Fácil");assert.equal(difficulty(q(500,"MT"),profile).label,"Muito fácil");assert.equal(difficulty({...q(600),anulado_ou_abandonado:true},profile),null);assert.equal(examDifficulty([q(289.432),q(1614.224)],profile).mean,5)});
test("projeta uma descrição natural no modelo e compara vetores",()=>{
 const base64=v=>Buffer.from(Int8Array.from(v)).toString("base64");
 const model={dim:3,vocab:{[hashWord("cidade")]:[base64([100,0,0]),.01],[hashWord("periferia")]:[base64([60,20,0]),.01],[hashWord("moradia")]:[base64([100,0,0]),.01]}};
 const res=lightEmbedding("Quero uma questão sobre cidades, periferias e moradia",model);assert.equal(res.hits,3);
 assert(cosineQuantized(res.vector,base64([127,1,0]))>cosineQuantized(res.vector,base64([0,0,127])));
 assert.equal(lightEmbedding("palavra desconhecida",model).vector,null)
});

import {examProfile, chance} from '../site/v2/data.js';
import {examSeries} from '../site/v2/exam-curves.js';
const triItem=(id,a,b,c,area="CH")=>({ano:2023,id,area,tri:{a_discriminacao:a,b_dificuldade:b,c_chute:c}});
test("CCI da prova soma as chances e mostra a fração esperada de acertos",()=>{
 const x=triItem("a",1,1,.2),y=triItem("b",2,1,.4);
 const profile=examProfile([x,y],600);
 assert.ok(Math.abs(profile.expected-1.3)<1e-10);
 assert.ok(Math.abs(profile.mean-.65)<1e-10);
 assert.deepEqual(profile.values,[chance(x,600),chance(y,600)]);
 const series=examSeries([x,y]);
 assert.equal(series.mean.length,161);
 assert.equal(series.mean[80],profile.mean);
 assert.ok(series.mean.every((v,i)=>v>=0&&v<=1&&(!i||v>=series.mean[i-1])));
 assert.equal(examProfile([y,x],729).mean,examProfile([x,y],729).mean);
});
test("itens inválidos e anulados não contam como erro nem alteram a ordem",()=>{
 const x=triItem("a",1,1,.2),bad=triItem("b",-1,1,.4),cancelled={...x,anulado_ou_abandonado:true};
 const result=examProfile([bad,x,cancelled,{}],750);
 assert.equal(result.count,1);
 assert.equal(result.expected,chance(x,750));
 assert.deepEqual(result.values,[null,chance(x,750),null,null]);
 assert.equal(examProfile([bad,cancelled],600).mean,null);
 assert.equal(examProfile([],600).expected,null);
 assert.equal(examSeries([bad,x,cancelled]).valid[0].order,2);
});
test("a visão por área mantém a numeração da prova e recalcula a curva",()=>{
 const items=[triItem("1",1,1,.2),triItem("2",1,2,.15,"MT"),triItem("3",1,0,.1)];
 const math=examSeries(items,"MT");
 assert.deepEqual(math.rows.map(x=>x.order),[2]);
 assert.equal(math.mean[80],chance(items[1],600));
 assert.deepEqual(examSeries(items,"CH").rows.map(x=>x.order),[1,3]);
 assert.equal(examSeries(items,"LC").valid.length,0);
});
