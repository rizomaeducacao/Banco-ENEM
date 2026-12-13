/** Executar manualmente após ler a questão, a proposta inteira e a discussão. */
import {readFile,writeFile,rename} from "node:fs/promises";
import {validarCatalogo,validarProposta} from "../site/v2/descritores.js";

const destino=new URL("../site/v2/fichas.json",import.meta.url);
const anterior=validarCatalogo(JSON.parse(await readFile(destino,"utf8")));
const args=process.argv.slice(2),entrada=args.find(a=>!a.startsWith("--"));
const aplicar=args.includes("--aplicar");
if(!entrada)throw Error("Informe o número da issue ou o caminho do JSON.");
async function obter(url){
 const resposta=await fetch(url,{headers:{"Accept":"application/json"},signal:AbortSignal.timeout(15000)});
 if(!resposta.ok)throw Error("Falha HTTP "+resposta.status+" ao ler "+url);
 return resposta.json()
}
const issue=/^\d+$/.test(entrada);
let recebidas;
if(issue){
 const dado=await obter("https://api.github.com/repos/rizomaeducacao/Banco-ENEM/issues/"+entrada);
 const trecho=dado.body?.match(/~~~json\s*([\s\S]+?)\s*~~~/);
 if(dado.pull_request||!trecho)throw Error("Use uma issue com um bloco de proposta do portal.");
 const p=validarProposta(JSON.parse(trecho[1]));
 if(dado.title!=="[Ficha] "+p.chave)throw Error("A chave no título da issue difere da proposta.");
 recebidas={[p.chave]:p}
}else{
 const obj=JSON.parse((await readFile(entrada,"utf8")).replace(/^\uFEFF/,""));
 recebidas=obj.chave?{[obj.chave]:validarProposta(obj)}:validarCatalogo(obj)
}
const atual=validarCatalogo({...anterior,...recebidas}),indices=new Map();
for(const [chave,f] of Object.entries(recebidas)){
 const [ano,area,id]=chave.split("/");
 if(!indices.has(ano))indices.set(ano,await obter("https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/refs/heads/data/microdados-v2/dados/v2/"+ano+"/indice.json"));
 const item=indices.get(ano).areas?.[area]?.find(q=>String(q.id)===id);
 if(!item||f.gabarito!==(item.gabarito||null))throw Error("Revise a chave e o gabarito em "+chave);
 console.log(JSON.stringify({chave,publicada:anterior[chave]||null,recebida:f},null,2))
}
if(aplicar){
 const temp=new URL("./fichas.tmp.json",destino);
 await writeFile(temp,JSON.stringify(atual,null,2)+"\n",{flag:"wx"});
 await rename(temp,destino);
 console.log("Arquivo local atualizado. Revise a diferença antes do commit.")
}else console.log("Simulação finalizada. Para alterar somente o catálogo local, repita com --aplicar.");
