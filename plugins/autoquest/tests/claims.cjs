const P=require("../AutoQuest.plugin.js"),assert=require("node:assert/strict");
const p=new P();p._running=true;p._sleep=async()=>{};p.getLocale=()=>"fr";
let n=0, read=0, result, events={}, state=[],i=0,root,dispose,change,cleaned=false;
global.Vencord={Webpack:{Common:{RestAPI:{get:async({url})=>{read++;return url==="/quests/@me"?{body:{quests:[{id:"1",user_status:{claimed_at:"today"}}]}}:{body:{balance:"1240"}}},post:async({url,body})=>{assert.equal(body.platform,0);n++;return result}}}}};
global.BdApi={UI:{showToast(){}},React:{createElement:(type,props,...kids)=>({type,props,kids}),useState(x){let k=i++;state[k]=typeof x==="function"?x():x;return [state[k],v=>state[k]=v]},useReducer:()=>[0,()=>{}],useEffect:fn=>dispose=fn()},ReactDOM:{createRoot:()=>({render:e=>{root=e.type}})}};
p.modules={QuestsStore:{quests:new Map()},VirtualCurrencyStore:{addChangeListener:fn=>change=fn,removeChangeListener:fn=>cleaned=change===fn},FluxDispatcher:{subscribe:(key,fn)=>events[key]=fn,unsubscribe:k=>delete events[k]}};
(async()=>{
assert.equal(p._findDiscordAPI(),Vencord.Webpack.Common.RestAPI);
result={status:204};await p._requestClaim("1",0);assert.equal(n,1);
result={body:{quest_user_status:{claimed_at:"today"}}};await p._requestClaim("2",0);assert.equal(n,2);
result={body:{errors:[{code:54321,message:"Refus test"}]},status:200};
await assert.rejects(p._requestClaim("3",0),err=>p._claimProblem(err).includes("54321 · Refus test"));assert.equal(n,3);
console.log("PASS claims, no duplicate POST");
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>dispose?.());
