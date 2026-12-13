export function tabela(texto){
 if(typeof texto!=="string"||texto.length>15000000)throw Error("Use uma planilha de até 15 MB.");
 const s=texto.replace(/^\uFEFF/,"").replace(/^\s*```(?:csv|tsv|txt|text)?[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i,"$1").trimStart();
 const first=s.split(/\r?\n/)[0],sep=["\t",";",","].find(x=>first.includes(x));
 if(!sep)throw Error("Use uma planilha separada por tabulação, ponto e vírgula ou vírgula.");
 let rows=[],row=[],cell="",quoted=false,endQuote=false;
 const endCell=()=>{row.push(cell.trim());cell="";endQuote=false};
 const endRow=()=>{endCell();if(row.some(Boolean))rows.push(row);row=[]};
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quoted){if(c==='"'){if(s[i+1]==='"'){cell+='"';i++}else{quoted=false;endQuote=true}}else cell+=c;continue}
  if(c===sep){endCell();continue}
  if(c==="\n"||c==="\r"){if(c==="\r"&&s[i+1]==="\n")i++;endRow();continue}
  if(endQuote&&c.trim())throw Error("Confira as aspas da planilha.");
  if(c==='"'&&!cell.trim()&&!endQuote){cell="";quoted=true}else if(!endQuote)cell+=c
 }
 if(quoted)throw Error("Há uma célula com aspas abertas.");
 endRow();
 if(rows.length<2)throw Error("Inclua o cabeçalho e pelo menos uma linha.");
 if(rows.some(r=>r.length!==rows[0].length))throw Error("As linhas têm quantidades diferentes de colunas. Confira as células vazias.");
 return rows
}
export const normaliza=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
