const palettes={
 lapis:["Lapis-lazuli","Lapis lazuli","#508eff","#1559e5e0","#1244b6dc","#05153e","#092870","#040d2b","#156be5","#203db9","#09276a","#061945","#041333","#80baff"],
 amethyst:["Améthyste","Amethyst","#9981ff","#7138daaa","#4643c4aa","#11113b","#1e1149","#130f32","#5865f2","#8353ee","#161454","#190d45","#100d2b","#b4adff"],
 scarlet:["Écarlate","Scarlet","#ff6255","#e42112aa","#be2112aa","#270909","#430909","#1b090b","#ec301c","#c81014","#490e0a","#2d0b0c","#210708","#ff8067"],
 obsidian:["Obsidienne","Obsidian","#9899a6","transparent","transparent","#101010","#101010","#101010","#242424","#242424","#191919","#191919","#151515","#525252"]
};
const companionColors={
 lapis:["#508eff","#071e54"],amethyst:["#ad96ff","#1b1245"],
 scarlet:["#ff6951","#400e0b"],obsidian:["#d0d0da","#19191c"]
};
function paletteVars(key){
 const [star,tile]=companionColors[key];
 const [,,,a,b,c,d,e,j,k,g,h,n,l]=palettes[key];
 return {
  bg:"radial-gradient(ellipse 52% 118% at 63% 113%,"+a+",transparent 83%),radial-gradient(ellipse 50% 130% at 10% -19%,"+b+",transparent 80%),linear-gradient(118deg,"+c+" 4%,"+d+" 56%,"+e+")",
  run:"linear-gradient(112deg,"+j+","+k+")",secondary:"linear-gradient(110deg,"+g+","+h+")",panel:n,line:l,accent:j,star,tile
 };
}
// Discord may replace the root style attribute. Keep the palette in the plugin stylesheet.
function paletteCSS(){
 const rules=[];
 for(const key of Object.keys(palettes)){
  for(const [attr,prefix] of [["theme","from"],["next","to"]]){
   const vars=Object.entries(paletteVars(key)).map(([prop,v])=>"--aq-"+prefix+"-"+prop+":"+v).join(";");
   rules.push("html[data-aq-"+attr+"="+key+"]{"+vars+"}");
  }
 }
 for(let a=0;a<360;a+=45)rules.push('html[data-aq-angle="'+a+'"]{--aq-angle:'+a+'deg}');
 return rules.join("\n");
}
function validFadeField(key,value){
 if(key==="direction")return Number.isInteger(value)&&value>=0&&value<360&&value%45===0;
 if(key==="duration")return Number.isInteger(value*2)&&typeof value==="number"&&value>=.5&&value<=6;
 return typeof value==="boolean";
}
function validColors(list){
 return [...new Set(Array.isArray(list)?list.filter(k=>typeof k==="string"&&Object.hasOwn(palettes,k)):[])];
}
function themePicker(h,fr,s,change){
 const text=(a,b)=>fr?a:b;
 const selected=s.colors,active=selected.length>1;
 const directions=fr?["Haut","Haut droite","Droite","Bas droite","Bas","Bas gauche","Gauche","Haut gauche"]:
 ["Up","Up right","Right","Down right","Down","Down left","Left","Up left"];
 function button(key,label,pressed,click,extra={}){
  return h("button",{key,type:"button","aria-pressed":pressed,onClick:click,...extra},label);
 }
 return h("details",{key:"theme",className:"aq-display aq-themes"},
  h("summary",null,h("span",null,text("Thèmes","Themes"),h("small",null,selected.map(k=>palettes[k][fr?0:1]).join(" · "))),
   h("span",{className:"aq-filter-count"},selected.length+" / 4")),
  h("div",{className:"aq-visibility aq-palette"},
   h("b",null,text("Couleurs","Colors")),
   h("div",{className:"aq-colors"},Object.entries(palettes).map(([id,p])=>{
    const checked=selected.includes(id);
    return button(id,p[fr?0:1],checked,()=>change("colors",checked?selected.filter(k=>k!==id):[...selected,id]),
     {"data-aq-color":id,style:{"--sw":p[2]},disabled:checked&&!active});
   })),
   h("label",null,h("span",null,text("Fondu","Fade"),!active&&h("small",null,text("Sélectionne au moins deux couleurs.","Select at least two colors."))),
    h("input",{type:"checkbox",role:"switch","data-aq-field":"fade",checked:active&&s.fade,disabled:!active,onChange:e=>change("fade",e.currentTarget.checked)})),
   active&&s.fade&&h("div",null,
    h("div",{className:"aq-modes"},[text("Uniforme","Uniform"),text("Directionnel","Directional")].map((name,i)=>
     button(name,name,s.directional===!!i,()=>change("directional",!!i)))),
    s.directional&&h("div",null,
     h("div",{className:"aq-legend"},"Direction",h("span",null,directions[s.direction/45])),
     h("div",{className:"aq-arrows"},directions.map((label,i)=>button(i,
      h("svg",{viewBox:"0 0 24 24",style:{transform:"rotate("+i*45+"deg)"},"aria-hidden":true},h("path",{d:"M12 20V4m-7 7 7-7 7 7",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"})),
      s.direction===i*45,()=>change("direction",i*45),{title:label,"aria-label":label})))),
    h("div",{className:"aq-legend"},text("Durée","Duration"),h("span",null,s.duration.toLocaleString(fr?"fr":"en")+" s")),
    h("input",{type:"range","aria-label":text("Durée du fondu","Fade duration"),min:.5,max:6,step:.5,value:s.duration,onChange:e=>change("duration",Number(e.currentTarget.value))}))));
}

// Project each surface onto the same axis so the wave reaches the buttons at the right time.
function projectFade(root,angle){
 const rad=angle*Math.PI/180,x=Math.sin(rad),y=-Math.cos(rad);
 function bounds(el){
  const r=el.getBoundingClientRect();
  const length=Math.abs(x)*r.width+Math.abs(y)*r.height;
  return {start:x*(r.left+r.width/2)+y*(r.top+r.height/2)-length/2,length:Math.max(1,length)};
 }
 const box=bounds(root);
 return [root,...root.querySelectorAll(".aq-actions button,.aq-summary,.aq-fields,footer .aq-update")].map(el=>{
  const b=bounds(el);
  return {el,offset:(b.start-box.start)/b.length,scale:box.length/b.length};
 });
}
function cycleThemes(settings,html){
 const {colors,duration,directional,direction}=settings;
 const period=duration*1000+1000,epoch=performance.now();
 let timer,frame,parts=[],last=0;
 function clear(){
  for(const {el} of parts)for(const prop of ["--aq-front","--aq-back","--aq-blend"])el.style.removeProperty(prop);
  parts=[];last=0;
 }
 function paint(){
  const time=performance.now()-epoch,phase=time%period,index=Math.floor(time/period)%colors.length;
  const from=colors[index],to=colors[(index+1)%colors.length];
  if(html.dataset.aqTheme!==from)html.dataset.aqTheme=from;
  if(html.dataset.aqNext!==to){
   clear();
   html.dataset.aqNext=to;
  }
  if(phase<1000){
   timer=setTimeout(paint,1001-phase);
   return;
  }
  if(!last||time-last>200){
   clear();last=time;
   for(const root of document.querySelectorAll(".aq-hero,.aq-options,a[data-aq-nav],button.aq-companion-toggle"))
    if(root.getClientRects().length)parts.push(...projectFade(root,direction));
  }
  const u=(1-Math.cos(Math.PI*(phase-1000)/(period-1000)))/2;
  for(const {el,offset,scale} of parts){
   const end=directional?(u*155*scale-offset*100):u*100;
   // Mask stops can extend beyond the element. Color weights must stay within 0–100%.
   const blend=directional?(end-50)*100/(55*scale):end;
   el.style.setProperty("--aq-blend",Math.min(100,Math.max(0,blend)).toFixed(2)+"%");
   el.style.setProperty("--aq-front",end.toFixed(2)+"%");
   el.style.setProperty("--aq-back",(end-55*scale).toFixed(2)+"%");
  }
  frame=window.requestAnimationFrame(paint);
 }
 function visibility(){
  clearTimeout(timer);window.cancelAnimationFrame(frame);
  if(!document.hidden)paint();
 }
 html.dataset.aqAngle=String(direction);
 html.dataset.aqFade=directional?"directional":"uniform";
 document.addEventListener("visibilitychange",visibility);
 paint();
 return ()=>{
  document.removeEventListener("visibilitychange",visibility);
  clearTimeout(timer);window.cancelAnimationFrame(frame);clear();
  delete html.dataset.aqFade;delete html.dataset.aqNext;
  delete html.dataset.aqAngle;
 };
}