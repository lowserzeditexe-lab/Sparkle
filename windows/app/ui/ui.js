"use strict";
const $=id=>document.getElementById(id),api=window.sparkle;
const meter=document.querySelector("progress");
let busy=false,request=0;

for(const button of document.querySelectorAll(".actions button")){
 button.onpointermove=e=>{const box=button.getBoundingClientRect();button.style.setProperty("--x",e.clientX-box.x+"px");button.style.setProperty("--y",e.clientY-box.y+"px")};
}
function show(id){
 for(const el of document.querySelectorAll("section"))el.hidden=el.id!==id;
 busy=id==="busy";$("close").disabled=busy;$("refresh").hidden=id!=="home";
 if(id==="confirm")$("confirm").querySelector("button").focus();
}
let apps=[],remove=false,wantsPlugin=true;
const current=()=>apps.find(c=>c.id===$("client").value);
const label=c=>c.flavor.replace(/^Discord(?=.)/,"Discord ")+(c.portable?" portable":"");
function choose(){
 const c=current();if(!c)return;
 const external=c.kind==="yapfast",bd=$("engine").value==="BDVencord",keep=$("engine").value==="existing";
 $("heading").textContent=remove?"Désinstallation":"Installation";
 $("lead").textContent=remove?"Choisis le client à restaurer.":"Choisis une installation détectée sur ce PC.";
 $("clientState").textContent=[c.version,c.engine||"","",c.pluginVersion&&c.engine==="BDVencord"?"AutoQuest "+c.pluginVersion:""].filter(Boolean).join(" · ")||"Détecté sur ce PC";
 $("external").hidden=!external||remove;
 $("engineRow").hidden=$("pluginRow").hidden=external||remove;
 $("plugin").disabled=keep||!bd;$("plugin").checked=keep||bd&&wantsPlugin;
 $("compat").textContent=keep?"Garder BDVencord tel quel":bd?"Installer BDVencord":"Installer Vencord standard";
 $("pluginNote").textContent=keep||bd?"Ajouter ou mettre à jour le plugin":"Nécessite BDVencord";
 $("externalTitle").textContent="Client détecté · Incompatible";
 $("externalNote").textContent="Yapfast ne charge pas les extensions Vencord ou BetterDiscord. Sparkle ne modifiera pas son installation.";
 $("install").disabled=external;
 $("hint").textContent=remove?"Seul ce client sera restauré. Les profils et les plugins seront conservés.":external?"Choisis Discord ou Vesktop pour installer AutoQuest.":"Quitte complètement "+label(c)+" avant de continuer."+(c.kind==="discord"&&$("plugin").checked?" Les éditions de Discord partagent le dossier des plugins.":"");
 $("install").textContent=remove?"Continuer":external?"Indisponible":keep&&c.pluginVersion?"Mettre à jour":!keep&&c.engine===$("engine").value?"Mettre à jour":"Installer";
 $("location").textContent=c.exe;$("location").title=c.exe;
}
function selectClient(){
 const c=current();if(!c)return;
 $("engine").replaceChildren(new Option("BDVencord"),new Option("Vencord"));
 if(c.engine==="BDVencord")$("engine").add(new Option("Plugin seul","existing"),0);
 $("engine").value=c.engine==="BDVencord"?"existing":c.engine||"BDVencord";
 choose();
}
function configure(uninstall,id){
 remove=uninstall;
 const list=apps.filter(c=>!remove||c.patched);
 if(!list.length){$("client").replaceChildren();$("heading").textContent="Installation";$("lead").textContent="Aucun client détecté. Sélectionne son exécutable.";show("setup")}
 $("setup").classList.toggle("empty",!list.length);
 $("install").disabled=!list.length;
 $("browse").hidden=remove;
 $("client").replaceChildren(...list.map((c,i)=>new Option(label(c)+(list.filter(x=>x.flavor===c.flavor).length>1?" · "+(i+1):""),c.id)));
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
  $("status").textContent=apps.length?apps.map(label).join("  ·  ")+(apps.length>1?" détectés":" détecté"):"Aucun client détecté";
  $("status").classList.toggle("ok",!!apps.length);
  $("remove").disabled=!apps.some(c=>c.patched);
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
 meter.value=Math.min(100,Math.max(0,Number(pct)||0));
 $("percent").textContent=meter.value+" %";$("message").textContent=label;
}
async function run(action){
 if(busy)return;
 const c=current();
 const opts={id:c.id,engine:$("engine").value,installPlugin:$("plugin").checked};
 const titles={install:"Installation",uninstall:"Restauration"};
 show("busy");$("operation").textContent=titles[action];
 progress({pct:0,label:label(c)});
 try{
  const res=await api[action](opts);
  $("result").textContent={install:"Installation terminée",uninstall:"Client restauré"}[action];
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
  $("warning").textContent="Quitte complètement "+label(current())+". Sparkle rétablira sa configuration précédente. Les fichiers AutoQuest, les autres plugins et les réglages partagés seront conservés.";
  show("confirm");
 }else if(current()&&current().kind!=="yapfast")run("install");
};

$("erase").onclick=()=>run("uninstall");

function back(){if(!busy){show("home");refresh()}}
document.querySelectorAll("[data-back]").forEach(b=>b.onclick=back);
window.onkeydown=e=>{if(e.key==="Escape"&&$("home").hidden)back()};
api.onProgress(progress);
api.getInfo().then(info=>{$("version").textContent="v"+info.plugin.version;$("build").textContent="Sparkle "+info.version}).catch(()=>{});
refresh();