import {resultadosBNCC} from "./bncc.js";
import {incluirHabilidades} from "./habilidades.js";
import {tabela,normaliza} from "./planilhas.js";
import {itemProprio,criarItemProprio} from "./prova-propria.js";
import {skillText} from "./pedagogy.js";
import {validarBNCC,vincularBNCC,OPCOES,questaoParaProva,validarProposta,HABILIDADES_BASE,validarHabilidades} from "./descritores.js";
import {cabecalho,desempenho,perfilAprendizagem,estimativas} from "./apuracao.js";
import {loadYear,getPedagogy,FULL,PARTIAL,qualityStatus} from "./data.js";

// Aceita CSV de planilha, inclusive campos entre aspas e quebras dentro de células.
const letra=s=>{const v=String(s??"").trim().toUpperCase();if(OPCOES.includes(v))return v;if(["-","X","ANULADA","ANULADO"].includes(v))return null;throw Error("Informe o gabarito de A a E. Use X para questão anulada.")};
export function lerGabarito(s){
 s=s.trimStart();
 if(!s)throw Error("Cole o gabarito ou abra um arquivo.");
 // Sequência de letras, com espaços ou vírgulas entre as questões.
 const sequence=s.toUpperCase().replace(/[\s,;]+/g,"");
 if(/^[A-EX-]+$/.test(sequence))return [...sequence].map((g,i)=>({ordem:i+1,gabarito:letra(g)}));
 // Pares numerados, por exemplo 1-B 2-C, um por linha ou na mesma linha.
 const re=/(?:^|[\s;,])(?:Q(?:UESTÃO)?\s*)?(\d{1,3})\s*[:.)-]?\s*([A-EX-])(?=$|[\s;,])/giu;
 const pairs=[...s.matchAll(re)];
 if(pairs.length&&s.replace(re,"").replace(/[\s;,]+/g,"")===""){
  return ordenar(pairs.map(m=>({ordem:Number(m[1]),gabarito:letra(m[2])})))
 }
 const [head,...rows]=tabela(s),keys=head.map(normaliza);
 const col=(...names)=>keys.findIndex(x=>names.includes(x));
 const ord=col("ordem","questao","numero","q"),gab=col("gabarito","correta","respostacorreta"),ano=col("ano"),area=col("area"),id=col("id","coitem","item"),tema=col("tema","titulo","assunto"),anulada=col("anulada");
 const habilidades=col("habilidades","habilidadesnecessarias"),fichaJson=col("fichajson"),bn=col("bncc","habilidadesbncc","codigosbncc");
 if(gab<0)throw Error("A planilha de prova precisa de uma coluna gabarito. Use ordem,gabarito ou o modelo.");
 return ordenar(rows.map((r,i)=>{
  const ref=[ano,area,id].map(j=>r[j]||"");
  if(ref.some(Boolean)&&(!ref.every(Boolean)||!/^20\d{2}$/.test(ref[0])||!/^(CH|LC|CN|MT)$/i.test(ref[1])||!/^[\da-z-]{1,80}$/i.test(ref[2])))throw Error("Referência ENEM incompleta na linha "+(i+2)+". Informe ano, area e id do item.");
  const g=r[anulada]==="1"?null:letra(r[gab]);
  let ficha=null;
  if(r[fichaJson]){
   try{ficha=validarProposta(JSON.parse(r[fichaJson]))}catch(e){throw Error("Confira a ficha da linha "+(i+2)+". "+e.message)}
   if(!ref[0]||ficha.chave!==[ref[0],ref[1].toUpperCase(),ref[2]].join("/"))throw Error("Ficha de outra questão na linha "+(i+2)+".")
  }
  const extras=r[habilidades]?validarHabilidades(r[habilidades].split(/[|,]/).map(valor=>{
   const [codigo,papel="central",...resto]=valor.split(":").map(v=>v.trim());
   const h=HABILIDADES_BASE.find(x=>x.codigo===codigo.toUpperCase());
   if(!h||resto.length)throw Error("Confira a habilidade "+codigo+" na linha "+(i+2)+". Use códigos da lista ou crie uma habilidade na ficha.");
   return {...h,exigencia:papel.toLowerCase()}
  })):[];
  let bncc=[];
  if(r[bn])try{bncc=validarBNCC(r[bn].split(/[|,;\s]+/))}catch(e){throw Error("Linha "+(i+2)+". "+e.message)}
  return {ficha,extras,bncc,ordem:ord<0?i+1:Number(r[ord]),gabarito:g,ano:ref[0]?Number(ref[0]):null,area:ref[1].toUpperCase(),id:ref[2],tema:r[tema]||""}
 }))
}
function ordenar(rows){
 const sorted=[...rows].sort((a,b)=>a.ordem-b.ordem);
 if(!sorted.length||sorted.length>500||sorted.some((v,i)=>v.ordem!==i+1))throw Error("Numere as questões de 1 até o total, sem lacunas ou repetições, na ordem da prova.");
 return sorted
}
function incorporarFicha(item,r){
 let f=item.ficha;
 if(r.ficha){
  if(f.chave!==r.ficha.chave||f.gabarito!==r.ficha.gabarito)throw Error("A ficha não corresponde ao item ou gabarito de Q"+r.ordem+".");
  f={...f,...r.ficha,origem:"local"}
 }
 if(r.bncc?.length)f=vincularBNCC(f,[...(f.bncc||[]),...r.bncc]);
 if(!r.extras?.length)return {...item,ficha:f};
 return {...item,ficha:incluirHabilidades(f,r.extras)}
}
export async function montarItens(rows,cat,carregarAno=loadYear){
 rows=ordenar(rows);
 const uuid=crypto.randomUUID(),years=[...new Set(rows.filter(r=>r.ano).map(r=>r.ano))];
 const [catalogos,ped]=years.length?await Promise.all([Promise.all(years.map(carregarAno)),getPedagogy()]):[[],null];
 await cat;
 return rows.map((r,i)=>{
  if(!r.ano)return incorporarFicha(criarItemProprio("local/prova/"+uuid+"-q"+(i+1),r.gabarito,i+1,r.tema||""),r);
  const q=catalogos.find(y=>y.year===r.ano)?.list.find(q=>q.area===r.area&&(String(q.id)===r.id));
  if(!q)throw Error("Q"+(i+1)+": item "+r.ano+"/"+r.area+"/"+r.id+" não encontrado no banco. Confira o código.");
  const official=q.anulado_ou_abandonado?null:q.gabarito;
  if(official!==r.gabarito)throw Error("Q"+(i+1)+": o gabarito informado diverge do banco. Confira a identidade e a ordem.");
  const h=skillText(q,ped?.matrix);
  const item=questaoParaProva({...q,pedagogy:{habilidade_texto:typeof h==="string"?h:null}});
  if(![FULL,PARTIAL].includes(qualityStatus(q)))item.tri=null;
  return incorporarFicha(item,r)
 })
}
export async function textoPDF(file){
 const pdfjs=await import("./vendor/pdf.min.mjs");
 pdfjs.GlobalWorkerOptions.workerSrc=new URL("./vendor/pdf.worker.min.mjs",import.meta.url).href;
 const doc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),cMapUrl:new URL("./vendor/cmaps/",import.meta.url).href,cMapPacked:true,standardFontDataUrl:new URL("./vendor/standard_fonts/",import.meta.url).href,wasmUrl:new URL("./vendor/wasm/",import.meta.url).href}).promise;
 try{
  if(doc.numPages>200)throw Error("Use um PDF de até 200 páginas.");
  const pages=[];
  for(let i=1;i<=doc.numPages;i++){
   const page=await doc.getPage(i),c=await page.getTextContent();
   pages.push(c.items.map(x=>x.str+(x.hasEOL?"\n":" ")).join(""))
  }
  return pages.join("\n").trim()
 }finally{await doc.destroy()}
}
export function gabaritoPDF(s){
 const matches=[...s.matchAll(/(?:^|\n)[ \t]*gabarito(?:\s+(?:oficial|da prova|de respostas))?[ \t]*[:–-]?[ \t]*(?:\r?\n|(?=\d|[A-E]\b))/gi)];
 if(!matches.length)return "";
 const tail=s.slice(matches.at(-1).index+matches.at(-1)[0].length).trim();
 // Só pré-preenche candidatos se a seção inteira após o título for um gabarito válido.
 try{return lerGabarito(tail).map(x=>x.gabarito||"X").join(" ")}catch{return ""}
}
export function promptProva(){
 return `Organize a prova anexada para importação no Banco ENEM. Use apenas o gabarito confirmado por mim ou explicitamente presente no documento; se estiver ausente, peça o gabarito. Não resolva a prova por conta própria nem invente códigos de itens. Preserve exatamente a ordem em que as questões foram aplicadas, numerando de 1 até o total. Retorne somente um CSV com separador ponto e vírgula e cabeçalho ordem;gabarito;ano;area;id;tema. Use A–E ou X para anulada. Para questões do ENEM, preencha ano, área (CH, LC, CN ou MT) e código do item (ID do banco, não o número impresso) apenas se os três estiverem confirmados. Se não estiverem, deixe os três campos vazios. Em tema, escreva um rótulo curto do assunto, sem dados pessoais. Exemplo de estrutura: 1;B;;;;Urbanização. Revise a quantidade, a ordem e o gabarito antes de entregar. Não inclua texto extra.`
}
export function promptRespostas(n){
 const h=cabecalho(n).join(";"),ex=["E01",...Array.from({length:n},(_,i)=>i%5===2?"":OPCOES[i%5])].join(";");
 return `Converta minha planilha de respostas de uma avaliação com ${n} questões para CSV separado por ponto e vírgula. Use exatamente este cabeçalho:\n${h}\nCada linha representa um estudante. Use códigos anônimos e consistentes, como E01 e E02, em vez de nomes, matrículas ou outros dados pessoais. As colunas Q correspondem à ordem da prova aplicada. Mantenha somente as alternativas escolhidas (A, B, C, D ou E); célula vazia para questão em branco e * para múltiplas marcações. Preserve as células vazias, inclusive no fim de cada linha. Não transforme certo/errado ou notas em alternativas; se as marcações originais não estiverem disponíveis, peça esclarecimento. Não invente respostas nem elimine estudantes. Exemplo fictício:\n${ex}\nSe houver graus de certeza de 0 a 3, inclua todas as colunas C01 a C${String(n).padStart(2,"0")} depois das questões, mantendo células vazias. Caso contrário, omita essas colunas. Confira códigos únicos, ordem e quantidade de colunas. Retorne o CSV em um único bloco copiável, sem outras explicações.`
}
export function dadosAnalise(provas,p,id=""){
 const r=desempenho(p,id),ate=provas.slice(0,provas.indexOf(p)+1),hist=ate.filter(a=>a.turma===p.turma&&(!id||a.alunos.some(x=>x.id===id))).map((a,i)=>{
  const rr=desempenho(a,id);return {avaliacao:i+1,acertos:rr.acertos,validas:rr.total,estudantes:rr.alunos}
 });
 const perfil=perfilAprendizagem(ate,p.turma,id);
 const sintetizar=g=>({codigo:g.codigo,texto:g.texto,favoraveis:g.positivos,contrarias:g.negativos,neutras:g.neutros,itens:g.itens,
  peso_favoravel:g.pesoFavoravel,peso_contrario:g.pesoContrario,indice:g.indice,estado:g.estado,sensibilidade_sem_um_item:g.sensibilidade,
  contexto:{questoes:g.itensContexto,validas:g.validas,acertos:g.acertos},certeza:{informada:g.comCerteza,erros_com_3:g.errosCertos,acertos_com_0_ou_1:g.acertosIncertos}});
 const faixas=[0,0,0,0,0],semValidas={n:0};
 if(!id)for(const aluno of p.alunos){const rr=desempenho(p,aluno.id);if(rr.total)faixas[Math.min(4,Math.floor(5*rr.acertos/rr.total))]++;else semValidas.n++}
 return {versao:1,escopo:id?"estudante sem identificação":"turma",estudantes:r.alunos,resumo:{acertos:r.acertos,validas:r.total,brancos:r.brancos,multiplas:r.multiplas,excluidas:r.excluidas},
  questoes:p.itens.map((q,i)=>({ordem:i+1,referencia_enem:itemProprio(q)?null:q.chave,tema:itemProprio(q)?q.tema||null:null,habilidade:q.ficha.habilidade,bncc:q.ficha.bncc||[],habilidades_necessarias:q.ficha.habilidades||[],codigos_descritores:[q.ficha.principal,...q.ficha.secundarios].filter(Boolean).map(d=>d.codigo),gabarito:q.ficha.gabarito,ativa:q.ficha.ativo,tri:q.tri,acertos:r.itens[i].k,validas:r.itens[i].n,marcacoes:r.itens[i].counts})),
  descritores:perfil.descritores.map(sintetizar),
  resultados_bncc:resultadosBNCC(p,r).map(g=>({...g,itens:g.itens.map(x=>({ordem:x.i+1,acertos:x.acertos,validas:x.validas}))})),
  habilidades:perfil.habilidades.map(g=>({...sintetizar(g),central:g.central,apoio:g.apoio})),
  distribuicao_de_acertos:id?null:{faixas_percentuais:["0–<20","20–<40","40–<60","60–<80","80–100"],estudantes:faixas,sem_respostas_validas:semValidas.n},
  historico:hist,
  perfil:id?estimativas(p,id):null}
}
export function promptAnalise(demo=false){
 return `Atue como assistente pedagógico. Analise o JSON de resultados do Banco ENEM que vou anexar${demo?" (dados fictícios de demonstração)":""}. Crie um dashboard responsivo em HTML ou no formato interativo disponível, com indicadores de acertos, respostas válidas, brancos, múltiplas e itens excluídos; barras A–E por questão, destaque do gabarito, questões com menor taxa de acerto, distribuição dos percentuais de acerto dos estudantes quando disponível e sugestões concretas de retomada. Calcule taxas de acerto como acertos/validas, mostre denominadores e não transforme ausência de respostas em erro. Use o histórico para comparação descritiva, observando diferenças entre provas. Analise descritores e habilidades separadamente. Para a BNCC, mostre os acertos nos itens vinculados, sem inferir domínio integral de uma habilidade a partir de uma questão. Mostre pesos favoráveis e contrários, questões distintas e o índice informado. Índice nulo significa evidência insuficiente. Uma habilidade exigida é contexto. Não atribua automaticamente o erro ou o acerto a ela. Há sobreposição entre habilidades, então não some os grupos. Comente mudanças de faixa ao retirar um item como sinal de fragilidade. Use a certeza declarada apenas para propor perguntas de verificação. Se houver estimativa de proficiência, preserve a faixa de incerteza; não converta acertos em nota oficial do ENEM. Use referências e habilidades existentes e, se necessário, peça a prova original sem identificação pessoal para analisar os distratores; não invente aprendizagens, hipóteses ou explicações de alternativas a partir da letra marcada. Não identifique nem classifique estudantes. Finalize com prioridades de ensino, perguntas de verificação e uma proposta de reavaliação. Preserve todos os totais do arquivo.`
}
