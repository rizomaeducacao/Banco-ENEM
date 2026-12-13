import {HABILIDADES_BASE,OPCOES,validarHabilidades} from "./descritores.js";

export const niveis=[
 [0,"Sem evidência"],[.25,"Favorável leve"],[.5,"Favorável moderada"],[1,"Favorável forte"],
 [-.25,"Contrária leve"],[-.5,"Contrária moderada"],[-1,"Contrária forte"]
];
export function rotuloPeso(n){
 if(!n)return "Sem evidência";
 const nome=niveis.find(([peso])=>n===peso)?.[1]||(n>0?"Favorável":"Contrária");
 return nome+" ("+(n>0?"+":"−")+Math.abs(n).toLocaleString("pt-BR",{maximumFractionDigits:8})+")"
}
export function leituraAlternativa(f,letra,descritores){
 const a=f.alternativas[letra];
 return [...descritores.map((d,i)=>[d.codigo,a.sinais[i]]),...(f.habilidades||[]).map((h,i)=>[h.texto,a.sinais_habilidades[i]])]
 .filter(([,v])=>v!==0).map(([nome,v])=>nome+" · "+rotuloPeso(v))
}
// Sugestões explícitas de leitura. O professor precisa confirmar cada uma.
export function sugerirHabilidades(c){
 const texto=[c?.comando,c?.texto_base,c?.tema].filter(Boolean).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const palavras={MAPA:/\b(mapas?|cartogramas?|projecoes cartograficas|projecao cartografica)\b/,
  GRAFICO:/\b(graficos?|climogramas?|histogramas?)\b/,TABELA:/\btabelas?\b/,
  LEITURA:/\b(textos?|trecho|fragmento|excerto|poema|cronica)\b/,
  VOCAB:/\b(vocabulo|sinonimo|sentido da palavra|significado do termo|lexico)\b/,
  IMAGEM:/\b(imagem|imagens|charge|tirinha|fotografias?|ilustracao)\b/,
  ESCALA:/\bescala (numerica|grafica|cartografica|1\s*:)/,FONTES:/\b(textos? [i1] e [i2]|duas fontes|ambos os textos)\b/,
  PROPORCAO:/\b(porcentagem|percentual|proporcional|proporcao)\b/};
 return HABILIDADES_BASE.filter(h=>palavras[h.codigo]?.test(texto)).map(h=>h.codigo)
}
export function orientar(g){
 if(g.n===0)return "As questões exigem essa aprendizagem, mas as escolhas ainda não têm evidência direta. Reveja as alternativas ou peça que o estudante explique o raciocínio.";
 if(g.itens<3)return "Proponha mais "+(3-g.itens)+(g.itens===2?" questão diferente":" questões diferentes")+" com evidência direta para calcular o índice.";
 if(g.sensibilidade?.mudaLeitura)return "Ao retirar uma questão, a leitura muda de faixa. Verifique o raciocínio com outra tarefa antes de decidir.";
 if(g.negativos&&g.positivos&&g.indice>4&&g.indice<7)return "Há sinais nos dois sentidos. Compare o que muda entre as tarefas e peça uma explicação para as escolhas.";
 if(g.indice<=4)return "Retome o raciocínio que gerou as escolhas contrárias. Em seguida, proponha uma tarefa semelhante em outro contexto.";
 if(g.indice>=7)return "Proponha uma situação nova para verificar se o raciocínio se mantém.";
 return "Colete evidências em mais de um contexto antes de decidir o próximo passo."
}

// O código de uma habilidade nunca troca de posição dentro da ficha.
// O lote preserva papel, hipótese e todos os pesos já revisados.
export function incluirHabilidades(f,novas){
 const lista=new Map((f.habilidades||[]).map(x=>[x.codigo,x]));
 for(const extra of novas){
  if(lista.has(extra.codigo)&&lista.get(extra.codigo).texto!==extra.texto)throw Error("Confira o significado de "+extra.codigo+".");
  if(!lista.has(extra.codigo))lista.set(extra.codigo,extra)
 }
 const habilidades=validarHabilidades([...lista.values()]);
 const alternativas=Object.fromEntries(OPCOES.map(l=>{
  const a=f.alternativas[l],sinais=Array.from(a.sinais_habilidades||[]);
  while(sinais.length<habilidades.length)sinais.push(0);
  return [l,{...a,sinais_habilidades:sinais}]
 }));
 return {...f,versao:2,origem:"local",habilidades,alternativas}
}
