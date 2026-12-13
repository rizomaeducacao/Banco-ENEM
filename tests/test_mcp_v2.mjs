import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import worker,{rpc} from '../api/v2-worker.js';
import {annotateDiscrimination} from '../site/v2/tri.js';
const message=(method,params={})=>({jsonrpc:'2.0',id:5,method,params});
async function call(name,args={}){
 const res=await rpc(message('tools/call',{name,arguments:args}));
 assert.equal(res.result.isError,false,res.result.content[0].text.slice(0,120));
 return JSON.parse(res.result.content[0].text);
}
test("MCP por entrada padrão negocia versão e anuncia cinco consultas de leitura",()=>{
 const req=[message('initialize',{protocolVersion:'2025-11-25'}),{jsonrpc:'2.0',method:'notifications/initialized'},message('tools/list')];
 const result=spawnSync(process.execPath,['api/mcp.mjs'],{input:req.map(x=>JSON.stringify(x)).join('\n')+'\n',encoding:'utf8'});
 assert.equal(result.status,0);
 const lines=result.stdout.trim().split('\n').map(x=>JSON.parse(x));
 assert.equal(lines.length,2);assert.equal(lines[0].result.protocolVersion,'2025-11-25');
 assert.equal(lines[1].result.tools.length,5);
 assert.ok(lines[1].result.tools.every(t=>t.annotations.readOnlyHint));
});
test("MCP HTTP aceita descoberta, rejeita escritas e valida argumentos",async()=>{
 const send=(msg)=>worker.fetch(new Request('https://example.org/mcp',{method:'POST',body:JSON.stringify(msg)}));
 const result=await (await send(message('server/discover'))).json();
 assert.deepEqual(result.result.supportedVersions,['2026-07-28']);
 assert.equal((await send(message('tools/call',{name:'apagar'})).then(x=>x.json())).error.code,-32602);
 assert.equal((await rpc(message('tools/call',{name:'consultar_questao',arguments:{ano:1999,id:'12',area:'CH'}}))).error.code,-32602);
 assert.equal((await send({jsonrpc:'2.0',method:'notifications/initialized'})).status,202)
});
test("Discriminação relativa preserva empates e exclui anuladas entre edições e áreas",()=>{
 const q=(a,area='CH',ano=2023,anulado=false)=>({area,ano,anulado_ou_abandonado:anulado,tri:{a_discriminacao:a}});
 const rows=annotateDiscrimination([q(.2),q(1),q(1),q(3),q(4),q(5,'MT'),q(4,'CH',2025),q(3,'CH',2023,true)]);
 assert.equal(rows[0].discriminacao.label,'Muito baixa');
 assert.equal(rows[1].discriminacao.rank,rows[2].discriminacao.rank);
 assert.equal(rows[4].discriminacao.label,'Muito alta');assert.equal(rows[4].discriminacao.total,5);
 assert.equal(rows[7].discriminacao,undefined)
});
const source='content-fixtures/dados/v2-conteudo/publicados';
test("API e MCP consultam o acervo publicado com posições, gabarito, imagem, TRI e proporções",{skip:!existsSync(source+'/indice.json')},async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async url=>{
  const s=String(url),suffix=s.split('/dados/')[1];
  const path=(s.includes('/content/microdados-v2/')?'content-fixtures/':'fixtures/')+'dados/'+suffix;
  return existsSync(path)?new Response(readFileSync(path),{headers:{'Content-Type':'application/json'}}):new Response(null,{status:404})
 };
 try{
  const coverage=await call('cobertura_enem');
  assert.equal(coverage.anos.length,17);
  const search=await call('buscar_questoes',{ano:2023,area:'CH',q:'ilegalidades'});
  assert.ok(search.questoes.some(q=>q.id==='141350'&&q.inicio));
  const query={ano:2023,area:'CH',id:'141350'};
  const detail=await call('consultar_questao',query);
  assert.ok(detail.conteudo.texto_base.includes('ilegalidades'));
  assert.equal(Object.keys(detail.conteudo.alternativas).length,5);
  assert.ok(detail.habilidade_texto.length>20);assert.ok(detail.discriminacao.label);
  assert.ok(detail.dificuldade.score>8);assert.equal(detail.proficiencia,undefined);
  const curve=await call('alternativas_por_proficiencia',{...query,nota:750,faixa:10});
  assert.equal(curve.dados.inicio,750);assert.equal(curve.dados.fim_exclusivo,760);
  assert.ok(curve.dados.contagens.A>0);assert.ok(curve.probabilidade_teorica_3pl>.66);
  const q25=(await call('buscar_questoes',{ano:2025,area:'CH'})).questoes[0];
  const item=await call('consultar_questao',{ano:2025,area:'CH',id:q25.id});
  assert.ok(item.conteudo.facsimile.src.endsWith('.jpg'));
  assert.ok(existsSync(source+'/figuras/2025/CH/'+q25.id+'.jpg'));
  assert.equal(item.status_edicao,'validado_inep_parcial');
  const res=await worker.fetch(new Request('https://example.org/v2/questoes?ano=2023&area=CH&q=trabalho'));
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),'*');
  assert.ok((await res.json()).total>0)
 }finally{globalThis.fetch=original}
});

test("MCP curva_completa retorna tabela compacta com CCI",async()=>{
 const original=globalThis.fetch;
 const q={ano:2023,area:"CH",id:"12",co_item:12,origem:"inep_download_integral",gabarito:"B",cci:{modelo:"3pl"},tri:{a_discriminacao:2,b_dificuldade:1,c_chute:.2},proficiencia:{colunas:["inicio","A","B","C","D","E","em_branco","multipla","nao_apresentado","outra"],serie:{"10":[[720,5,18,3,2,1,1,1,1,0]]},minimo_apresentacoes:30,denominador:"A-E e branco/dupla"}};
 globalThis.fetch=async url=>String(url).endsWith("/indice.json")?Response.json({status:"validado_inep",areas:{CH:[q]}}):Response.json(q);
 try{
  const result=await call("curva_completa",{ano:2023,area:"CH",id:"12"});
  assert.equal(result.faixa,10);
  assert.equal(result.serie[0][result.colunas.indexOf("B")],18);
  assert.equal(result.serie[0][result.colunas.indexOf("nota_cci")],725);
  assert.ok(result.serie[0][result.colunas.indexOf("probabilidade_teorica_3pl")]>.8)
 }finally{globalThis.fetch=original}
});
