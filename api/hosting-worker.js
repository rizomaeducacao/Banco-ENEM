// Cloudflare Workers independente, com assets compilados na mesma publicação.
import api from "./v2-worker.js";
export default {async fetch(request,env){
 const u=new URL(request.url),p=u.pathname;
 if(p==="/v2"||p.startsWith("/v2/")||p==="/mcp"||p==="/mcp/"){
  if(p==="/mcp/"){u.pathname="/mcp";request=new Request(u,request)}
  return api.fetch(request,{...env,PORTAL_URL:env.PORTAL_URL||u.origin+"/"})
 }
 const aliases={"/ia":"/integrar.html","/questoes":"/banco.html","/banco":"/banco.html","/aprendizagem":"/aprendizagem.html","/internacional":"/internacional.html","/integrar":"/integrar.html"};
 if(aliases[p]){u.pathname=aliases[p];return env.ASSETS.fetch(new Request(u,request))}
 return env.ASSETS.fetch(request)
}};
