import {AREAS,examProfile,key} from "./data.js";

const start=200,end=1000,width=400,height=180;
const colors=["#008670","#ca641c","#2772bd","#c1417a","#8b6514","#087c9b","#9345a8","#367535"];
const format=v=>v.toLocaleString("pt-BR",{maximumFractionDigits:1});
const percent=v=>v==null?"Sem CCI":format(v*100)+"%";
const toX=n=>width*(n-start)/(end-start);
const toY=p=>height*(1-p);
const svg=(tag,attrs)=>{
 const element=document.createElementNS("http://www.w3.org/2000/svg",tag);
 for(const [k,v] of Object.entries(attrs))element.setAttribute(k,v);
 return element;
};
const html=(tag,cls,text)=>{
 const element=document.createElement(tag);
 element.className=cls;
 if(text!=null)element.textContent=text;
 return element;
};
const path=(values,w=width,h=height)=>{
 if(!values.length||values[0]==null)return "";
 return values.map((p,i)=>(i?"L":"M")+(i*w/(values.length-1)).toFixed(2)+" "+(h*(1-p)).toFixed(2)).join("");
};

// Sample the same three-parameter model as the individual question chart.
// The cursor always uses the exact selected point, never an interpolated pixel.
export function examSeries(questions,area="all"){
 const rows=questions.map((q,i)=>({q,order:i+1,id:key(q),color:colors[i%colors.length],points:[]}))
  .filter(row=>area==="all"||row.q.area===area);
 const selected=rows.map(r=>r.q),mean=[];
 for(let n=start;n<=end;n+=5){
  const profile=examProfile(selected,n);
  mean.push(profile.mean);
  profile.values.forEach((value,i)=>rows[i].points.push(value));
 }
 const valid=rows.filter(row=>row.points[0]!=null);
 return {rows,valid,selected,mean};
}

export function bindExamCurves(){
 const $=id=>document.getElementById(id);
 const panel=$("exam-panel"),page=$("exam-drawer"),mapa=$("exam-map"),builder=$("exam-builder"),view=$("exam-curves");
 const chart=$("exam-curve-chart"),slider=$("profile-slider"),number=$("profile-value"),area=$("exam-curve-area");
 const list=$("curve-items"),mode=$("curve-mode"),reset=$("curve-reset"),preview=$("curve-preview-chart");
 let items=[],data=null,focused=null,showItems=true,position=Number(slider.value);
 let guide,marker,request=0;
 const label=row=>"Questão "+String(row.order).padStart(2,"0");
 const source=row=>row.q.area+" / "+row.q.ano+" / "+(row.q.printed!=null?"Q"+row.q.printed:"Item "+(row.q.co_item??row.q.id));

 function previewCurve(){
  if(!items.length||page.hidden||!view.hidden||!$("exam-metrics").open)return;
  const point=examProfile(items,position);
  $("curve-preview-text").textContent=point.count?percent(point.mean)+" de acerto em "+position+" pontos":"Sem parâmetros válidos";
  preview.replaceChildren();
  if(!point.count)return;
  const curve=[];
  for(let n=start;n<=end;n+=20)curve.push(examProfile(items,n).mean);
  preview.append(svg("path",{d:path(curve,108,36)}),svg("circle",{cx:toX(position)*108/width,cy:(1-point.mean)*36,r:3}));
 }

 function selectView(curves,showMap=false){
  const active=curves&&items.length>0;
  const mapActive=showMap&&items.length>0;
  builder.hidden=active||mapActive;view.hidden=!active;mapa.hidden=!mapActive;
  $("show-builder").setAttribute("aria-pressed",String(!active&&!mapActive));
  $("show-map").setAttribute("aria-pressed",String(mapActive));
  $("show-curves").setAttribute("aria-pressed",String(active));

  if(active){if(!data)draw()}else previewCurve();
  panel.scrollTop=0;
 }
 function update(questions){
  items=questions;data=null;
  $("exam-views").hidden=!items.length;
  if(!items.length){focused=null;showItems=true;selectView(false);return}
  const areas=[...new Set(items.map(q=>q.area))],previous=area.value;
  $("curve-area-wrap").hidden=areas.length<2;
  area.replaceChildren(new Option("Prova inteira","all"),...areas.map(a=>new Option(AREAS[a],a)));
  area.value=areas.length>1&&areas.includes(previous)?previous:"all";
  if(page.hidden)return;
  if(!view.hidden)draw();else previewCurve();
 }

 function draw(){
  const model=data=examSeries(items,area.value);
  const count=model.valid.length;
  if(!model.valid.some(r=>r.id===focused))focused=null;
  $("curve-mixed-note").hidden=area.value!=="all"||$("curve-area-wrap").hidden;
  $("curve-total-label").textContent=area.value==="all"?"Prova":"Média da área";
  $("curve-workspace").hidden=!count;
  $("exam-curve-empty").hidden=!!count;
  $("curve-help").hidden=count<2;
  const missing=model.rows.length-count;
  const reference=model.valid.filter(r=>r.q.origem!=="inep_download_integral").length;
  const notes=[];
  if(missing)notes.push(count+" de "+model.rows.length+" questões com parâmetros válidos.");
  if(reference)notes.push(reference+(reference===1?" item usa":" itens usam")+" parâmetros de referência ainda sem validação.");
  if(count===1)notes.push("Com uma questão válida, a curva do conjunto coincide com a do item.");
  $("curve-coverage").textContent=notes.join(" ");
  $("curve-coverage").hidden=!notes.length;
  chart.replaceChildren();
  list.replaceChildren();
  for(let j=0;j<=4;j++){
   const y=height*j/4,x=width*j/4;
   chart.append(svg("line",{x1:0,x2:width,y1:y,y2:y,class:"curve-grid"}),
    svg("line",{x1:x,x2:x,y1:0,y2:height,class:"curve-grid vertical"}));
  }
  const paths=svg("g",{class:"item-paths"}),dots=svg("g",{class:"item-dots"});
  for(const row of model.rows){
   const ready=row.points[0]!=null;
   const button=row.button=html("button","curve-item");
   button.type="button";button.disabled=!ready||count===1;
   button.style.setProperty("--item-ink",row.color);
   const name=html("span","curve-item-name");
   name.append(html("strong","",label(row)),html("small","",source(row)));
   const spark=svg("svg",{viewBox:"0 0 76 30","aria-hidden":"true"});
   if(ready){
    row.line=svg("path",{d:path(row.points),class:"item-cci",stroke:row.color,"data-order":row.order});
    row.dot=svg("circle",{r:3,fill:row.color});
    paths.append(row.line);dots.append(row.dot);
    row.point=svg("circle",{r:2.8});
    spark.append(svg("path",{d:path(row.points,76,30)}),row.point);
    if(count>1)button.onclick=()=>{
     focused=focused===row.id?null:row.id;showItems=true;emphasize();
     // Keep the comparison visible even for a long exam.
     if(chart.getBoundingClientRect().top<$("exam-views").getBoundingClientRect().bottom)
      panel.scrollTop=0;
    };
   }
   row.value=html("strong","curve-item-prob");
   button.append(name,spark,row.value);
   list.append(button);
  }
  if(count){
   const d=path(model.mean);
   guide=svg("line",{y1:0,y2:height,class:"curve-guide"});
   marker=svg("circle",{class:"curve-marker",r:4.5});
   chart.append(paths,svg("path",{d,class:"curve-halo"}),svg("path",{d,class:"exam-mean"}),guide,dots,marker);
  }
  emphasize();readProfile();
 }

 function emphasize(){
  const count=data.valid.length,item=data.valid.find(r=>r.id===focused);
  mode.hidden=count<2;
  mode.textContent=showItems?"Ocultar questões":"Mostrar questões";
  mode.setAttribute("aria-pressed",String(showItems));
  reset.hidden=!item;
  const tag=$("curve-focus-label");
  tag.hidden=!item;
  if(item){tag.style.setProperty("--item-ink",item.color);tag.textContent=label(item)}
  for(const row of data.valid){
   const active=row===item,visible=showItems&&(!item||active);
   row.line.style.display=visible?"":"none";
   row.line.style.opacity=active?1:Math.max(.14,Math.min(.86,3.5/Math.sqrt(count)));
   row.line.classList.toggle("emphasized",active);
   row.dot.style.display=visible&&(active||count<=10)?"":"none";
   row.button.setAttribute("aria-pressed",String(active));
  }
 }

 function readProfile(){
  if(!data)return;
  const profile=examProfile(data.selected,position),x=toX(position);
  slider.setAttribute("aria-valuetext",position+" pontos");
  if(profile.count){
   $("profile-estimate").textContent=percent(profile.mean);
   $("profile-score").replaceChildren(document.createTextNode(format(profile.expected)),html("span",""," de "+profile.count));
   guide.setAttribute("x1",x);guide.setAttribute("x2",x);
   marker.setAttribute("cx",x);marker.setAttribute("cy",toY(profile.mean));
  }
  data.rows.forEach((row,i)=>{
   const value=profile.values[i];
   row.value.textContent=percent(value);
   if(value==null)return;
   row.dot.setAttribute("cx",x);row.dot.setAttribute("cy",toY(value));
   row.point.setAttribute("cx",x*76/width);row.point.setAttribute("cy",(1-value)*30);
  });
 }
 function move(value){
  if(!Number.isFinite(value))return;
  position=Math.max(start,Math.min(end,Math.round(value)));
  slider.value=number.value=String(position);
  if(!request)request=requestAnimationFrame(()=>{request=0;readProfile()});
 }
 function pointAt(event){
  const bounds=chart.getBoundingClientRect();
  if(bounds.width)move(start+(event.clientX-bounds.left)*(end-start)/bounds.width);
 }
 chart.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  chart.setPointerCapture(e.pointerId);pointAt(e)
 };
 chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))pointAt(e)};
 slider.oninput=()=>move(slider.valueAsNumber);
 number.oninput=()=>{const n=number.valueAsNumber;if(n>=start&&n<=end&&Number.isInteger(n))move(n)};
 number.onchange=()=>move(Number.isFinite(number.valueAsNumber)?number.valueAsNumber:position);
 number.onblur=()=>{number.value=String(position)};
 number.onkeydown=e=>{if(e.key==="Enter")number.blur()};
 area.onchange=()=>{focused=null;showItems=true;draw()};
 mode.onclick=()=>{focused=null;showItems=!showItems;emphasize()};
 reset.onclick=()=>{focused=null;showItems=true;emphasize()};
 $("exam-metrics").addEventListener("toggle",previewCurve);
 $("show-builder").onclick=()=>selectView(false);
 $("show-map").onclick=()=>selectView(false,true);
 $("show-curves").onclick=()=>selectView(true);
 $("exam-open-curve").onclick=()=>{selectView(true);$("show-curves").focus({preventScroll:true})};
 return {update,open(){selectView(false)},mapa(){selectView(false,true)}};
}
