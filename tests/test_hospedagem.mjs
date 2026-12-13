import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {execFileSync} from "node:child_process";

test("Pacote cPanel e Node atendem o caminho /banco, API e MCP remoto",async()=>{
 const temp=await mkdtemp(join(tmpdir(),"enem-hospedagem-"));
 const original=globalThis.fetch;
 let server;
 try{
  execFileSync("python",["-m","zipfile","-e","pacotes/banco-enem-node.zip",temp]);
  process.env.BASE_PATH="/banco";
  process.env.PORTAL_URL="https://austral.lat/banco/";
  process.env.API_ORIGIN="https://austral.lat";
  const {createServer}=await import(pathToFileURL(join(temp,"server.mjs")));
  server=createServer();await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const root="http://127.0.0.1:"+server.address().port+"/banco";
  const q={ano:2023,area:"CH",id:"12",co_item:12,origem:"inep_download_integral",gabarito:"B",tri:{a_discriminacao:2,b_dificuldade:1,c_chute:.2},cci:{modelo:"3pl"},proficiencia:{colunas:["inicio","A","B","C","D","E","em_branco","multipla","nao_apresentado","outra"],serie:{"10":[[720,5,18,3,2,1,1,1,1,0]]}}};
  globalThis.fetch=async url=>String(url).endsWith("/indice.json")?Response.json({status:"validado_inep",areas:{CH:[q]}}):Response.json(q);
  const home=await original(root+"/");assert.equal(home.status,200);assert.match(await home.text(),/Banco ENEM/);
  const ia=await original(root+"/ia");assert.equal(ia.status,200);assert.match(await ia.text(),/Gemini e outras IAs/);
  const config=await original(root+"/portal-config.js");assert.match(await config.text(),/https:\/\/austral.lat\/banco\/v2/);
  const llms=await original(root+"/llms.txt");assert.equal(llms.status,200);assert.match(await llms.text(),/https:\/\/austral.lat\/banco\/v2/);
  const schema=await (await original(root+"/openapi.json")).json();assert.equal(schema.servers[0].url,"https://austral.lat/banco/v2");
  const curve=await original(root+"/v2/curva?ano=2023&area=CH&id=12&faixa=10&formato=csv");assert.equal(curve.status,200);assert.match(await curve.text(),/"720","730","31","29"/);
  const rpc=async(method,params={})=>original(root+"/mcp",{method:"POST",headers:{"content-type":"application/json","accept":"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
  const init=await (await rpc("initialize",{protocolVersion:"2025-11-25"})).json();assert.equal(init.result.protocolVersion,"2025-11-25");
  const tools=await (await rpc("tools/list")).json();assert.ok(tools.result.tools.some(t=>t.name==="curva_completa"));
  const result=await (await rpc("tools/call",{name:"curva_completa",arguments:{ano:2023,area:"CH",id:"12"}})).json();
  assert.equal(result.result.isError,false);
  assert.equal((await original(root+"/server.mjs")).status,404);
  assert.equal((await original(root+"/mcp")).status,405);
 }finally{globalThis.fetch=original;if(server)await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true})}
});
