const assert=require("node:assert/strict"),Plugin=require("../AutoQuest.plugin.js");
const p=new Plugin(), msgs=[], calls=[], tick=()=>new Promise(r=>setImmediate(r));
const h=(type,props,...kids)=>({type,props,kids});
let view, states=[],index=0,cleanup;
global.BdApi={UI:{showToast:m=>msgs.push(m)},Webpack:{getStore:()=>({locale:"fr"})},React:{
 createElement:h,useState(x){const i=index++; if(!(i in states))states[i]=typeof x==="function"?x():x;return [states[i],v=>states[i]=typeof v==="function"?v(states[i]):v]},
 useReducer:()=>[0,()=>{}],useEffect:fn=>{if(!cleanup)cleanup=fn()}
},ReactDOM:{createRoot:()=>({render:e=>{view=e.type}})}};
const q=(id,t,status={},platforms=[0])=>({id,config:{taskConfigV2:{tasks:{[t]:{target:5}}},rewardsConfig:{platforms}},userStatus:{enrolledAt:1,...status}});
const a=q("a","ACHIEVEMENT_IN_ACTIVITY"),x=q("x","PLAY_ON_XBOX"),c=q("c","WATCH_VIDEO",{completed_at:123}),d=q("d","WATCH_VIDEO",{completedAt:1},[1,4]);
c.config.expiresAt=1;c.config.rewardsConfig.rewardsExpireAt=Date.now()+100000;
const map=new Map([a,x,c,d].map(v=>[v.id,v]));
p.modules={QuestsStore:{quests:map},VirtualCurrencyStore:{getCurrentBalance:()=>({balance:"345"})}};
p._running=true;p._apiGet=async()=>({body:{balance:0}});
p._apiPost=async(url,data)=>{calls.push({url,data});return {body:url.endsWith('/console/start')?{started:true}:{claimed_at:10}}};
(async()=>{

p.renderPage({});assert(view);view();await tick();index=0;let ui=JSON.stringify(view());assert(ui.includes("Réclamer 1"));const actions=JSON.stringify(p.getAllDisplayQuests().map(q=>p._cardAction(h,q)));assert(actions.includes("Réclamer · PC"));assert(actions.includes("Suivre"));assert(!ui.includes("aq-wallet"));
p._enqueue([a,x,x]);await tick();assert.deepEqual(calls.map(c=>c.url),["/quests/x/console/start"]);assert.equal(p._tracking.size,2);p._clearConsoleWatch();calls.length=0;
a.userStatus.completedAt=1;assert.equal(p.getAllDisplayQuests().find(v=>v.id==="a")._status,"claimable");
await Promise.all([p._claimRewards([a,c,d]),p._claimRewards([a])]);assert.equal(calls.length,2);assert.equal(p._claimedLocal.size,2);
await p._claimRewards([d],4);assert.equal(calls.at(-1).data.platform,4);
const bad=q("bad","WATCH_VIDEO",{completedAt:1});map.set("bad",bad);p._apiPost=async()=>{throw {body:{captcha_key:1}}};await p._claimRewards([bad]);assert(msgs.at(-1).includes("captcha"));assert(!p._claimedLocal.has("bad"));assert.equal(p._claiming.size,0);
cleanup();cleanup=null;
let release=[];p.completeQuest=()=>new Promise(r=>release.push(r));p.settings.maxConcurrent=2;
const group=["PLAY_ON_DESKTOP","PLAY_ON_DESKTOP_V2","WATCH_VIDEO","PLAY_ACTIVITY"].map((t,i)=>q(i,t));group.forEach(v=>map.set(v.id,v));
p._enqueue(group);p._enqueue(group);assert.deepEqual([...p.activeJobs.keys()],[0,2]);assert.equal(p._queue.length,2);
release[0]();await tick();assert.deepEqual([...p.activeJobs.keys()],[2,1]);release[1]();await tick();assert.equal(p.activeJobs.size,2);release.forEach(f=>f());await tick();assert.equal(p.activeJobs.size,0);
console.log("PASS banner, tracking, rewards, captcha, concurrency");
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>cleanup?.());
