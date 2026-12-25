"use strict";
const path=require("node:path"),fs=require("node:fs"),crypto=require("node:crypto");
const exec=require("node:util").promisify(require("node:child_process").execFile);
const state=require("./recovery").processState;
const defaults=()=>path.join(process.env.LOCALAPPDATA,"Programs","Sparkle");
let disk;
try{disk=require("original-fs")}catch{disk=fs}
// Electron treats ASAR archives as directories. Inspect the on-disk manifest without executing it.
function repairable(target){
 try{
  const resources=path.join(target,"resources"),archive=path.join(resources,"app.asar");
  for(const [dir,entry] of [[target,"resources"],[resources,"app.asar"]]){
   const st=disk.lstatSync(dir);
   if(!st.isDirectory()||st.isSymbolicLink()||disk.readdirSync(dir).join("")!==entry||disk.readdirSync(dir).length!==1)return false;
  }
  return !!versionOf(target);
 }catch{return false}
}
function versionOf(target){
 let fd;
 try{
  const archive=path.join(target,"resources","app.asar");
  const stat=disk.lstatSync(archive);
  if(!stat.isFile()||stat.nlink!==1)return false;
  fd=disk.openSync(archive,"r");
  function read(offset,length){
   if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(length)||length<1||length>4194304||offset+length>stat.size)throw Error("Archive invalide");
   const b=Buffer.alloc(length);
   if(disk.readSync(fd,b,0,length,offset)!==length)throw Error("Archive incomplète");
   return b;
  }
  const prefix=read(0,16),header=JSON.parse(read(16,prefix.readUInt32LE(12)).toString());
  const pkg=header.files["package.json"];
  const meta=JSON.parse(read(8+prefix.readUInt32LE(4)+Number(pkg.offset),pkg.size).toString());
  return meta.name==="sparkle-client"&&meta.main==="dist/js/main.js"&&/^\d+\.\d+\.\d+$/.test(meta.version)?meta.version:null;
 }catch{return false}finally{if(fd!==undefined)disk.closeSync(fd)}
}
function checkDestination(target){
 const st=disk.lstatSync(target,{throwIfNoEntry:false});
 if(!st)return false;
 if(!st.isDirectory()||st.isSymbolicLink())throw Error("Choisis un dossier local.");
 if(!disk.readdirSync(target).length)return false;
 if(!repairable(target))throw Error("Ce dossier contient des fichiers non reconnus. Aucun fichier n’a été remplacé.");
 return true;
}

function compareVersion(a,b){
 const left=a.split(".").map(Number),right=b.split(".").map(Number);
 for(let i=0;i<3;i++)if(left[i]!==right[i])return left[i]-right[i];
 return 0;
}
async function matches(target,manifest){
 if(versionOf(target)!==manifest.version)return false;
 for(const [name,expected] of Object.entries(manifest.files)){
  const file=path.join(target,name);
  if(!disk.lstatSync(file,{throwIfNoEntry:false})?.isFile())return false;
  const hash=crypto.createHash("sha256");
  for await(const part of disk.createReadStream(file))hash.update(part);
  if(hash.digest("hex")!==expected)return false;
 }
 return true;
}
async function install({target,setup,existing,send,expected,manifest,inspect=state,run=exec,open=require("./recovery").reopen}){
 if(!/^[a-z]:\\/i.test(target)||path.resolve(target)!==target||target===path.parse(target).root||/["\r\n]/.test(target))throw Error("Dossier d’installation non valide.");
 const exe=path.join(target,"Sparkle.exe");
 const stat=await fs.promises.lstat(target).catch(e=>{if(e.code!=="ENOENT")throw e});
 if(stat&&(!stat.isDirectory()||stat.isSymbolicLink()))throw Error("Choisis un dossier local.");
 if(existing){
  if(!fs.existsSync(path.join(target,"Uninstall Sparkle.exe"))||fs.existsSync(path.join(target,"Vesktop.exe")))throw Error("Installation partagée ou portable. Choisis une nouvelle installation dans un autre dossier.");
 }else checkDestination(target);
 send({pct:6,label:"Vérification de Sparkle Desktop"});
 const hash=crypto.createHash("sha256"),size=(await fs.promises.stat(setup)).size;
 let read=0,last=6;
 for await(const part of fs.createReadStream(setup)){
  hash.update(part);read+=part.length;
  const pct=6+Math.floor(29*read/size);
  if(pct!==last)send({pct:last=pct,label:"Vérification de Sparkle Desktop"});
 }
 if(hash.digest("hex")!==expected)throw Error("Installeur Sparkle incorrect.");
 const previous=existing&&versionOf(target);
 if(previous&&manifest&&compareVersion(previous,manifest.version)>0)throw Error("Sparkle "+previous+" est plus récent que ce paquet ("+manifest.version+"). Installation annulée.");
 const client={exe,flavor:"Sparkle Desktop"};
 const apply=async()=>{
 if(await inspect({exe})!=="closed")throw Error("Quitte Sparkle Desktop depuis la zone de notification avant de réessayer.");
 let backup;
 if(!existing&&checkDestination(target)){
  send({pct:38,label:"Sauvegarde de la version précédente…"});
  backup=disk.mkdtempSync(path.join(path.dirname(target),"Sparkle-backup-"));
  disk.renameSync(path.join(target,"resources","app.asar"),path.join(backup,"app.asar"));
 }
 try{
 send({pct:40,label:"Installation de Sparkle Desktop…"});
 // NSIS requires /D to be the last argument, unquoted even with spaces.
 const installPackage=()=>run(setup,["/S","/currentuser","/D="+target],{cwd:path.dirname(setup),windowsHide:true,windowsVerbatimArguments:true});
 await installPackage();
 if(manifest){
  send({pct:78,label:"Contrôle de Sparkle Desktop "+manifest.version});
  if(!await matches(target,manifest)){
   if(existing&&previous&&previous===versionOf(target)&&await inspect(client)==="closed"){
    send({pct:85,label:"Ancienne version détectée. Nouvelle tentative…"});
    await installPackage();
   }
   if(!await matches(target,manifest)){
    throw Error("La mise à jour n’a pas été appliquée correctement. Version attendue : "+manifest.version+" · Version détectée : "+(versionOf(target)||"inconnue")+". Dossier : "+target);
   }
  }
 }
 send({pct:93,label:"Vérification des fichiers installés"});
 for(const name of ["Sparkle.exe","Uninstall Sparkle.exe","resources/app.asar","resources/bdvencord/vencordDesktopRenderer.js"]){
  const file=path.join(target,name);
  // Electron's patched fs caches app.asar and holds a Windows handle until exit.
  // Inspect the regular file directly so subsequent updates can rename it.
  if(!disk.lstatSync(file,{throwIfNoEntry:false})?.isFile())throw Error("Installation incomplète. Fichier absent : "+name);
 }
 return {message:"Sparkle Desktop "+(manifest?manifest.version+" ":"")+"est "+(backup?"réinstallé":"installé")+" dans "+target+"."+(backup?"\nSauvegarde : "+backup:"")};
 }catch(error){
  if(backup){
   const dest=path.join(target,"resources","app.asar");
   try{
    disk.mkdirSync(path.dirname(dest),{recursive:true});
    disk.copyFileSync(path.join(backup,"app.asar"),dest,fs.constants.COPYFILE_EXCL);
   }catch{/* Preserve any new files and keep the original backup. */}
   throw Error(error.message+" Sauvegarde : "+backup);
  }
  throw error;
 }
 };
 const progress=d=>send({...d,pct:d.pct<6?36+d.pct:d.pct});
 let result;
 if(existing)result=await require("./recovery").updateClient(client,apply,progress,inspect,open);
 else{
  result=await apply();
  try{await open(client)}catch{result.message+=" Ouvre Sparkle depuis le menu Démarrer."}
 }
 send({pct:100,label:"Sparkle Desktop est prêt"});
 return result;
}
async function registration(){
 const shell=path.join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe");
 const command="$item=Get-ItemProperty -LiteralPath 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\2aee16a6-51a0-5f9d-8919-8ae357e2df52' -ErrorAction Stop; [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); [Console]::Write($item.UninstallString)";
 const {stdout}=await exec(shell,["-NoProfile","-NonInteractive","-Command",command],{windowsHide:true,timeout:10000});
 return stdout.trim();
}
async function uninstall({client,confirmed,send,inspect=state,run=exec,lookup=registration}){
 if(confirmed!==true||client.kind!=="sparkle"||!client.canUninstall)throw Error("Désinstallation non confirmée ou indisponible.");
 const dir=path.dirname(client.exe),file=path.join(dir,"Uninstall Sparkle.exe");
 const registered=/^"([^"]+)"(?:\s+\/currentuser)?$/i.exec(await lookup().catch(()=>""));
 if(!registered||registered[1].toLowerCase()!==file.toLowerCase()||path.basename(client.exe).toLowerCase()!=="sparkle.exe"||
    !fs.lstatSync(file).isFile()||!fs.lstatSync(client.exe).isFile()||!fs.lstatSync(dir).isDirectory()||
    fs.existsSync(path.join(dir,"Vesktop.exe"))||dir===path.parse(dir).root)
  throw Error("Installation Sparkle non reconnue ou partagée. Vérifie les applications installées dans Windows.");
 const status=await inspect(client,true);
 if(!["closed","stopped"].includes(status))throw Error("Impossible de fermer Sparkle Desktop.");
 send({pct:20,label:"Désinstallation de Sparkle Desktop…"});
 await run(file,["/S","/currentuser"],{windowsHide:true,cwd:require("node:os").tmpdir()});
 send({pct:85,label:"Vérification de la désinstallation…"});
 for(let i=0;i<180&&fs.existsSync(client.exe);i++)await new Promise(resolve=>setTimeout(resolve,250));
 if(fs.existsSync(client.exe))throw Error("La suppression de Sparkle Desktop n’a pas pu être confirmée.");
 send({pct:100,label:"Sparkle Desktop désinstallé"});
 return {message:"Ton profil et tes réglages sont conservés pour une prochaine installation."};
}
module.exports={install,defaults,uninstall,repairable,versionOf,compareVersion,matches};