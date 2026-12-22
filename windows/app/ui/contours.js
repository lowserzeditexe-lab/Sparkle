"use strict";
(()=>{
 const canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d");
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const mouse={x:0,y:0,tx:0,ty:0,amount:0,inside:false};
 const rings=[];
 let w,h,points=[],last=0,time=0,frame=0;
 function resize(){
  w=innerWidth;h=innerHeight;
  const ratio=Math.min(2,devicePixelRatio);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.lineWidth=.9;ctx.lineJoin="round";
  points=[];
  // Keep the original contours, with enough vertices for smooth local bends.
  for(const [x,y,a,b,phase] of [[-.04,.08,.56,.63,1],[1.04,.97,.65,.66,3.8],[.97,-.21,.38,.49,2],[.07,1.15,.42,.48,5]]){
   for(let i=1;i<=38;i++){
    const u=i/38,n=Math.ceil(2*Math.PI*Math.max(a*w,b*h)*u/6)+60;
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
   if(active){
    const dx=x-mouse.x,dy=y-mouse.y,q=1-(dx*dx+dy*dy)/36100;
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
   const g=ctx.createRadialGradient(mouse.x,mouse.y,0,mouse.x,mouse.y,190);
   g.addColorStop(0,"rgba(255,255,255,"+(.105+.38*mouse.amount)+")");
   g.addColorStop(.42,"rgba(255,255,255,"+(.105+.18*mouse.amount)+")");
   g.addColorStop(1,"rgba(255,255,255,.105)");ctx.strokeStyle=g;
  }
  ctx.stroke();
 }
 function tick(now){
  const delta=now-last;
  if(delta>=(mouse.inside||rings.length?15:32)){draw(Math.min(.06,delta/1000));last=now}
  frame=requestAnimationFrame(tick);
 }
 function restart(){
  cancelAnimationFrame(frame);last=performance.now();
  if(document.hidden)return;
  draw(0);if(!reduced.matches)frame=requestAnimationFrame(tick);
 }
 function follow(e){
  mouse.tx=e.clientX;mouse.ty=e.clientY;
  if(mouse.amount<.01){mouse.x=mouse.tx;mouse.y=mouse.ty}
  mouse.inside=true;
 }
 function leave(){mouse.inside=false}
 window.addEventListener("pointermove",follow);
 window.addEventListener("pointerdown",e=>{
  if(reduced.matches||e.button!==0)return;
  follow(e);if(rings.length>=3)rings.shift();
  rings.push({x:e.clientX,y:e.clientY,at:time});
 });
 window.addEventListener("pointerup",e=>{if(e.pointerType!=="mouse")leave()});
 document.documentElement.addEventListener("pointerleave",leave);
 window.addEventListener("blur",leave);
 window.addEventListener("resize",resize);
 document.addEventListener("visibilitychange",()=>{leave();restart()});
 reduced.addEventListener("change",()=>{rings.length=0;restart()});
 resize();
})();