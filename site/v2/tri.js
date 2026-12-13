// Midranks keep ties together. The comparison group never follows page filters.
export function annotateDiscrimination(items){
 const groups=new Map();
 for(const q of items){
  const a=q.tri?.a_discriminacao;
  if(q.anulado_ou_abandonado||!Number.isFinite(a)||a<=0)continue;
  const key=q.ano+'/'+q.area;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(q);
 }
 for(const group of groups.values()){
  const value=q=>q.tri.a_discriminacao;
  group.sort((u,v)=>value(u)-value(v));
  for(let i=0,j;i<group.length;i=j){
   j=i+1;while(j<group.length&&value(group[i])===value(group[j]))j++;
   const rank=(i+j)/(2*group.length),band=Math.min(4,Math.floor(5*rank));
   const label=['Muito baixa','Baixa','Moderada','Alta','Muito alta'][band];
   for(let k=i;k<j;k++)group[k].discriminacao={label,band,rank,total:group.length};
  }
 }
 return items
}
export function showParameters(q,d){
 const el=id=>document.getElementById(id),t=q.tri||{},a=q.discriminacao;
 const num=(v,digits=2)=>Number.isFinite(v)?v.toLocaleString('pt-BR',{maximumFractionDigits:digits}):'—';
 const pct=v=>Number.isFinite(v)?num(100*v,1)+'%':'—';
 const valid=!q.anulado_ou_abandonado;
 el('a-label').textContent=a?.label||'Sem comparação';
 el('a-meter').style.setProperty('--fill',a?100*a.rank+'%':'0%');
 el('c-meter').style.setProperty('--fill',valid&&Number.isFinite(t.c_chute)?Math.min(100,Math.max(0,t.c_chute*100))+'%':'0%');
 el('b-label').textContent='b = '+num(valid?t.b_dificuldade:null,3);
 const help={
  cci:['Curva característica do item (CCI)','Probabilidade de acerto por proficiência',
   'A curva característica do item mostra a probabilidade de um candidato acertar a questão em cada nível de proficiência. No ENEM, ela é estimada pela Teoria de Resposta ao Item (TRI), a partir da discriminação (a), da dificuldade (b) e do limite de acerto casual (c).',
   'Escolha uma proficiência no eixo horizontal e observe a altura da área preenchida. Por exemplo, se a curva estiver em 80% aos 700 pontos, o modelo estima 80% de chance de acerto nessa proficiência. As curvas de A a E mostram as marcações realmente observadas nos microdados. É possível sobrepor a CCI a essas curvas para comparar as frequências observadas com a estimativa do modelo.'],
  a:['Discriminação',num(valid?t.a_discriminacao:null,3)+(a?' · '+a.label:''),
   'Indica quanto a chance de acertar muda perto da dificuldade da questão. Um valor maior produz uma curva mais inclinada, mantendo os outros parâmetros iguais.',
   a?'Comparamos '+a.total+' itens com parâmetro válido de '+q.area+' em '+q.ano+'. Dividimos os valores de a em cinco faixas de frequência, de muito baixa a muito alta. É uma comparação do banco. Uma discriminação baixa, sozinha, não invalida o item.':'Sem dados para comparar esta questão com as demais.'],
  b:['Dificuldade',d?num(d.score,1)+'/10 · '+num(d.b,1)+' pontos':'Sem escala disponível',
   'Quanto maior o valor de b, maior a proficiência necessária para chegar à parte central da curva. Na escala do ENEM, usamos 500 + 100 × b.'+(valid&&Number.isFinite(t.c_chute)&&d?' Neste item, em '+num(d.b,1)+' pontos, o modelo estima '+pct((1+t.c_chute)/2)+' de chance de acerto.':''),
   d?'Na régua de 0 a 10, o zero corresponde a '+num(d.min,1)+' pontos, e o dez a '+num(d.max,1)+'. Esses extremos vêm das notas dos participantes da área em 2023. Valores externos ficam nos limites. Os rótulos de “muito fácil” a “muito difícil” usam cinco grupos de itens ordenados por dificuldade na área.':'Não há parâmetro válido ou referência de escala para este item.'],
  c:['Acerto casual',valid&&Number.isFinite(t.c_chute)?pct(t.c_chute)+' · c = '+num(t.c_chute,4):'Sem estimativa',
   'É o limite inferior da curva de acerto estimada pela TRI. Ele indica a chance de acerto que o modelo prevê quando a proficiência é muito baixa.',
   'O parâmetro não identifica quem chutou. Também não é a porcentagem de candidatos que marcaram a alternativa correta. Para ver as marcações observadas, abra Estatísticas.']
 };
 for(const button of document.querySelectorAll('[data-tri]')){
  button.onclick=()=>{
   const [title,value,meaning,reading]=help[button.dataset.tri];
   for(const [id,text] of Object.entries({title,value,meaning,reading}))el('tri-'+id).textContent=text;
   el('tri-dialog').showModal()
  }
 }
}
