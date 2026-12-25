"use strict";
const $=id=>document.getElementById(id),api=window.sparkle;
const meter=document.querySelector("progress");
let busy=false,request=0;

for(const button of document.querySelectorAll(".actions button")){
 button.onpointermove=e=>{const box=button.getBoundingClientRect();button.style.setProperty("--x",e.clientX-box.x+"px");button.style.setProperty("--y",e.clientY-box.y+"px")};
}
function show(id){
 screens.show(id);
 busy=id==="busy";$("close").disabled=busy;$("refresh").hidden=id!=="home";
 if(id==="confirm")$("confirm").querySelector("button").focus();
}
let apps=[],remove=false,wantsPlugin=true;
const standalone={id:"new-sparkle",flavor:"Sparkle Desktop",kind:"sparkle"};
const current=()=>$("client").value===standalone.id?standalone:apps.find(c=>c.id===$("client").value);
const label=c=>c.flavor.replace(/^Discord(?=.)/,"Discord ")+(c.portable?" portable":"");
let repair=false,clientVersion="";
let destination="%LOCALAPPDATA%\\Programs\\Sparkle";
$("destination").onclick=async()=>{const folder=await api.destination();if(folder){destination=folder.destination??folder;repair=!!folder.repair;choose()}};
function choose(){
 const c=current();if(!c)return;
 $("destination").hidden=c.kind!=="sparkle"||!!c.exe;
 if(c.kind==="sparkle"){
  $("engineRow").hidden=$("pluginRow").hidden=true;$("external").hidden=false;
  if(remove){
   $("heading").textContent="Désinstaller Sparkle";
   $("lead").textContent="Choisis le client à désinstaller ou à restaurer.";
   $("clientState").textContent="Sparkle Desktop";
   $("externalTitle").textContent="Suppression de l’application";
   $("externalNote").textContent="Ton profil, tes réglages et tes plugins seront conservés.";
   $("location").textContent=c.exe;
   $("hint").textContent="Sparkle se fermera automatiquement après confirmation. Les appels seront coupés.";
   $("install").disabled=!c.canUninstall;$("install").textContent="Continuer";
   return;
  }
  $("heading").textContent="Sparkle Desktop";$("lead").textContent="Client indépendant pour Windows x64";
  $("clientState").textContent=c.exe?"Installation détectée":"Aucune installation de Discord requise";
  $("externalTitle").textContent="BDVencord intégré · 4 thèmes";
  $("externalNote").textContent="Mode éco, suivi AutoQuest et profil séparé de Discord.";
  $("location").textContent=c.exe?.replace(/[\\/]Sparkle\.exe$/i,"")||destination;$("hint").textContent=c.exe?"Sparkle sera fermé puis relancé s’il est ouvert. Les appels seront coupés.":"Installation pour ton compte Windows dans le dossier indiqué.";
  if(repair&&!c.exe){
   $("clientState").textContent="Installation incomplète";
   $("hint").textContent="Réinstallation dans ce dossier avec sauvegarde de l’ancienne archive.";
  }
  const older=c.version&&clientVersion&&c.version.localeCompare(clientVersion,"en",{numeric:true})>0;
  if(clientVersion){
   $("clientState").textContent=c.exe?(c.version||"Version inconnue")+" → "+clientVersion:"Version "+clientVersion+(repair?" · Installation incomplète":"");
   if(older)$("hint").textContent="La version installée est plus récente que cet installeur.";
  }
  $("install").disabled=!!older;
  $("install").textContent=older?"Plus récent":repair||c.exe&&c.version===clientVersion?"Réinstaller":c.exe?"Mettre à jour":"Installer Sparkle";
  return;
 }
 const external=c.kind==="yapfast",engine=$("engine").value,better=engine==="BetterDiscord";
 const same=c.engine===engine;
 const blocked=!remove&&c.kind==="discord"&&((better&&!same&&(c.engine||c.patched))||(!better&&c.engine==="BetterDiscord"));
 $("heading").textContent=remove?"Désinstallation":"Installation";
 $("lead").textContent=remove?"Choisis le client à restaurer.":"Choisis une installation détectée sur ce PC.";
 $("clientState").textContent=[c.version,c.engine,c.pluginVersion&&["BetterDiscord","BDVencord"].includes(c.engine)?"AutoQuest "+c.pluginVersion:""].filter(Boolean).join(" · ")||"Détecté sur ce PC";
 $("external").hidden=!external||remove;
 $("engineRow").hidden=$("pluginRow").hidden=external||remove;
 $("plugin").disabled=better&&same;
 $("plugin").checked=$("plugin").disabled||wantsPlugin;
 const keep=same&&$("plugin").checked;
 $("compat").textContent=blocked?"Changement de moteur":keep?"Moteur conservé · plugin seul":better?"Assistant officiel BetterDiscord":same?"Mettre à jour BDVencord":"Installer BDVencord";
 $("pluginNote").textContent=better?"Activation dans BetterDiscord → Plugins":"Ajouter ou mettre à jour le plugin";
 $("externalTitle").textContent="Client détecté · Incompatible";
 $("externalNote").textContent="Yapfast ne charge ni BDVencord ni BetterDiscord.";
 $("install").disabled=!!(external||blocked);
 $("hint").textContent=remove?"Les profils et les plugins seront conservés.":external?"Choisis Discord ou Vesktop pour installer AutoQuest.":
  blocked?c.engine==="BetterDiscord"?"Désinstalle BetterDiscord avec son assistant officiel, puis actualise Sparkle.":"Restaure Discord avec Désinstaller avant de passer à BetterDiscord.":
  better&&!same?"Ferme Discord. Sparkle ouvrira l’assistant officiel. Choisis "+label(c)+" puis ferme l’assistant.":
  same&&(!keep||c.pluginVersion)&&c.kind==="discord"?"Sparkle fermera puis relancera "+label(c)+" s’il est ouvert. Les appels seront coupés.":
  "Quitte complètement "+label(c)+" avant de continuer."+(c.kind==="discord"&&$("plugin").checked?" Les éditions de Discord partagent le dossier des plugins.":"");
 $("install").textContent=remove?"Continuer":external||blocked?"Indisponible":better&&!same?"Ouvrir l’assistant":same&&(!keep||c.pluginVersion)?"Mettre à jour":"Installer";
 $("location").textContent=c.exe;$("location").title=c.exe;
}
function selectClient(){
 const c=current();if(!c)return;
 const engines=c.kind==="discord"?["BDVencord","BetterDiscord"]:c.kind==="vesktop"?["BDVencord"]:[];
 $("engine").replaceChildren(...engines.map(name=>new Option(name,name)));
 $("engine").value=engines.includes(c.engine)?c.engine:"BDVencord";
 $("engine").disabled=engines.length<2;
 choose();
}

function configure(uninstall,id){
 remove=uninstall;
 const list=apps.filter(c=>!remove||c.patched||c.canUninstall);
 if(!remove&&!list.some(c=>c.kind==="sparkle"))list.unshift(standalone);
 if(!list.length){$("client").replaceChildren();$("heading").textContent="Installation";$("lead").textContent="Aucun client détecté. Sélectionne son exécutable.";show("setup")}
 $("setup").classList.toggle("empty",!list.length);
 $("install").disabled=!list.length;
 $("browse").hidden=remove;
 $("client").replaceChildren(...list.map((c,i)=>new Option(label(c)+(list.filter(x=>x.flavor===c.flavor).length>1?" · "+(i+1):""),c.id)));
 if(!remove&&!id)id=list.find(c=>c.kind==="sparkle")?.id;
 if(id&&list.some(c=>c.id===id))$("client").value=id;
 selectClient();show("setup");
}
async function refresh(){
 const ticket=++request;
 $("remove").disabled=$("start").disabled=true;
 $("status").className="status";$("status").textContent="Recherche de clients…";
 try{
  const result=await api.detect();if(ticket!==request)return;
  apps=result;
  $("status").textContent=apps.length?apps.map(label).join("  ·  ")+(apps.length>1?" détectés":" détecté"):"Sparkle Desktop disponible";
  $("status").classList.toggle("ok",!!apps.length);
  $("remove").disabled=!apps.some(c=>c.patched||c.canUninstall);
 }catch{apps=[];$("status").textContent="Détection impossible. Sélection manuelle disponible."}
 finally{if(ticket===request)$("start").disabled=false}
}
$("browse").onclick=async()=>{
 $("browse").disabled=true;
 try{
  const choice=await api.browse();
  if(choice){apps=choice.apps;configure(false,choice.id)}
 }catch(e){$("lead").textContent="Sélectionne Discord.exe, Vesktop.exe ou Yapfast.exe."}
 finally{$("browse").disabled=false}
};

function progress({pct,label}){
 if(!busy)return;
 screens.progress(meter,$("percent"),pct);$("message").textContent=label;
}
async function run(action){
 if(busy)return;
 const c=current();
 const desktopRemoval=action==="uninstall"&&c.kind==="sparkle";
 const opts={confirmDesktop:desktopRemoval,id:c.id,engine:$("engine").value,installPlugin:$("plugin").checked};
 const titles={install:"Installation",uninstall:desktopRemoval?"Désinstallation":"Restauration"};
 show("busy");$("operation").textContent=titles[action];
 progress({pct:0,label:label(c)});
 try{
  const res=await api[action](opts);
  $("result").textContent={install:"Installation terminée",uninstall:desktopRemoval?"Sparkle désinstallé":"Client restauré"}[action];
  $("details").textContent=res.message;
 }catch(err){
  $("result").textContent="Opération interrompue";
  $("details").textContent=String(err.message||err).replace(/^Error invoking remote method '[^']+':\s*(Error: )?/,"");
 }
 show("done");
}
$("close").onclick=$("finish").onclick=()=>{if(!busy)window.close()};
$("min").onclick=()=>api.minimize();
$("refresh").onclick=refresh;
$("start").onclick=()=>configure(false);
$("remove").onclick=()=>configure(true);
$("client").onchange=selectClient;$("engine").onchange=choose;
$("plugin").onchange=()=>{wantsPlugin=$("plugin").checked;choose()};
$("install").onclick=()=>{
 if(remove){
  const desktop=current().kind==="sparkle";
  $("confirm").querySelector("h2").textContent=desktop?"Désinstaller Sparkle ?":"Restaurer le client ?";
  $("erase").textContent=desktop?"Désinstaller":"Restaurer";
  $("warning").textContent=desktop?"Sparkle Desktop sera supprimé de "+current().exe.slice(0,-12)+". Ton profil et tes réglages seront conservés.":"Quitte complètement "+label(current())+". Sparkle rétablira sa configuration précédente. Les fichiers AutoQuest, les autres plugins et les réglages partagés seront conservés.";
  show("confirm");
 }else if(current()&&current().kind!=="yapfast")run("install");
};

$("erase").onclick=()=>run("uninstall");

function back(){if(!busy){show("home");refresh()}}
document.querySelectorAll("[data-back]").forEach(b=>b.onclick=back);
window.onkeydown=e=>{if(e.key==="Escape"&&$("home").hidden)back()};
api.onProgress(progress);
api.getInfo().then(info=>{clientVersion=info.clientVersion||"";destination=info.destination||destination;repair=!!info.repair;if(current()?.kind==="sparkle")choose();$("version").textContent="v"+info.plugin.version;$("build").textContent="Sparkle "+info.version}).catch(()=>{});
refresh();