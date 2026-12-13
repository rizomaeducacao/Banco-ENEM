import {OPCOES} from "./descritores.js";
export const itemProprio=q=>typeof q?.chave==="string"&&/^local\/prova\/[a-f0-9-]{36}-q[1-9]\d{0,2}$/.test(q.chave);
export function criarItemProprio(chave,gabarito,numero,tema=""){
 return {chave,co_item:null,numero,tema:tema.slice(0,180),tri:null,ficha:{versao:1,chave,gabarito,ativo:gabarito!==null,origem:"pendente",habilidade:null,principal:null,secundarios:[],tarefa:null,verificar:null,alternativas:Object.fromEntries(OPCOES.map(l=>[l,{hipotese:null,sinais:[]}]))}}
}
