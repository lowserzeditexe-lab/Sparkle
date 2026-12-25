"use strict";
const screens=(()=>{

 const main=document.querySelector("main");
 const brand=main.querySelector("#home h1");
 for(const section of main.querySelectorAll(".welcome:not(#home)"))section.prepend(brand.cloneNode(true));
 const order=["home","setup","confirm","prepare","busy","done"];
 const active=new Set();
 const ease="cubic-bezier(.2,.82,.22,1)";
 function animate(el,frames,duration,delay=0){
  const anim=el.animate(frames,{duration,delay,fill:"backwards",easing:ease});
  active.add(anim);
  anim.onfinish=anim.oncancel=()=>active.delete(anim);
  return anim;
 }
 function reset(){
  for(const a of active)a.cancel();
  active.clear();
  main.querySelectorAll(".leaving").forEach(el=>el.classList.remove("leaving"));
 }
 function enter(next,sign){
  const welcome=next.classList.contains("welcome");
  if(welcome)sign=0;
  
  animate(next,[{opacity:0,translate:sign*18+"px 0",scale:".98"},{opacity:1,translate:"0 0",scale:"1"}],320,55);
  const items=welcome?Array.from(next.children):next.querySelectorAll(":scope > :is(img,h1,h2,.edition,.box,.actions,.status,.line,.tools,progress,p)");
  items.forEach((item,i)=>animate(item,[{opacity:0,translate:"0 10px"},{opacity:1,translate:"0 0"}],300,65+i*32));

 }
 function show(id){
  const next=document.getElementById(id),old=main.querySelector("section:not([hidden])");
  if(next===old)return;
  reset();
  if(old){
   old.inert=true;old.hidden=true;
   {
    old.classList.add("leaving");
    const anim=animate(old,[{opacity:1,translate:"0 0"},{opacity:0,translate:(id==="home"?"14":"-14")+"px 0",scale:".98"}],145);
    anim.onfinish=()=>{active.delete(anim);old.classList.remove("leaving")};
   }
  }
  next.inert=false;next.hidden=false;
  enter(next,order.indexOf(id)<order.indexOf(old?.id)?-1:1);
 }
 const home=document.getElementById("home");
 enter(home,0);
 const observer=new MutationObserver(()=>{
  if(!document.getElementById("setup").hidden){
   const box=document.querySelector("#setup .box");
   for(const a of box.getAnimations())if(a.id==="client")a.cancel();
   const a=animate(box,[{opacity:.68,translate:"0 4px"},{opacity:1,translate:"0 0"}],190);a.id="client";
  }
 });
 observer.observe(document.getElementById("clientState"),{childList:true});
 let handle=0;
 function progress(meter,label,pct){
  cancelAnimationFrame(handle);
  const target=Math.min(100,Math.max(0,Number(pct)||0));
  const initial=meter.value,start=performance.now();
  function step(now){
   const t=!target||target<=initial||target===100||meter.closest("section").hidden?1:Math.max(0,Math.min(1,(now-start)/270));
   meter.value=t===1?target:initial+(target-initial)*(1-(1-t)**3);
   label.textContent=Math.floor(meter.value)+" %";
   if(t<1)handle=requestAnimationFrame(step);
  }
  step(start);
 }
 return {show,progress};
})();