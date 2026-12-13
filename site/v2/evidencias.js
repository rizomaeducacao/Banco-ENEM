import {OPCOES,listaDescritores} from "./descritores.js";

export const identidade=q=>q.co_item?"inep/"+q.co_item:q.chave;
export const valida=(q,r)=>q.ficha.ativo&&OPCOES.includes(r);
export const chaveConceito=d=>JSON.stringify([d.codigo,d.texto]);
export const categoria=v=>v==null?"Pouca evidência":v>=7?"Sinais favoráveis":v<=4?"Vale retomar":"Em construção";
const indice=(p,n)=>10*(p+1)/(p+n+2);
const vazio=()=>({validas:0,acertos:0});
function contar(x,correta){x.validas++;if(correta)x.acertos++}

// Mantém somente a última marcação válida. A ordem de entrada desempata datas.
// As respostas por pessoa são descartadas ao terminar o cálculo.
export function ultimasRespostas(provas,turma,id=""){
 const ultimas=new Map();
 for(const p of provas.filter(p=>p.turma===turma).sort((a,b)=>a.data.localeCompare(b.data))){
  const itens=p.itens.map((q,i)=>({q,i,item:identidade(q),nome:p.nome,data:p.data}));
  for(const aluno of p.alunos){
   if(id&&aluno.id!==id)continue;
   let porItem=ultimas.get(aluno.id);
   if(!porItem){porItem=new Map();ultimas.set(aluno.id,porItem)}
   itens.forEach(fonte=>{
    const r=aluno.respostas[fonte.i];
    if(valida(fonte.q,r))porItem.set(fonte.item,{fonte,r,certeza:aluno.certeza?.[fonte.i]??null})
   })
  }
 }
 return ultimas
}
function grupo(d){
 return {codigo:d.codigo,texto:d.texto,...vazio(),positivos:0,negativos:0,neutros:0,
  pesoFavoravel:0,pesoContrario:0,alunos:0,comCerteza:0,errosCertos:0,acertosIncertos:0,
  registros:new Map(),porItem:new Map(),central:vazio(),apoio:vazio()}
}
function registrar(g,fonte,r,certeza,peso,papel,alunoComSinal){
 const {q,item}=fonte,ok=q.ficha.gabarito===r;
 contar(g,ok);
 if(papel==="central"||papel==="apoio")contar(g[papel],ok);
 if(certeza!=null){
  g.comCerteza++;
  if(!ok&&certeza===3)g.errosCertos++;
  if(ok&&certeza<=1)g.acertosIncertos++
 }
 let registro=g.registros.get(fonte);
 if(!registro){
  registro={...fonte,papel,...vazio(),alternativas:{}};
  g.registros.set(fonte,registro)
 }
 contar(registro,ok);
 const alt=registro.alternativas[r]??={n:0,peso};
 alt.n++;
 if(peso===0){g.neutros++;return}
 if(!alunoComSinal.has(g)){alunoComSinal.add(g);g.alunos++}
 let itemSinal=g.porItem.get(item);
 if(!itemSinal){itemSinal={p:0,n:0};g.porItem.set(item,itemSinal)}
 if(peso>0){g.positivos++;g.pesoFavoravel+=peso;itemSinal.p+=peso}
 else{g.negativos++;g.pesoContrario-=peso;itemSinal.n-=peso}
}
function finalizar({registros,porItem,...g}){
 const fontes=[...registros.values()].sort((a,b)=>b.data.localeCompare(a.data)||a.i-b.i);
 const itensContexto=new Set(fontes.map(f=>f.item)).size;
 const itens=porItem.size,n=g.positivos+g.negativos,p=g.pesoFavoravel,m=g.pesoContrario;
 const valor=itens>=3?indice(p,m):null;
 // Sensibilidade determinística. Cada cenário remove um item inteiro, inclusive na turma.
 let sensibilidade=null;
 if(itens>=4){
  let min=10,max=0;
  for(const item of porItem.values()){
   const simulacao=indice(Math.max(0,p-item.p),Math.max(0,m-item.n));
   min=Math.min(min,simulacao);max=Math.max(max,simulacao)
  }
  sensibilidade={min,max,mudaLeitura:categoria(min)!==categoria(max)}
 }
 return {...g,fontes,itensContexto,itens,n,indice:valor,estado:categoria(valor),sensibilidade}
}
function ordenar(grupos){
 return Array.from(grupos.values(),finalizar).sort((a,b)=>(a.indice??11)-(b.indice??11)||a.acertos/a.validas-b.acertos/b.validas||a.codigo.localeCompare(b.codigo))
}
// Os pesos são definidos exclusivamente na ficha. O acerto em uma tarefa com
// várias habilidades é um dado de contexto e jamais se propaga como sinal.
export function perfilAprendizagem(provas,turma,id=""){
 const descritores=new Map(),habilidades=new Map(),cache=new Map();
 for(const respostas of ultimasRespostas(provas,turma,id).values()){
  const alunoComSinal=new Set();
  for(const {fonte,r,certeza} of respostas.values()){
   const f=fonte.q.ficha;
   let dimensoes=cache.get(f);
   if(!dimensoes){
    const grupoDe=(map,d)=>{
     const chave=chaveConceito(d);
     if(!map.has(chave))map.set(chave,grupo(d));
     return map.get(chave)
    };
    dimensoes=[
     ...listaDescritores(f).map((d,j)=>({g:grupoDe(descritores,d),papel:j?"secundário":"principal",campo:"sinais",j})),
     ...(f.habilidades||[]).map((d,j)=>({g:grupoDe(habilidades,d),papel:d.exigencia,campo:"sinais_habilidades",j}))
    ];
    cache.set(f,dimensoes)
   }
   for(const {g,papel,campo,j} of dimensoes)registrar(g,fonte,r,certeza,f.alternativas[r][campo][j],papel,alunoComSinal)
  }
 }
 return {descritores:ordenar(descritores),habilidades:ordenar(habilidades)}
}
export const evidencias=(provas,turma,id="")=>perfilAprendizagem(provas,turma,id).descritores;

// Só comparamos tarefas do mesmo descritor que tiveram habilidades assinaladas.
// Uma ficha sem habilidades mapeadas não serve de grupo de comparação.
export function compararContextos(d){
 const fontes=d.fontes.filter(x=>x.q.ficha.habilidades?.length);
 const tipos=new Map();
 for(const x of fontes)for(const h of x.q.ficha.habilidades)tipos.set(chaveConceito(h),h);
 const linhas=[];
 for(const [chave,h] of tipos){
  const com=vazio(),outras=vazio(),a=new Set(),b=new Set();
  for(const x of fontes){
   const tem=x.q.ficha.habilidades.some(t=>chaveConceito(t)===chave);
   const destino=tem?com:outras;
   destino.acertos+=x.acertos;destino.validas+=x.validas;(tem?a:b).add(x.item)
  }
  if(a.size&&b.size)linhas.push({codigo:h.codigo,texto:h.texto,com:{...com,itens:a.size},outras:{...outras,itens:b.size}})
 }
 return linhas
}
