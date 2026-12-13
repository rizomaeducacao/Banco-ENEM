// Servidor HTTP independente, Node.js 22+, sem dependências externas.
// O pacote contém o worker ESM e os arquivos estáticos compilados.
import http from "node:http";
import {createReadStream} from "node:fs";
import {stat} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import api from "./api/v2-worker.js";

const files=fileURLToPath(new URL("./public/",import.meta.url));
const aliases={"/":"/index.html","/ia":"/integrar.html","/integrar":"/integrar.html","/banco":"/banco.html","/questoes":"/banco.html","/internacional":"/internacional.html","/aprendizagem":"/aprendizagem.html"};
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".txt":"text/plain; charset=utf-8",".csv":"text/csv; charset=utf-8",".svg":"image/svg+xml",".jpg":"image/jpeg",".jpeg":"image/jpeg",".png":"image/png",".webp":"image/webp",".woff2":"font/woff2",".woff":"font/woff",".ttf":"font/ttf",".wasm":"application/wasm",".bcmap":"application/octet-stream",".pfb":"application/octet-stream"};
const prefix=(process.env.BASE_PATH||"").replace(/\/$/,"");
const publicPortal=process.env.PORTAL_URL;
const origin=process.env.API_ORIGIN|| (publicPortal?new URL(publicPortal).origin:"http://localhost:8787");
const env={...process.env,PORTAL_URL:publicPortal||origin+(prefix?prefix+"/":"/")};
function send(res,status,body,headers={}){
 res.writeHead(status,{"content-type":"text/plain; charset=utf-8","x-content-type-options":"nosniff",...headers});res.end(body)
}
export function createServer(){
 return http.createServer(async(req,res)=>{
  try{
   const u=new URL(req.url||"/",origin),method=req.method||"GET";
   if(prefix&&u.pathname===prefix){u.pathname+="/";send(res,302,"",{location:u.pathname+u.search});return}
   if(prefix&&u.pathname.startsWith(prefix+"/"))u.pathname=u.pathname.slice(prefix.length);
   if(u.pathname==="/health"){send(res,200,JSON.stringify({status:"ok",service:"banco-enem"}),{"content-type":"application/json"});return}
   if(u.pathname==="/mcp/" )u.pathname="/mcp";
   if(u.pathname==="/mcp"||u.pathname==="/v2"||u.pathname.startsWith("/v2/")){
    const chunks=[];let size=0;
    if(method!=="GET"&&method!=="HEAD")for await(const c of req){size+=c.length;if(size>16384){send(res,413,"Corpo muito grande");return}chunks.push(c)}
    const request=new Request(u.href,{method,headers:req.headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})});
    const r=await api.fetch(request,env);res.writeHead(r.status,Object.fromEntries(r.headers));
    res.end(method==="HEAD"?undefined:Buffer.from(await r.arrayBuffer()));return
   }
   if(!["GET","HEAD"].includes(method)){send(res,405,"Método não permitido",{allow:"GET, HEAD"});return}
   if(u.pathname!=="/"&&u.pathname.endsWith("/")&&aliases[u.pathname.slice(0,-1)]){send(res,302,"",{location:(prefix||"")+u.pathname.slice(0,-1)+u.search});return}
   const relative=decodeURIComponent(aliases[u.pathname]||u.pathname).replace(/^\/+/, "");
   if(!relative||relative.split(/[\\/]/).some(v=>v.startsWith(".")||v==="..")){send(res,404,"Não encontrado");return}
   const file=path.resolve(files,relative);if(!file.startsWith(path.resolve(files)+path.sep)){send(res,404,"Não encontrado");return}
   const info=await stat(file).catch(()=>null);if(!info?.isFile()){send(res,404,"Não encontrado");return}
   res.writeHead(200,{"content-type":mime[path.extname(file)]||"application/octet-stream","content-length":info.size,"cache-control":file.endsWith(".html")?"no-cache":"public,max-age=3600","x-content-type-options":"nosniff"});
   if(method==="HEAD")res.end();else createReadStream(file).on("error",()=>res.destroy()).pipe(res)
  }catch(e){if(!res.headersSent)send(res,500,"Falha ao processar a consulta");else res.destroy()}
 })
}
export function start(){
 const server=createServer(),port=Number(process.env.PORT||8787);
 server.listen(port,process.env.HOST||"127.0.0.1",()=>console.log("Banco ENEM disponível na porta "+port));
 return server
}
