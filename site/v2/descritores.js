import {DADOS_BNCC} from "./bncc-dados.js";
// Um peso por alternativa e dimensão pedagógica. Zero é sempre abstenção.
export const OPCOES=[..."ABCDE"];
export const chaveItem=q=>[q.ano,q.area,q.id].join("/");
export const idItemValido=k=>typeof k==="string"&&/^20[0-9]{2}\/(CH|LC|CN|MT)\/[\da-zA-Z-]{1,80}$/.test(k);
export const PREFIXO_FICHA="enem-ficha-1:";
export const BASE_FICHAS="https://raw.githubusercontent.com/rizomaeducacao/Banco-ENEM/refs/heads/codex/microdados-v2/site/v2";
const campoFicha=(x,n)=>{
 if(x==null||x==="")return null;
 if(typeof x!=="string"||x.length>n||/[\u0000-\u001f\u007f]/.test(x))throw Error("Use uma linha por campo e respeite os limites de tamanho.");
 return x.trim()||null
};
export function validarDescritor(d){
 const codigo=campoFicha(d?.codigo,36)?.toUpperCase(),texto=campoFicha(d?.texto,220);
 if(!codigo||!/^[A-Z][A-Z0-9._-]{0,35}$/.test(codigo)||!texto)throw Error("Preencha o texto e o código de cada descritor. O código começa por uma letra e admite números, ponto, traço e sublinhado.");
 return {codigo,texto}
}
export const listaDescritores=f=>f.principal?[f.principal,...f.secundarios]:[];
// A matriz do INEP permanece separada das habilidades escolhidas na ficha.
export const HABILIDADES_BASE=[
 ["MAPA","Interpretação de mapas"],["GRAFICO","Interpretação de gráficos"],
 ["LEITURA","Compreensão de textos"],["VOCAB","Vocabulário em contexto"],
 ["TABELA","Leitura de tabelas"],["IMAGEM","Análise de imagens"],
 ["COMANDO","Compreensão do comando"],["FONTES","Comparação de fontes"],
 ["INFERENCIA","Inferência"],["CAUSA","Relações de causa e efeito"],
 ["ESCALA","Escala e distância"],["TEMPO","Ordenação temporal"],
 ["PROPORCAO","Proporcionalidade"],["CALCULO","Cálculo numérico"]
].map(([codigo,texto])=>({codigo,texto}));
export const MAX_HABILIDADES=12;
export const chavePropria=k=>typeof k==="string"&&/^local\/prova\/[a-f0-9-]{36}-q[1-9]\d{0,2}$/.test(k);
export function validarHabilidades(lista){
 if(!Array.isArray(lista)||lista.length>MAX_HABILIDADES)throw Error("Selecione até "+MAX_HABILIDADES+" habilidades por questão.");
 const codigos=new Set();
 return lista.map(d=>{
  const {codigo,texto}=validarDescritor(d),base=HABILIDADES_BASE.find(x=>x.codigo===codigo);
  if(base&&base.texto!==texto)throw Error("O código "+codigo+" já identifica “"+base.texto+"”.");
  if(codigos.has(codigo))throw Error("Habilidade repetida na questão. Confira "+codigo+".");
  if(!["central","apoio"].includes(d.exigencia))throw Error("Informe se a habilidade é central ou de apoio.");
  codigos.add(codigo);return {codigo,texto,exigencia:d.exigencia}
 })
}
export function validarBNCC(codigos){
 if(!Array.isArray(codigos))throw Error("Informe uma lista de códigos da BNCC.");
 const lista=Array.from(codigos,c=>{
  const codigo=typeof c==="string"?c.trim().toUpperCase():"";
  if(!DADOS_BNCC.has(codigo))throw Error("Código da BNCC não encontrado. Confira "+(codigo.slice(0,32)||"a lista")+".");
  return codigo
 });
 return [...new Set(lista)]
}
// O vínculo curricular não altera os sinais da ficha nem a matriz do ENEM.
export function vincularBNCC(f,codigos){
 const alternativas=Object.fromEntries(OPCOES.map(l=>{
  const a=f.alternativas[l];
  return [l,{...a,sinais_habilidades:a.sinais_habilidades||[]}]
 }));
 return {...f,versao:2,origem:"local",habilidades:f.habilidades||[],bncc:validarBNCC(codigos),alternativas}
}
export function conferirTermos(vocab,ficha){
 for(const [tipo,lista] of [["D",listaDescritores(ficha)],["H",ficha.habilidades||[]]]){
  for(const d of lista){
   const key=tipo+"/"+d.codigo;
   if(vocab.has(key)&&vocab.get(key)!==d.texto)throw Error("O código "+d.codigo+" já tem outro texto. Reutilize o texto ou crie outro código.");
   vocab.set(key,d.texto)
  }
 }
}
function sinaisValidos(v,n,versao,letra){
 if(!Array.isArray(v)||v.length!==n||!Array.from(v).every(x=>Number.isFinite(x)&&Math.abs(x)<=1&&(versao===2||Number.isInteger(x))))
  throw Error("Confira as evidências da alternativa "+letra+". Informe um peso entre −1 e +1 por campo.");
 return [...v]
}
// O catálogo público aceita apenas chaves do ENEM. Questões próprias ficam no histórico.
export const validarProposta=p=>validarCamposFicha(p,false);
export const validarFichaDaProva=p=>validarCamposFicha(p,true);
function validarCamposFicha(p,aceitarPropria){
 if(![1,2].includes(p?.versao)||!(idItemValido(p?.chave)||aceitarPropria&&chavePropria(p?.chave))||!Array.isArray(p.secundarios)||p.secundarios.length>5||
    !(p.gabarito===null||OPCOES.includes(p.gabarito)))throw Error("Ficha inválida ou versão incompatível.");
 const principal=p.principal==null?null:validarDescritor(p.principal),secundarios=p.secundarios.map(validarDescritor);
 if(!principal&&secundarios.length)throw Error("Comece pelo descritor principal.");
 const codigos=listaDescritores({principal,secundarios}).map(d=>d.codigo);
 if(new Set(codigos).size!==codigos.length)throw Error("Use códigos diferentes para os descritores da questão.");
 const v2=p.versao===2,bncc=validarBNCC(p.bncc===undefined?[]:p.bncc);
 if(!v2&&bncc.length)throw Error("Use uma ficha de versão 2 para vincular a BNCC.");
 if(!v2&&(p.habilidades?.length||OPCOES.some(l=>p.alternativas?.[l]?.sinais_habilidades?.length)))throw Error("Use a versão 2 para salvar habilidades.");
 const habilidades=v2?validarHabilidades(p.habilidades):[];
 const alternativas=Object.fromEntries(OPCOES.map(l=>{
  const alt=p.alternativas?.[l],sinais=sinaisValidos(alt?.sinais,codigos.length,p.versao,l);
  const a={hipotese:campoFicha(alt.hipotese,320),sinais};
  if(v2)a.sinais_habilidades=sinaisValidos(alt.sinais_habilidades,habilidades.length,2,l);
  return [l,a]
 }));
 return {versao:p.versao,chave:p.chave,gabarito:p.gabarito,principal,secundarios,...(v2?{habilidades}:{}),...(bncc.length?{bncc}:{}),tarefa:campoFicha(p.tarefa,300),verificar:campoFicha(p.verificar,240),alternativas}
}
export function validarCatalogo(fichas){
 if(!fichas||typeof fichas!=="object"||Array.isArray(fichas))throw Error("Catálogo inválido.");
 const termos=new Map(),out={};
 for(const [k,value] of Object.entries(fichas)){
  const f=validarProposta(value);
  if(k!==f.chave)throw Error("Chave divergente em "+k);
  conferirTermos(termos,f);
  out[k]=f
 }
 return out
}
let catalogo={};
export async function carregarFichas(){
 const urls=globalThis.ENEM_V2_CONFIG?.data?["./fichas.json"]:[BASE_FICHAS+"/fichas.json","./fichas.json"];
 for(const url of urls)try{
  const r=await fetch(url,{signal:AbortSignal.timeout(4500),referrerPolicy:"no-referrer"});
  if(!r.ok)continue;
  catalogo=validarCatalogo(await r.json());return true
 }catch{}
 return false
}
export function descrever(q,texto=q.pedagogy?.habilidade_texto||q.habilidade_texto,conteudo=catalogo,local=null){
 const chave=chaveItem(q),gabarito=OPCOES.includes(q.gabarito)?q.gabarito:null;
 const h=Number(q.habilidade),habilidade=Number.isInteger(h)&&h>=1&&h<=30?
  {codigo:q.area+".H"+String(h).padStart(2,"0"),texto:texto||null}:null;
 const ativo=Boolean(gabarito&&!q.anulado_ou_abandonado);
 const vazia={versao:1,chave,gabarito,habilidades:[],principal:null,secundarios:[],tarefa:null,verificar:null,
  alternativas:Object.fromEntries(OPCOES.map(l=>[l,{hipotese:null,sinais:[]}]))};
 for(const [origem,p] of [["local",local],["revisada",conteudo?.[chave]]]){
  if(p?.chave===chave&&p.gabarito===gabarito)try{return {...validarProposta(p),ativo,origem,habilidade}}catch{}
 }
 return {...vazia,ativo,origem:"pendente",habilidade}
}
export function fichaLocal(q,texto){
 let local=null;
 try{local=JSON.parse(globalThis.localStorage?.getItem(PREFIXO_FICHA+chaveItem(q))||"null")}catch{}
 return descrever(q,texto,catalogo,local)
}
export function minhasFichas(){
 const fichas={};
 for(let i=0;i<localStorage.length;i++){
  const k=localStorage.key(i);
  if(k?.startsWith(PREFIXO_FICHA)){const f=validarProposta(JSON.parse(localStorage.getItem(k)));fichas[f.chave]=f}
 }
 return fichas
}
export function salvarFichas(fichas){
 const limpas=validarCatalogo(fichas);
 validarCatalogo({...catalogo,...minhasFichas(),...limpas});
 const anteriores=[];
 try{for(const [k,v] of Object.entries(limpas)){
  const id=PREFIXO_FICHA+k;anteriores.push([id,localStorage.getItem(id)]);localStorage.setItem(id,JSON.stringify(v))
 }}catch(e){for(const [k,v] of anteriores)if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);throw e}
}
export function vocabulario(habilidades=false){
 const itens=Object.values({...catalogo,...minhasFichas()}).flatMap(habilidades?f=>f.habilidades||[]:listaDescritores);
 return new Map(itens.map(d=>[d.codigo,d.texto]))
}
export function linkProposta(p){
 const ficha=validarProposta(p),titulo="[Ficha] "+ficha.chave;
 const base="https://github.com/rizomaeducacao/Banco-ENEM/issues/new?title="+encodeURIComponent(titulo);
 const corpo="Proposta de revisão pedagógica. Conferir enunciado e gabarito antes de integrar.\n\n~~~json\n"+JSON.stringify(ficha)+"\n~~~";
 const url=base+"&body="+encodeURIComponent(corpo);
 return {url:url.length<6500?url:base,copiar:url.length>=6500,corpo}
}
export function questaoParaProva(q,ficha=fichaLocal(q)){
 const t=q.tri||{},a=t.a_discriminacao,b=t.b_dificuldade,c=t.c_chute;
 return {chave:ficha.chave,numero:q.printed??null,co_item:q.co_item??null,ficha,
  tri:[a,b,c].every(Number.isFinite)&&a>0&&c>=0&&c<1&&ficha.ativo&&q.origem!=="espelho_publico_nao_verificado"?[a,b,c]:null}
}
