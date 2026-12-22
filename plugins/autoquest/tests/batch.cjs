const P=require("../AutoQuest.plugin.js"),assert=require("node:assert/strict");
const p=new P();p._running=true;p._sleep=async()=>{};p.getLocale=()=>"fr";
let n=0, read=0, result, events={}, state=[],i=0,root,dispose,change,cleaned=false;
global.Vencord={Webpack:{Common:{RestAPI:{get:async({url})=>{read++;return url==="/quests/@me"?{body:{quests:[{id:"1",user_status:{claimed_at:"today"}}]}}:{body:{balance:"1240"}}},post:async({url,body})=>{assert.equal(body.platform,0);n++;return result}}}}};
global.BdApi={UI:{showToast(){}},React:{createElement:(type,props,...kids)=>({type,props,kids}),useState(x){let k=i++;state[k]=typeof x==="function"?x():x;return [state[k],v=>state[k]=v]},useReducer:()=>[0,()=>{}],useEffect:fn=>dispose=fn()},ReactDOM:{createRoot:()=>({render:e=>{root=e.type}})}};
p.modules={QuestsStore:{quests:new Map()},VirtualCurrencyStore:{addChangeListener:fn=>change=fn,removeChangeListener:fn=>cleaned=change===fn},FluxDispatcher:{subscribe:(key,fn)=>events[key]=fn,unsubscribe:k=>delete events[k]}};
(async()=>{
let history=[];
const quests=[1,2,3,4,5].map(id=>({id,config:{},userStatus:{completedAt:1}}));
quests.forEach(q=>p.modules.QuestsStore.quests.set(q.id,q));
p._requestClaim=async id=>{history.push(id);if(id===4)throw {body:{captcha_key:true}}};
await p._claimRewards(quests);
assert.deepEqual(history,[1,2,3,4]);assert.equal(p._claimedLocal.size,3);assert.match(p._claimNotice,/captcha/);
console.log("PASS batch");
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>dispose?.());
