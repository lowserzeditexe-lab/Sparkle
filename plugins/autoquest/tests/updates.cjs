const assert=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto");
const Plugin=require("../AutoQuest.plugin.js");
const current=fs.readFileSync(path.join(__dirname,"../AutoQuest.plugin.js"),"utf8");
const version=current.match(/@version (\d+\.\d+\.\d+)/)[1];
const next=version.split(".").map(Number);next[2]++;
const newer=current.replaceAll(version,next.join("."));
const folder=fs.mkdtempSync(path.join(os.tmpdir(),"aq-test-"));
const dest=path.join(folder,"AutoQuest.plugin.js");
const url="https://github.com/lowserzeditexe-lab/Sparkle/releases/download/v1.2.3/AutoQuest.plugin.js";
let code=current,requests=0,override={},notice,toast;
global.BdApi={
 Plugins:{folder},
 UI:{showToast:t=>toast=t,showNotice:(text,options)=>{notice=options.buttons[0];return ()=>notice=null}},
 Net:{fetch:async address=>{
  requests++;
  if(address===url)return new Response(code);
  assert.equal(address,"https://api.github.com/repos/lowserzeditexe-lab/Sparkle/releases/latest");
  return Response.json({tag_name:"v1.2.3",assets:[{name:"AutoQuest.plugin.js",browser_download_url:url,
    digest:"sha256:"+crypto.createHash("sha256").update(code).digest("hex"),size:Buffer.byteLength(code),...override}]});
 }}
};
(async()=>{
 const p=new Plugin();p.getLocale=()=>"fr";p._running=true;
 fs.writeFileSync(dest,current);
 p.settings.autoUpdate=false;
 await p.checkForUpdates();assert.equal(requests,0);
 await p.checkForUpdates(true);assert.match(toast,/à jour/);
 code=current.replace(version,"1.0.0");
 assert.equal(await p._fetchCandidate(),null);
 code=newer;
 for(const invalid of [{digest:"sha256:"+"0".repeat(64)},{browser_download_url:"https://example.org/plugin"},{size:101}]){
  override=invalid;await assert.rejects(p._fetchCandidate());
 }
 override={};
 code=newer.replace("@name AutoQuest","@name WrongPlugin");await assert.rejects(p._fetchCandidate());
 code=newer;
 p.settings.autoUpdate=true;
 const stopped=p.checkForUpdates();p._clearUpdate();await stopped;
 assert(!notice);
 requests=0;
 await Promise.all([p.checkForUpdates(),p.checkForUpdates()]);
 assert.equal(requests,2);assert(notice);
 assert.equal(fs.readFileSync(dest,"utf8"),current);
 const oldRename=fs.renameSync;
 fs.renameSync=()=>{throw Error("simulated locked file")};
 try{notice.onClick()}finally{fs.renameSync=oldRename}
 assert.equal(fs.readFileSync(dest,"utf8"),current);
 assert(!fs.readdirSync(folder).some(n=>n.endsWith(".tmp")));
 notice.onClick();
 assert.equal(fs.readFileSync(dest+".bak","utf8"),current);
 assert.equal(fs.readFileSync(dest,"utf8"),newer);
 assert(!notice);
 console.log("PASS update lifecycle, digest, version, cancellation, backup and failed writes");
})().finally(()=>{for(const f of [dest,dest+".bak"])if(fs.existsSync(f))fs.unlinkSync(f);fs.rmdirSync(folder)})
.catch(e=>{console.error(e);process.exitCode=1});
