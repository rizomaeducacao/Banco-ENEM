import {descrever,BASE_FICHAS} from "../site/v2/descritores.js";
// API v2, independente da API legada. GET e dados agregados exclusivamente.
import {annotateDiscrimination} from "../site/v2/tri.js";
import {skillText,difficulty} from "../site/v2/pedagogy.js";
const CONTENT="https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/refs/heads/content/microdados-v2/dados";
const VALID = "validado_inep";
const PUBLIC=new Set([VALID,"validado_inep_parcial"]);
const quality=(q,v,a)=>q.qualidade_area||v.qualidade_areas?.[a]||{status:v.status===VALID?VALID:"requer_revisao"};
const DEFAULT_DATA = "https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/refs/heads/data/microdados-v2/dados/v2";
const DEFAULT_REF = "https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/refs/heads/codex/microdados-v2/dados/v2-referencia";
const DEFAULT_BOOKLETS="https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/refs/heads/codex/microdados-v2/dados/v2-cadernos";
const AREAS = ["CH","LC","CN","MT"], LETTERS = ["A","B","C","D","E"], WIDTHS = [1,5,10,25,50];
const CORS = {"access-control-allow-origin":"*","access-control-allow-methods":"GET, OPTIONS","access-control-allow-headers":"Content-Type","content-type":"application/json; charset=utf-8"};
const json = (body,status=200) => new Response(JSON.stringify(body).replaceAll("https://raw.githubusercontent.com/rizomaeducacao/ENEM/","https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/"), {status,headers:{...CORS,"cache-control":status===200?"public,max-age=300":"no-store"}});
class APIError extends Error {constructor(status,message){super(message);this.status=status}}
function integer(value,lo,hi,label,defaultValue) {
  if(value===null && defaultValue!==undefined)return defaultValue;
  if(value===null || !/^\d+$/.test(value)||!Number.isSafeInteger(Number(value))||Number(value)<lo||Number(value)>hi)
    throw new APIError(400,label+" inválido");
  return Number(value);
}
function year(p){return integer(p.get("ano"),2009,2025,"ano")}
function area(p,required=true){const s=(p.get("area")||"").toUpperCase();if(!s&&!required)return null;if(!AREAS.includes(s))throw new APIError(400,"area deve ser CH, LC, CN ou MT");return s}
function id(p){const s=p.get("id")||p.get("co_item")||"";if(!/^[0-9a-zA-Z-]{1,80}$/.test(s))throw new APIError(400,"id de item inválido");return s}
function base(value){return value.replace(/\/$/,"")}
async function load(root,path){
  const r=await fetch(root+"/"+path,{headers:{"accept":"application/json"}});
  if(r.status===404)throw new APIError(404,"Dados indisponíveis ou item não encontrado");
  if(!r.ok)throw new APIError(502,"Fonte temporariamente indisponível");
  return r.json();
}
async function index(root,y){
  const v=await load(root,y+"/indice.json");
  if(!PUBLIC.has(v.status))throw new APIError(503,"Edição ainda não validada");
  return v
}
async function item(root,p){
  const y=year(p),a=area(p),ident=id(p),v=await index(root,y);
  let matches=v.areas[a].filter(x=>x.id===ident);
  if(!matches.length && p.has("co_item"))matches=v.areas[a].filter(x=>String(x.co_item)===ident);
  if(matches.length>1)throw new APIError(409,"CO_ITEM tem variantes; consulte /v2/questoes e use o id");
  if(!matches.length)throw new APIError(404,"Item não encontrado nesta edição/área");
  const q=await load(root,[y,a,matches[0].id+".json"].join("/"));
  if(q.origem!=="inep_download_integral")throw new APIError(503,"Origem ainda não validada");
  const group=annotateDiscrimination(v.areas[a].map(x=>({...x,ano:y,area:a})));
  return {...q,discriminacao:group.find(x=>x.id===q.id)?.discriminacao||null,qualidade_area:quality(q,v,a),status_edicao:v.status};
}
export function binDetails(q, width, row) {
  const [inicio,...values]=row, cols=q.proficiencia.colunas.slice(1);
  const counts=Object.fromEntries(cols.map((k,i)=>[k,values[i]]));
  const nValid=LETTERS.reduce((s,k)=>s+counts[k],0), n=nValid+counts.em_branco+counts.multipla;
  const proportions=Object.fromEntries(LETTERS.map(k=>[k,n?counts[k]/n:null]));
  const valid=Object.fromEntries(LETTERS.map(k=>[k,nValid?counts[k]/nValid:null]));
  return {inicio,fim_exclusivo:inicio+width,n_apresentados:n,n_validas:nValid,contagens:counts,proporcoes:proportions,proporcoes_validas:valid};
}
function cci(q,note){
  if(!q.cci)return null;
  const {a_discriminacao:a,b_dificuldade:b,c_chute:c}=q.tri;
  return c+(1-c)/(1+Math.exp(-a*((note-500)/100-b)));
}
function verified(q,entry){
 return !!entry&&!q.anulado_ou_abandonado&&q.gabarito===entry.gabarito&&entry.posicoes?.some(p=>q.posicoes?.some(t=>t.co_prova===p.co_prova&&t.posicao_inep===p.posicao_inep));
}
function fold(text){return String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")}
const itemUrl=q=>"https://banco-enem-professor.dimpledsequoia16.chatgpt.site/banco?"+new URLSearchParams({ano:q.ano,area:q.area,id:q.id});
const api={async fetch(request,env={}){
  const content=base(env.CONTENT_BASE||CONTENT),published=content+"/v2-conteudo/publicados";
  if(new URL(request.url).pathname==="/mcp")return mcp(request,env);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:CORS});
  if(request.method!=="GET")return json({erro:"Método não permitido"},405);
  const u=new URL(request.url),p=u.searchParams,root=base(env.DATA_BASE||DEFAULT_DATA),ref=base(env.REFERENCE_BASE||DEFAULT_REF),booklets=base(env.BOOKLETS_BASE||DEFAULT_BOOKLETS);
  try{
    switch(u.pathname.replace(/\/$/,"")){
      case "":case "/v2":case "/v2/indice":{
        const v=await load(root,"indice.json");return json({...v,anos:v.anos.filter(x=>PUBLIC.has(x.status))});
      }
      case "/v2/cobertura":return json(await load(published,"indice.json"));
      case "/v2/edicao":{const y=year(p);await index(root,y);return json(await load(root,y+"/manifest.json"))}
      case "/v2/questoes":{
        const y=year(p),a=area(p,false),v=await index(root,y);
        let rows=(a?[a]:AREAS).flatMap(k=>(v.areas[k]||[]).map(x=>({...x,area:k,ano:y,qualidade_area:quality(x,v,k),status_edicao:v.status})));
        annotateDiscrimination(rows);
        const query=fold(p.get("q")||"").trim();
        if(query.length>160)throw new APIError(400,"Use até 160 caracteres na busca");
        const text=!!query, only=p.get("com_conteudo")==="1";
        const data=await load(published,y+(text?".json":"-lista.json")).catch(e=>{if(text||only)throw e;return {}});
        const words=query.split(/\s+/);
        rows=rows.flatMap(q=>{
          const rec=data[q.area+"/"+q.id],ok=rec&&!q.anulado_ou_abandonado&&rec.gabarito===q.gabarito;
          const c=ok?rec.conteudo:null;
          const stem=c?[c.texto_base,c.comando].filter(Boolean).join(" ").replace(/\s+/g," ").trim():ok?rec.inicio:null;
          if((only||text)&&!ok)return [];
          if(text){const body=fold([stem,c?.referencia,...Object.values(c?.alternativas||{})].join(" "));if(!words.every(w=>body.includes(w)))return []}
          return [{...q,inicio:stem?.slice(0,185)||null,numero:ok?rec.numero:null,com_conteudo:!!ok,url:itemUrl(q)}]
        });
        if(p.has("co_item"))rows=rows.filter(x=>String(x.co_item)===p.get("co_item"));
        if(p.has("habilidade")){const h=integer(p.get("habilidade"),1,30,"habilidade");rows=rows.filter(x=>x.habilidade===h)}
        for(const [key,field,op] of [["acerto_min","percentual_acerto","min"],["acerto_max","percentual_acerto","max"]]){
          if(p.has(key)){const n=Number(p.get(key));if(p.get(key)===""||!Number.isFinite(n)||n<0||n>100)throw new APIError(400,key+" inválido");rows=rows.filter(x=>x[field]!=null&&(op==="min"?x[field]>=n:x[field]<=n))}
        }
        const page=integer(p.get("pagina"),1,10000,"pagina",1),limit=integer(p.get("limite"),1,100,"limite",50);
        return json({ano:y,total:rows.length,pagina:page,limite:limit,questoes:rows.slice((page-1)*limit,page*limit)})
      }
      case "/v2/descritores":{
        const q=await item(root,p);
        const [matrix,fichas]=await Promise.all([load(content+"/v2-pedagogia","habilidades.json").catch(()=>null),load(BASE_FICHAS,"fichas.json").catch(()=>null)]);
        if(!fichas)throw new APIError(503,"Catálogo de fichas indisponível");
        return json(descrever(q,skillText(q,matrix),fichas))
      }
      case "/v2/questao":
      case "/v2/conteudo":{
        const q=await item(root,p);
        const [rows,matrix,scale,fichas]=await Promise.all([load(published,q.ano+".json"),load(content+"/v2-pedagogia","habilidades.json").catch(()=>null),load(content+"/v2-pedagogia","escala.json").catch(()=>null),load(BASE_FICHAS,"fichas.json").catch(()=>null)]);
        const rec=rows[q.area+"/"+q.id],ok=verified(q,rec);
        const extra={url:itemUrl(q),numero:ok?rec.numero:null,status_conteudo:ok?rec.conteudo.status:"sem_vinculo_confirmado",conteudo:ok?rec.conteudo:null,habilidade_texto:skillText(q,matrix),dificuldade:difficulty(q,scale)};
        extra.descritores=fichas?descrever(q,extra.habilidade_texto,fichas):null;
        if(u.pathname.startsWith("/v2/conteudo")){
          const book=await load(booklets,q.ano+".json").catch(()=>null);
          return json({ano:q.ano,area:q.area,id:q.id,...extra,referencias:book?.referencias_itens?.[q.area+"/"+q.id]||[]});
        }
        if(p.get("compacta")==="1"){delete q.proficiencia;delete q.posicoes}
        return json({...q,...extra});
      }
      case "/v2/curva":{
        const q=await item(root,p),width=integer(p.get("faixa"),1,50,"faixa",1);
        if(!WIDTHS.includes(width))throw new APIError(400,"faixa deve ser 1, 5, 10, 25 ou 50");
        if(!q.proficiencia)return json({id:q.id,status:q.status_estatisticas,qualidade_area:q.qualidade_area,status_edicao:q.status_edicao,serie:null});
        const rows=q.proficiencia.serie[String(width)]||[];
        const result={ano:q.ano,area:q.area,id:q.id,gabarito:q.gabarito,qualidade_area:q.qualidade_area,status_edicao:q.status_edicao,faixa:width,minimo_apresentacoes:q.proficiencia.minimo_apresentacoes,denominador:q.proficiencia.denominador};
        if(p.has("nota")){
          const n=Number(p.get("nota"));if(p.get("nota")===""||!Number.isFinite(n)||n< -100||n>=2000)throw new APIError(400,"nota inválida");
          const start=Math.floor(n/width)*width,row=rows.find(r=>r[0]===start);
          return json({...result,nota:n,status:row?"calculada":"faixa_nao_publicada",dados:row?binDetails(q,width,row):null,probabilidade_teorica_3pl:cci(q,n)})
        }
        return json({...result,serie:rows.map(r=>binDetails(q,width,r))});
      }
      case "/v2/cadernos":return json(await load(booklets,p.has("ano")?integer(p.get("ano"),2009,2026,"ano")+".json":"indice.json"));
      case "/v2/referencia":return json(await load(ref,p.has("ano")?year(p)+".json":"indice.json"));
      default:throw new APIError(404,"Rota não encontrada");
    }
  }catch(e){return json({erro:e instanceof APIError?e.message:"Falha ao consultar a fonte"},e instanceof APIError?e.status:502)}
}};
export default api;
const ano={type:"integer",minimum:2009,maximum:2025,description:"Edição do ENEM"},
 areaArg={type:"string",enum:AREAS,description:"CH, LC, CN ou MT"},
 identity={ano,area:areaArg,id:{type:"string",description:"ID retornado pela busca. O número impresso pode variar entre cadernos."}};
function tool(name,description,properties,required){
 return {name,description,inputSchema:{type:"object",properties,required,additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:true}}
}
const tools=[
 tool("buscar_questoes","Encontra questões do ENEM com enunciado por edição, área, habilidade e palavras no texto ou alternativas. Use palavras curtas e relevantes. Retorna ID, início, TRI e link.",{ano,area:areaArg,q:{type:"string",maxLength:160},habilidade:{type:"integer",minimum:1,maximum:30},limite:{type:"integer",minimum:1,maximum:15},pagina:{type:"integer",minimum:1,maximum:10000}},["ano"]),
 tool("consultar_questao","Obtém enunciado, figuras, alternativas, gabarito, fonte, habilidade, parâmetros TRI, discriminação e ficha de descritores. Respeite campos pendentes e trate hipóteses como possibilidades. Avise quando o conteúdo estiver ausente ou for um recorte automático.",identity,["ano","area","id"]),
 tool("alternativas_por_proficiencia","Consulta contagens e proporções observadas de A a E para uma nota e faixa, além da probabilidade teórica de acerto. Preserve avisos sobre cobertura parcial e faixas ausentes.",{...identity,nota:{type:"number",minimum:0,maximum:1500},faixa:{type:"integer",enum:WIDTHS}},["ano","area","id","nota"]),
 tool("cobertura_enem","Informa quantas questões editáveis e recortes estão disponíveis por edição.",{},[])
];
const routes=["questoes","questao","curva","cobertura"];
export async function rpc(msg,env={}){
 const reply=result=>({jsonrpc:"2.0",id:msg?.id??null,result});
 const error=(code,message)=>({jsonrpc:"2.0",id:msg?.id??null,error:{code,message}});
 if(!msg||msg.jsonrpc!=="2.0"||typeof msg.method!=="string")return error(-32600,"Requisição inválida");
 if(!Object.hasOwn(msg,"id"))return null;
 const serverInfo={name:"banco-enem",version:"2.1.0"},capabilities={tools:{}};
 if(msg.method==="server/discover")return reply({supportedVersions:["2026-07-28"],serverInfo,capabilities});
 if(msg.method==="initialize")return reply({protocolVersion:["2025-11-25","2025-06-18","2025-03-26","2024-11-05"].includes(msg.params?.protocolVersion)?msg.params.protocolVersion:"2025-11-25",serverInfo,capabilities});
 if(msg.method==="ping")return reply({});
 if(msg.method==="tools/list")return reply({tools});
 if(msg.method!=="tools/call")return error(-32601,"Método desconhecido");
 const index=tools.findIndex(t=>t.name===msg.params?.name);
 if(index<0)return error(-32602,"Ferramenta desconhecida");
 const schema=tools[index].inputSchema,args=msg.params.arguments??{};
 if(typeof args!=="object"||Array.isArray(args)||schema.required.some(k=>!Object.hasOwn(args,k)))return error(-32602,"Parâmetros incompletos");
 for(const [k,v] of Object.entries(args)){
  if(!Object.hasOwn(schema.properties,k))return error(-32602,"Parâmetro inválido");
  const f=schema.properties[k];
  if((f.type==="integer"?!Number.isInteger(v):typeof v!==f.type)||v<f.minimum||v>f.maximum||v.length>f.maxLength||f.enum&&!f.enum.includes(v))return error(-32602,"Valor inválido para "+k);
 }
 const params=new URLSearchParams(args);
 if(index===0){params.set("com_conteudo","1");params.set("limite",String(args.limite??5))}
 if(index===1)params.set("compacta","1");
 try{
  const resp=await api.fetch(new Request("https://enem.local/v2/"+routes[index]+"?"+params),env);
  const result=await resp.json();
  if(index===0&&result.questoes)result.questoes=result.questoes.map(({ano,area,id,numero,inicio,habilidade,gabarito,tri,discriminacao,url})=>({ano,area,id,numero,inicio,habilidade,gabarito,tri,discriminacao,url}));
  return reply({content:[{type:"text",text:JSON.stringify(result)}],isError:!resp.ok})
 }catch{return reply({isError:true,content:[{type:"text",text:"Não foi possível consultar o acervo agora."}]})}
}
async function mcp(request,env){
 if(request.method!=="POST")return new Response(null,{status:405,headers:{Allow:"POST"}});
 const origin=request.headers.get("origin");
 if(origin&&origin!==new URL(request.url).origin)return new Response(null,{status:403});
 const body=await request.text();
 if(body.length>16384)return new Response(null,{status:413});
 try{const out=await rpc(JSON.parse(body),env);return out?Response.json(out):new Response(null,{status:202})}
 catch{return Response.json({jsonrpc:"2.0",id:null,error:{code:-32700,message:"JSON inválido"}},{status:400})}
}
