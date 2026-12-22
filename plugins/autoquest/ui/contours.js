function mountContours(canvas){
 if(typeof ResizeObserver==="undefined"||typeof matchMedia==="undefined")return;
 const host=canvas.parentElement,ctx=canvas.getContext("2d");
 if(!ctx)return;
 let disposed=false,visible=true;
 const compact=host.hasAttribute("data-aq-nav");
 const events=new AbortController();
 const listen=(target,type,fn)=>target.addEventListener(type,fn,{passive:true,signal:events.signal});
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const mouse={x:0,y:0,tx:0,ty:0,amount:0,inside:false};
 const rings=[];
 let w,h,points=[],last=0,time=0,frame=0;
 function resize(){
  w=host.clientWidth;h=host.clientHeight;
  if(!w||!h){cancelAnimationFrame(frame);return}
  const ratio=Math.min(2,devicePixelRatio);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.lineWidth=compact?1:.9;ctx.lineJoin="round";
  points=[];
  // Keep the original contours, with enough vertices for smooth local bends.
  for(const [x,y,a,b,phase] of [[-.04,.08,.56,.63,1],[1.04,.97,.65,.66,3.8],[.97,-.21,.38,.49,2],[.07,1.15,.42,.48,5]]){
   const levels=compact?10:38;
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
  const t=reduced.matches?0:time,active=!reduced.matches&&mouse.amount>.002;
  ctx.clearRect(0,0,w,h);ctx.beginPath();
  for(const p of points){
   let x=p.px+15*Math.sin(p.v*.7+t*.46)+7*Math.cos(p.s-t*.31);
   let y=p.py+13*Math.cos(p.s*.8+t*.4)+9*Math.sin(p.v-t*.33);
   if(compact){y=p.py+(y-p.py)*.22;x=p.px+(x-p.px)*.44}
   if(active){
    const dx=x-mouse.x,dy=y-mouse.y,q=1-(dx*dx+dy*dy)/(compact?3600:36100);
    if(q>0){const push=q*q*q*.65*mouse.amount;x+=dx*push;y+=dy*push}
   }
   for(const ring of rings){
    const age=time-ring.at,dx=x-ring.x,dy=y-ring.y,d=Math.sqrt(dx*dx+dy*dy);
    const k=(d-age*285)/58;
    if(d>0&&Math.abs(k)<1){
     const f=14*(1-age/1.35)*(1-k*k)**2/Math.max(32,d);
     x+=dx*f;y+=dy*f;
    }
   }
   if(p.start)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.strokeStyle="rgba(255,255,255,.105)";
  if(active){
   const g=ctx.createRadialGradient(mouse.x,mouse.y,0,mouse.x,mouse.y,compact?72:190);
   g.addColorStop(0,"rgba(255,255,255,"+(.105+.38*mouse.amount)+")");
   g.addColorStop(.42,"rgba(255,255,255,"+(.105+.18*mouse.amount)+")");
   g.addColorStop(1,"rgba(255,255,255,.105)");ctx.strokeStyle=g;
  }
  ctx.stroke();
 }
 function tick(now){
  const delta=now-last;
  if(delta>=(mouse.inside||rings.length?15:compact?65:33)){draw(Math.min(.06,delta/1000));last=now}
  frame=requestAnimationFrame(tick);
 }
 function restart(){
  cancelAnimationFrame(frame);last=performance.now();
  if(disposed||document.hidden||!visible||!w||!h)return;
  draw(0);if(!reduced.matches)frame=requestAnimationFrame(tick);
 }
 function follow(e){
  const rect=canvas.getBoundingClientRect();
  mouse.tx=(e.clientX-rect.left)*w/rect.width;mouse.ty=(e.clientY-rect.top)*h/rect.height;
  if(mouse.amount<.01){mouse.x=mouse.tx;mouse.y=mouse.ty}
  mouse.inside=true;
 }
 function leave(){mouse.inside=false}
 listen(host,"pointermove",e=>{
  follow(e);
  const btn=e.target.closest?.("button");
  if(btn&&host.contains(btn)){
   const box=btn.getBoundingClientRect();
   btn.style.setProperty("--aq-x",e.clientX-box.left+"px");
   btn.style.setProperty("--aq-y",e.clientY-box.top+"px");
  }
 });
 listen(host,"pointerdown",e=>{
  if(reduced.matches||e.button!==0)return;
  follow(e);if(rings.length>=3)rings.shift();
  rings.push({x:mouse.tx,y:mouse.ty,at:time});
 });
 listen(host,"pointerup",e=>{if(e.pointerType!=="mouse")leave()});
 listen(host,"pointerleave",leave);
 listen(window,"blur",leave);
 listen(document,"visibilitychange",()=>{leave();restart()});
 listen(reduced,"change",()=>{rings.length=0;restart()});
 const size=new ResizeObserver(()=>{if(!disposed)resize()});
 size.observe(host);
 const visibility=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(!visible)leave();
  restart();
 });
 visibility.observe(host);
 return ()=>{
  disposed=true;events.abort();size.disconnect();visibility.disconnect();cancelAnimationFrame(frame);
 };
}

function Contours(){
 const React=BdApi.React,ref=React.useRef(null);
 React.useEffect(()=>mountContours(ref.current),[]);
 return React.createElement("canvas",{className:"aq-contours",ref,"aria-hidden":true});
}
