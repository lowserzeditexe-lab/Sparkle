const contourFades=new WeakMap();
function mountContours(canvas){
 if(typeof ResizeObserver==="undefined"||typeof matchMedia==="undefined")return;
 const host=canvas.parentElement,ctx=canvas.getContext("2d");
 if(!ctx)return;
 let disposed=false,visible=true;
 const compact=host.hasAttribute("data-aq-nav");
 const events=new AbortController();
 const listen=(target,type,fn)=>target.addEventListener(type,fn,{passive:true,signal:events.signal});
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const hues={lapis:[123,184,255],scarlet:[255,148,121],amethyst:[193,166,255],obsidian:[255,255,255]};
 let wave=null,lastTint=0;
 function colorLines(){
  const {aqTheme,aqFade}=document.documentElement.dataset;
  const from=hues[aqTheme]||hues.obsidian;
  const next=aqFade&&wave?.from===aqTheme?wave:null;
  let ink="rgb("+from+")";
  if(aqFade==="fixed"){
   const {aqAngle,aqStops}=document.documentElement.dataset;
   const colors=aqStops.split(" ").map(k=>hues[k]||from);
   const rad=Number(aqAngle)*Math.PI/180,x=Math.sin(rad),y=-Math.cos(rad);
   const span=(Math.abs(x)*w+Math.abs(y)*h)/2;
   ink=ctx.createLinearGradient(w/2-x*span,h/2-y*span,w/2+x*span,h/2+y*span);
   colors.forEach((v,i)=>ink.addColorStop(i/(colors.length-1),"rgb("+v+")"));
  }else if(next){
   const to=hues[next.to]||from;
   if(next.angle===null)ink="rgb("+from.map((v,i)=>Math.round(v+(to[i]-v)*next.u))+")";
   else{
    const rad=next.angle*Math.PI/180,x=Math.sin(rad),y=-Math.cos(rad);
    const span=Math.abs(x)*w+Math.abs(y)*h;
    const edge=(1.55*next.u-.5)*span,tail=edge-.55*span;
    ink=ctx.createLinearGradient(w/2+x*tail,h/2+y*tail,w/2+x*edge,h/2+y*edge);
    ink.addColorStop(0,"rgb("+to+")");ink.addColorStop(1,"rgb("+from+")");
   }
  }
  ctx.globalCompositeOperation="source-in";ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation="source-over";
 }
 contourFades.set(host,(from,to,u,angle,now)=>{
  wave={from,to,u,angle};
  if(!frame&&visible&&w&&h&&!disposed&&now-lastTint>=33){lastTint=now;draw(0)}
 });
 let cursor=false,animated=false,tint="255,255,255";
 function preferences(){
  const {aqCursor,aqAnimated,aqTheme,aqFade}=document.documentElement.dataset;
  wave=null;
  cursor=aqCursor===undefined?!reduced.matches:aqCursor==="true";
  animated=aqAnimated===undefined?!reduced.matches:aqAnimated==="true";
  tint=aqFade?"210,220,255":aqTheme==="lapis"?"93,164,255":aqTheme==="amethyst"?"192,160,255":aqTheme==="scarlet"?"255,115,82":"255,255,255";
  if(!cursor){mouse.inside=false;mouse.amount=0;rings.length=0;}
  restart();
 }
 const mouse={x:0,y:0,tx:0,ty:0,amount:0,inside:false};
 const rings=[];
 let w,h,points=[],last=0,time=0,frame=0;
 function resize(){
  w=host.clientWidth;h=host.clientHeight;
  if(!w||!h){cancelAnimationFrame(frame);frame=0;return}
  const ratio=Math.min(2,devicePixelRatio);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.lineWidth=compact?1:.9;ctx.lineJoin="round";
  points=[];
  // Keep the original contours, with enough vertices for smooth local bends.
  for(const [x,y,a,b,phase] of [[-.04,.08,.56,.63,1],[1.04,.97,.65,.66,3.8],[.97,-.21,.38,.49,2],[.07,1.15,.42,.48,5]]){
   const levels=compact?11:38;
   for(let i=1;i<=levels;i++){
    const u=i/levels,n=Math.ceil(2*Math.PI*Math.max(a*w,b*h)*u/6)+60;
    let start=true;
    for(let j=0;j<=n;j++){
     const t=j*2*Math.PI/n;
     const m=u*(1+.085*Math.sin(3*t+phase+u*2)+.08*Math.sin(5*t-phase+u)+.035*Math.cos(8*t+phase-u*3));
     const px=w*(x+a*m*Math.cos(t)),py=h*(y+b*m*Math.sin(t));
     if(px< -110||px>w+110||py< -110||py>h+110){start=true;continue}
     points.push({px,py,start,s:px*.009+py*.005,v:py*.013-px*.003});
     start=false;
    }
   }
  }
  rings.length=0;restart();
 }
 function draw(dt){
  time+=dt;
  const ease=1-Math.exp(-dt*11);
  mouse.x+=(mouse.tx-mouse.x)*ease;mouse.y+=(mouse.ty-mouse.y)*ease;
  mouse.amount+=(Number(mouse.inside)-mouse.amount)*(1-Math.exp(-dt*7));
  while(rings.length && time-rings[0].at>1.35)rings.shift();
  const t=animated?time*1.65:0,active=cursor&&mouse.amount>.002;
  const radius=compact?70:Math.min(220,Math.max(112,w*.32));
  ctx.clearRect(0,0,w,h);
  if(active){
   const halo=ctx.createRadialGradient(mouse.x,mouse.y,0,mouse.x,mouse.y,radius);
   halo.addColorStop(0,"rgba("+tint+","+(.18*mouse.amount)+")");
   halo.addColorStop(1,"rgba("+tint+",0)");
   ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);
  }
  ctx.beginPath();
  for(const p of points){
   let x=p.px+15*Math.sin(p.v*.7+t*.46)+7*Math.cos(p.s-t*.31);
   let y=p.py+13*Math.cos(p.s*.8+t*.4)+9*Math.sin(p.v-t*.33);
   if(!compact){
    x+=7*Math.sin(p.py*.018+t*.82);
    y+=6*Math.sin(p.px*.016-t*.71);
   }
   if(compact){y=p.py+(y-p.py)*.22;x=p.px+(x-p.px)*.44}
   if(active){
    const dx=x-mouse.x,dy=y-mouse.y,q=1-(dx*dx+dy*dy)/(radius*radius);
    if(q>0){const push=q*q*q*.96*mouse.amount;x+=dx*push;y+=dy*push}
   }
   for(const ring of rings){
    const age=time-ring.at,dx=x-ring.x,dy=y-ring.y,d=Math.sqrt(dx*dx+dy*dy);
    const k=(d-age*335)/58;
    if(d>0&&Math.abs(k)<1){
     const f=compact?5*(1-age/1.35)*(1-k*k)**2/Math.max(18,d):19*(1-age/1.35)*(1-k*k)**2/Math.max(32,d);
     x+=dx*f;y+=dy*f;
    }
   }
   if(p.start)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.strokeStyle="rgba(255,255,255,.135)";
  if(active){
   const g=ctx.createRadialGradient(mouse.x,mouse.y,0,mouse.x,mouse.y,radius);
   g.addColorStop(0,"rgba(255,255,255,"+(.135+.49*mouse.amount)+")");
   g.addColorStop(.42,"rgba(255,255,255,"+(.135+.23*mouse.amount)+")");
   g.addColorStop(1,"rgba(255,255,255,.135)");ctx.strokeStyle=g;
  }
  ctx.stroke();colorLines();
 }
 function schedule(){
  const moving=mouse.inside
   ? mouse.amount<.999 || Math.abs(mouse.tx-mouse.x)+Math.abs(mouse.ty-mouse.y)>.05
   : mouse.amount>.002;
  if(!frame&&!disposed&&visible&&!document.hidden&&w&&h&&(animated||(cursor&&(moving||rings.length))))
   frame=requestAnimationFrame(tick);
 }
 function tick(now){
  frame=0;
  const delta=now-last;
  if(delta>=(mouse.inside||rings.length?15:compact?65:33)){draw(Math.min(.06,delta/1000));last=now}
  schedule();
 }
 function restart(){
  cancelAnimationFrame(frame);frame=0;last=performance.now();
  if(disposed||document.hidden||!visible||!w||!h)return;
  draw(0);schedule();
 }
 function follow(e){
  if(!cursor)return;
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  mouse.tx=(e.clientX-rect.left)*w/rect.width;mouse.ty=(e.clientY-rect.top)*h/rect.height;
  if(mouse.amount<.01){mouse.x=mouse.tx;mouse.y=mouse.ty}
  mouse.inside=true;schedule();
 }
 function leave(){mouse.inside=false;schedule()}
 listen(host,"pointerenter",follow);
 listen(host,"pointermove",e=>{
  if(!cursor)return;
  follow(e);
  const btn=e.target.closest?.("button");
  if(btn&&host.contains(btn)){
   const box=btn.getBoundingClientRect();
   btn.style.setProperty("--aq-x",e.clientX-box.left+"px");
   btn.style.setProperty("--aq-y",e.clientY-box.top+"px");
  }
 });
 listen(host,"pointerdown",e=>{
  if(!cursor||e.button!==0)return;
  follow(e);if(rings.length>=3)rings.shift();
  rings.push({x:mouse.tx,y:mouse.ty,at:time});schedule();
 });
 listen(host,"pointerup",e=>{if(e.pointerType!=="mouse")leave()});
 listen(host,"pointerleave",leave);
 listen(window,"blur",leave);
 listen(document,"visibilitychange",()=>{leave();restart()});
 listen(reduced,"change",preferences);
 const prefs=new MutationObserver(preferences);
 prefs.observe(document.documentElement,{attributes:true,attributeFilter:["data-aq-cursor","data-aq-animated","data-aq-theme","data-aq-fade"]});
 preferences();
 const size=new ResizeObserver(()=>{if(!disposed)resize()});
 size.observe(host);
 const visibility=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(!visible)leave();
  restart();
 });
 visibility.observe(host);
 return ()=>{
  disposed=true;contourFades.delete(host);prefs.disconnect();events.abort();size.disconnect();visibility.disconnect();cancelAnimationFrame(frame);frame=0;
 };
}

function Contours(){
 const React=BdApi.React,ref=React.useRef(null);
 React.useEffect(()=>mountContours(ref.current),[]);
 return React.createElement("canvas",{className:"aq-contours",ref,"aria-hidden":true});
}
