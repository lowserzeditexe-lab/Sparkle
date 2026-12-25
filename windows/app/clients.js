"use strict";
const fs=require("fs"),path=require("path"),{execFileSync}=require("child_process"),crypto=require("crypto");
let io;try{io=require("original-fs")}catch{io=fs}
const {writeAppAsar,readPluginMeta}=require("./installer");
const packages=require("./packages");
const {updateClient,processState}=require("./recovery");
const join=path.join, plugin="AutoQuest.plugin.js",editions=["Discord","DiscordPTB","DiscordCanary","DiscordDevelopment"];
const data=()=>process.env.APPDATA,local=()=>process.env.LOCALAPPDATA;
const file=p=>io.statSync(p,{throwIfNoEntry:false})?.isFile()===true;
function json(p){
 if(!file(p))return {};
 const obj=JSON.parse(io.readFileSync(p,"utf8").replace(/^\uFEFF/,""));
 if(!obj||typeof obj!=="object"||Array.isArray(obj))throw Error("Configuration invalide : "+path.basename(p));
 return obj;
}
const names=[...editions,"Sparkle","Vesktop","Yapfast"];
const extra=new Set();
let systemPaths=[];
async function scanWindows(){
 if(process.platform!=="win32")return;
 // Read only matching installation paths, never process command lines.
 const script=String.raw`
 [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
 $ErrorActionPreference='SilentlyContinue'
 Get-Process -Name Discord,DiscordPTB,DiscordCanary,DiscordDevelopment,Vesktop,Yapfast,Sparkle | Select-Object -ExpandProperty Path -Unique
 Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*' | Where-Object { $_.DisplayName -match '^(Discord( PTB| Canary| Development)?|Sparkle|Vesktop|Yapfast)( |$)' } | ForEach-Object { $_.InstallLocation; ($_.DisplayIcon -replace ',[-0-9]+$','').Trim('"') }
 `;
 try{
  const exec=require("node:util").promisify(require("node:child_process").execFile);
  const {stdout}=await exec(join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe"),["-NoLogo","-NoProfile","-NonInteractive","-Command",script],{windowsHide:true,timeout:6000});
  systemPaths=stdout.split(/\r?\n/).map(x=>x.trim()).filter(x=>/^[a-z]:\\/i.test(x));
 }catch{ /* Standard folders and manual selection remain available. */ }
}
function betterLayout(folder){
 return !file(join(folder,"app.asar")) && file(join(folder,"betterdiscord.app.asar")) &&
        file(join(folder,"app","index.js"));
}
function discordLayout(folder){
 return file(join(folder,"app.asar")) || betterLayout(folder);
}
function copyPlugin(profile,payload,write){
 const dest=join(profile,"plugins",plugin);
 if(file(dest)&&!file(dest+".before-sparkle"))write(dest+".before-sparkle",io.readFileSync(dest));
 write(dest,io.readFileSync(join(payload,plugin)));
}
async function betterDiscord(c,opts,payload,progress,check){
 if(c.kind!=="discord")throw Error("BetterDiscord nécessite le client Discord.");
 if(c.engine!=="BetterDiscord"){
  if(c.engine||c.patched||io.statSync(join(c.folder,"app.asar")).size<16384)
   throw Error("Restaure le client avant d’installer BetterDiscord.");
  progress(15,"Téléchargement de l’installeur officiel BetterDiscord");
  await packages.installBetterDiscord(()=>{
   check(c);
   progress(45,"Sélectionne "+c.flavor+" dans BetterDiscord et ferme l’assistant à la fin.");
  });
 }
 const current=selected(c.id);
 if(current.engine!=="BetterDiscord"||!file(join(current.profile,"data","betterdiscord.asar")))
  throw Error("BetterDiscord non détecté sur "+c.flavor+". Vérifie le client choisi dans l’assistant puis actualise Sparkle.");
 if(!opts.installPlugin)return {message:"BetterDiscord détecté sur "+c.flavor+"."};
 progress(90,"Installation du plugin AutoQuest");
 transaction(write=>copyPlugin(current.profile,payload,write));
 return {message:"AutoQuest copié. Active-le dans Paramètres utilisateur → BetterDiscord → Plugins. Recharge Discord si nécessaire."};
}

function engineOf(c){
 if(c.kind==="discord"&&betterLayout(c.folder))return "BetterDiscord";
 if(c.kind==="yapfast")return null;
 try{
  let dir;
  if(c.kind==="vesktop"){
   dir=json(join(c.profile,"state.json")).vencordDir||join(c.profile,"sessionData","vencordFiles");
  }else{
   const asar=join(c.folder,"app.asar");
   if(io.statSync(asar).size>65536)return null;
   const match=io.readFileSync(asar,"utf8").match(/require\((".*?patcher\.js")\)/i);
   if(!match)return null;
   dir=path.dirname(JSON.parse(match[1]));
  }
  if(!path.isAbsolute(dir)||dir.startsWith("\\\\"))return null;
  const renderer=join(dir,c.kind==="vesktop"?"vencordDesktopRenderer.js":"renderer.js");
  if(file(renderer)&&io.statSync(renderer).size<32*1024*1024){
   const code=io.readFileSync(renderer,"utf8");
   if(code.includes("bdplugins")&&code.includes("BdApi"))return "BDVencord";
   if(code.includes("Vencord"))return "Vencord";
  }
  if(c.kind==="vesktop"&&!json(join(c.profile,"state.json")).vencordDir)return "Vencord";
 }catch{}
 return null;
}
function inspect(exe){
 const flavor=names.find(n=>path.basename(exe).toLowerCase()===n.toLowerCase()+".exe");
 if(!flavor||!file(exe))return;
 const base=path.dirname(exe),id=crypto.createHash("sha256").update(path.resolve(exe).toLowerCase()).digest("hex").slice(0,20);
 const c={flavor,id,exe,installed:true,patched:false,kind:editions.includes(flavor)?"discord":flavor.toLowerCase()};
 if(c.kind==="sparkle"){
  if(!file(join(base,"resources","app.asar"))||!file(join(base,"resources","bdvencord","vencordDesktopRenderer.js")))return;
  return {...c,version:require("./desktop").versionOf(base)||null,canUninstall:file(join(base,"Uninstall Sparkle.exe"))&&!file(join(base,"Vesktop.exe")),engine:"BDVencord",profile:join(data(),"SparkleClient")};
 }
 if(c.kind==="discord"){
  c.folder=join(base,"resources");
  if(!discordLayout(c.folder))return;
  c.version=path.basename(base).match(/^app-([\d.]+)$/)?.[1];
  c.patched=file(join(c.folder,"_app.asar"));
  c.profile=process.env.VENCORD_USER_DATA_DIR||join(data(),"Vencord");
 }else if(c.kind==="vesktop"){
  if(!file(join(base,"resources","app.asar"))&&!file(join(base,"Uninstall Vesktop.exe")))return;
  c.portable=!file(join(base,"Uninstall Vesktop.exe"));
  c.profile=process.env.VENCORD_USER_DATA_DIR||(c.portable?join(base,"Data"):join(data(),"vesktop"));
  c.patched=file(join(c.profile,"sparkle-backup.json"));
 }
 c.engine=engineOf(c);
 if(c.engine==="BetterDiscord"){c.profile=join(data(),"BetterDiscord");c.patched=false}
 if(c.profile){
  const folder=join(c.profile,"plugins");
  if(file(join(folder,plugin)))c.pluginVersion=readPluginMeta(folder).version;
 }
 return c;
}
function candidates(input){
 const list=[];
 if(!input||!path.isAbsolute(input))return list;
 if(file(input)&&names.some(n=>path.basename(input).toLowerCase()===n.toLowerCase()+".exe"))return [input];
 const base=file(input)?path.dirname(input):input;
 if(!io.statSync(base,{throwIfNoEntry:false})?.isDirectory())return list;
 for(const n of names){
  const exe=join(base,n+".exe");
  if(file(exe))list.push(exe);
 }
 const dirs=io.readdirSync(base,{withFileTypes:true}).filter(d=>d.isDirectory()&&/^app-\d+(\.\d+)+$/.test(d.name)).map(d=>d.name).sort((a,b)=>b.localeCompare(a,"en",{numeric:true}));
 for(const n of editions){
  const v=dirs.find(d=>file(join(base,d,n+".exe"))&&discordLayout(join(base,d,"resources")));
  if(v)list.push(join(base,v,n+".exe"));
 }
 return list;
}
function addManual(exe){
 const c=inspect(exe);
 if(!c)throw Error("Sélectionne le fichier .exe du client installé, pas son installateur.");
 extra.add(exe);return c.id;
}
function detect(){
 const clients=new Map(),seen=new Set();
 const roots=[join(local(),"Programs"),local(),process.env.ProgramFiles,process.env["ProgramFiles(x86)"]].filter(Boolean);
 const paths=[...extra,...roots.map(root=>join(root,"sparkle-client")),...roots.flatMap(root=>names.map(n=>join(root,n))),...systemPaths];
 for(const p of paths){
  try{
   for(const exe of candidates(p)){
    const key=path.resolve(exe).toLowerCase();
    if(seen.has(key))continue;
    seen.add(key);
    const c=inspect(exe);
    if(c)clients.set(c.id,c);
   }
  }catch{ /* One inaccessible folder must not hide other installations. */ }
 }
 return [...clients.values()].sort((a,b)=>names.indexOf(a.flavor)-names.indexOf(b.flavor));
}
function selected(id){
 const list=detect(),c=list.find(x=>x.id===id);
 if(!c)throw Error("Client introuvable. Actualise la liste.");
 return c;
}

function closed(c){
 const name=path.basename(c.exe);
 const list=execFileSync(join(process.env.SystemRoot,"System32","tasklist.exe"),["/FI","IMAGENAME eq "+name,"/FO","CSV","/NH"],{encoding:"utf8",windowsHide:true});
 if(list.toLowerCase().includes('"'+name.toLowerCase()+'"'))throw Error("Quitte complètement "+c.flavor+" depuis la zone de notification, puis réessaie.");
}
function replace(p,bytes){
 io.mkdirSync(path.dirname(p),{recursive:true});
 const tmp=p+".sparkle-"+crypto.randomUUID();
 try{io.writeFileSync(tmp,bytes,{flag:"wx"});io.renameSync(tmp,p)}
 finally{if(file(tmp))io.unlinkSync(tmp)}
}
function transaction(work){
 const undo=[];
 const write=(p,bytes)=>{
  const old=file(p)?io.readFileSync(p):null;
  if(bytes===null){if(old!==null)io.unlinkSync(p)}else replace(p,bytes);
  undo.push(()=>{if(old!==null)replace(p,old);else if(file(p))io.unlinkSync(p)});
 };
 try{return work(write)}catch(e){
  for(const restore of undo.reverse())try{restore()}catch{e.message+=" Restauration incomplète."}
  throw e;
 }
}
const encode=o=>Buffer.from(JSON.stringify(o,null,4));
function addPlugin(profile,payload,write){
 const settings=join(profile,"settings","settings.json"),config=json(settings);
 if(config.bdplugins!=null&&(typeof config.bdplugins!=="object"||Array.isArray(config.bdplugins)))throw Error("Section bdplugins invalide.");
 config.bdplugins={...config.bdplugins,AutoQuest:true,[plugin]:true};
 copyPlugin(profile,payload,write);
 write(settings,encode(config));
}
function vesktop(client,folder,write){
 const statePath=join(client.profile,"state.json"),marker=join(client.profile,"sparkle-backup.json");
 const state=json(statePath),old=json(marker);
 if(file(marker)&&state.vencordDir!==old.applied)throw Error("Le moteur Vesktop a changé en dehors de Sparkle. Configuration conservée.");
 if(folder){
  write(marker,encode({previous:file(marker)?old.previous:state.vencordDir,applied:folder}));
  state.vencordDir=folder;
 }else{
  if(!file(marker))throw Error("Aucune configuration Sparkle à restaurer.");
  if(old.previous==null)delete state.vencordDir;else state.vencordDir=old.previous;
 }
 write(statePath,encode(state));if(!folder)write(marker,null);
}
function discord(client,folder,write){
 const active=join(client.folder,"app.asar"),backup=join(client.folder,"_app.asar");
 if(file(backup)){
  if(io.statSync(active).size>16384||!io.readFileSync(active,"utf8").includes("patcher.js"))throw Error("Une autre modification de Discord est présente. Aucune modification appliquée.");
 }else if(!folder)throw Error("Aucune sauvegarde Discord disponible.");
 else if(io.statSync(active).size<16384)throw Error("Installation Discord modifiée sans sauvegarde. Réinstalle Discord avant de continuer.");
 if(!folder){
  write(active,io.readFileSync(backup));write(backup,null);
  const old=backup+".unpacked",next=active+".unpacked";
  if(io.existsSync(old)&&!io.existsSync(next))io.renameSync(old,next);
  return;
 }
 const temp=join(folder,"sparkle-loader.tmp");
 writeAppAsar(temp,join(folder,"patcher.js"));
 try{
  if(!file(backup))write(backup,io.readFileSync(active));
  write(active,io.readFileSync(temp));
 }finally{io.unlinkSync(temp)}
}
async function change(opts,payload,onProgress,remove=false,check=closed){
 const c=selected(opts?.id),engine=opts?.engine;
 if(!c.installed||c.kind==="sparkle"||c.kind==="yapfast")throw Error("Client incompatible.");
 if(!remove&&!["BDVencord","BetterDiscord"].includes(engine))throw Error("Moteur non pris en charge.");
 if(c.engine==="BetterDiscord"&&(remove||engine!=="BetterDiscord"))throw Error("Utilise l’assistant BetterDiscord pour le désinstaller.");
 if(!remove&&c.kind==="discord"&&engine===c.engine&&check===closed&&(!opts.installPlugin||c.pluginVersion)){
  return updateClient(c,()=>apply(c,engine,opts,payload,d=>onProgress?.({...d,pct:Math.min(96,d.pct)}),false,async client=>{
   if(await processState(client)!=="closed")throw Error("Discord est déjà relancé. Ferme-le et réessaie.");
  }),onProgress);
 }
 return apply(c,engine,opts,payload,onProgress,remove,check);
}
async function apply(c,engine,opts,payload,onProgress,remove,check){
 await check(c);
 const update=(pct,label)=>onProgress?.({pct,label});
 if(!remove&&engine==="BetterDiscord")return betterDiscord(c,opts,payload,update,check);
 if(!remove&&c.engine==="BDVencord"&&opts.installPlugin){
  transaction(write=>addPlugin(c.profile,payload,write));
  return {message:"AutoQuest installé. BDVencord a été conservé."};
 }
 update(5,"Vérification de "+c.flavor);
 const files=remove?null:await packages.engine(engine,c.kind==="vesktop",update);
 await check(c);
 const folder=remove?null:join(c.profile,"Sparkle",c.flavor,engine);
 update(80,"Configuration de "+c.flavor);
 transaction(write=>{
  if(files)for(const [name,bytes] of Object.entries(files))write(join(folder,name),bytes);
  if(!remove&&opts.installPlugin)addPlugin(c.profile,payload,write);
  if(c.kind==="vesktop")vesktop(c,folder,write);else discord(c,folder,write);
 });
 update(100,"Terminé");
 return {message:c.flavor+" · "+(remove?"Configuration restaurée.":engine+" configuré.")+"\nRouvre "+c.flavor+" pour appliquer les changements."};
}
module.exports={scanWindows,addManual,detect,selected,change,readPluginMeta};
