"use strict";
const https=require("node:https"),crypto=require("node:crypto");
const repositories=new Map([
 ["BetterDiscord","BetterDiscord/Installer"],["BDVencord","TheLazySquid/BDVencord"]
]);
function fetchBytes(url,hops=0){
 return new Promise((resolve,reject)=>{
  const u=new URL(url);
  if(u.protocol!=="https:"||!["github.com","api.github.com","release-assets.githubusercontent.com","objects.githubusercontent.com"].includes(u.hostname)||hops>6)throw Error("Adresse de téléchargement refusée.");
  const req=https.get(u,{headers:{"User-Agent":"Sparkle-Windows/1.2"}},res=>{
   if(res.statusCode>=300&&res.statusCode<400&&res.headers.location){
    res.resume();return resolve(fetchBytes(res.headers.location,hops+1));
   }
   if(res.statusCode!==200){res.resume();return reject(Error("GitHub · HTTP "+res.statusCode))}
   const chunks=[];let total=0;
   res.on("data",b=>{total+=b.length;if(total>300*1024*1024)res.destroy(Error("Fichier trop volumineux."));else chunks.push(b)});
   res.on("error",reject);res.on("end",()=>resolve(Buffer.concat(chunks)));
  });
  req.setTimeout(45000,()=>req.destroy(Error("Délai de téléchargement dépassé.")));req.on("error",reject);
 });
}
async function release(name){
 const repo=repositories.get(name);
 if(!repo)throw Error("Source inconnue.");
 const tag=name==="BDVencord"?"tags/devbuild":"latest";
 const meta=JSON.parse(await fetchBytes("https://api.github.com/repos/"+repo+"/releases/"+tag));
 return meta.assets;
}
async function download(asset){
 if(!asset||!asset.digest?.startsWith("sha256:"))throw Error("Empreinte GitHub indisponible.");
 const bytes=await fetchBytes(asset.browser_download_url);
 if(!bytes.length||bytes.length!==asset.size||"sha256:"+crypto.createHash("sha256").update(bytes).digest("hex")!==asset.digest)throw Error("Vérification du téléchargement échouée. Réessaie.");
 return bytes;
}
async function engine(name,desktop,progress){
 if(name!=="BDVencord")throw Error("Moteur non pris en charge.");
 const names=desktop?["vencordDesktopMain.js","vencordDesktopPreload.js","vencordDesktopRenderer.js","vencordDesktopRenderer.css"]:["patcher.js","preload.js","renderer.js","renderer.css"];
 const assets=await release(name);
 const files={"package.json":Buffer.from("{}")};
 for(const file of names){
  progress(Math.round(12+60*names.indexOf(file)/names.length),name+" · "+file);
  files[file]=await download(assets.find(a=>a.name===file));
 }
 return files;
}
async function installBetterDiscord(beforeOpen){
 const assets=await release("BetterDiscord");
 const exe=await download(assets.find(a=>a.name==="BetterDiscord-Installer-Windows.exe"));
 const fs=require("node:fs"),path=require("node:path");
 const temp=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"Sparkle-BD-"));
 const file=path.join(temp,"BetterDiscord-Installer-Windows.exe");
 try{
  fs.writeFileSync(file,exe,{flag:"wx"});
  beforeOpen();
  const run=require("node:util").promisify(require("node:child_process").execFile);
  await run(file,[],{cwd:temp});
 }finally{
  try{fs.unlinkSync(file);fs.rmdirSync(temp)}catch{}
 }
}
module.exports={engine,release,installBetterDiscord};


