// Um sinal por par alternativa × descritor. Zero é sempre abstenção.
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
// Lista explícita de campos públicos. Nenhuma identificação da turma entra na proposta.
export function validarProposta(p){
 if(p?.versao!==1||!idItemValido(p?.chave)||!Array.isArray(p.secundarios)||p.secundarios.length>5||
    !(p.gabarito===null||OPCOES.includes(p.gabarito)))throw Error("Ficha inválida ou versão incompatível.");
 const principal=p.principal==null?null:validarDescritor(p.principal),secundarios=p.secundarios.map(validarDescritor);
 if(!principal&&secundarios.length)throw Error("Comece pelo descritor principal.");
 const codigos=listaDescritores({principal,secundarios}).map(d=>d.codigo);
 if(new Set(codigos).size!==codigos.length)throw Error("Use códigos diferentes para os descritores da questão.");
 const alternativas=Object.fromEntries(OPCOES.map(l=>{
  const alt=p.alternativas?.[l],s=alt?.sinais;
  if(!Array.isArray(s)||s.length!==codigos.length||!s.every(v=>[-1,0,1].includes(v)))throw Error("Confira os sinais da alternativa "+l+".");
  return [l,{hipotese:campoFicha(alt.hipotese,320),sinais:[...s]}]
 }));
 return {versao:1,chave:p.chave,gabarito:p.gabarito,principal,secundarios,tarefa:campoFicha(p.tarefa,300),verificar:campoFicha(p.verificar,240),alternativas}
}
export function validarCatalogo(fichas){
 if(!fichas||typeof fichas!=="object"||Array.isArray(fichas))throw Error("Catálogo inválido.");
 const termos=new Map(),out={};
 for(const [k,value] of Object.entries(fichas)){
  const f=validarProposta(value);
  if(k!==f.chave)throw Error("Chave divergente em "+k);
  for(const d of listaDescritores(f)){
   if(termos.has(d.codigo)&&termos.get(d.codigo)!==d.texto)throw Error("O código "+d.codigo+" já tem outro texto. Reutilize o texto ou crie outro código.");
   termos.set(d.codigo,d.texto)
  }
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
 const vazia={versao:1,chave,gabarito,principal:null,secundarios:[],tarefa:null,verificar:null,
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
export function vocabulario(){
 const itens=Object.values({...catalogo,...minhasFichas()}).flatMap(listaDescritores);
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
