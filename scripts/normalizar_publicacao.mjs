import {readFileSync,writeFileSync} from 'node:fs';
import {normalizeEnemDev,normalizeMaritaca,contentReady,emptyContent} from '../site/v2/content.js';
const [file,ano,root]=process.argv.slice(2),data=JSON.parse(readFileSync(file)),output={},previews={};
for(const [key,x] of Object.entries(data)){
 const {gabarito,posicoes,numero}=x,q={ano:Number(ano),gabarito};
 try{
 let conteudo;
 if(x.modo==='facsimile'){
   conteudo={...emptyContent(),modo:'facsimile',facsimile:{src:'https://raw.githubusercontent.com/rizomaeducacao/ENEM/refs/heads/content/microdados-v2/dados/v2-conteudo/publicados/'+x.imagem,alt:'Questão '+numero+' do ENEM '+ano},texto_base:x.texto,alternativas:x.alternativas,source:{url:x.fonte,nome:'Inep',ano:q.ano,numero},referencia:'INEP — ENEM '+ano+', questão '+numero+'.',status:x.status};
 }else{
  conteudo=(x.ref.provider==='enem.dev'?normalizeEnemDev:normalizeMaritaca)(x.doc,x.ref,q);
  if(!contentReady(conteudo))continue;
 }
 const {texto_base,comando,modo}=conteudo;
 const inicio=[texto_base,comando].filter(Boolean).join(' ').replace(/\s+/g,' ').trim().slice(0,185);
 output[key]={numero,gabarito,posicoes,conteudo};
 previews[key]={numero,gabarito,inicio,modo};
 }catch(err){console.log(key,err.message)}
}
writeFileSync(root+'/'+ano+'.json',JSON.stringify(output));
writeFileSync(root+'/'+ano+'-lista.json',JSON.stringify(previews));
