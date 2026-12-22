const {JSDOM}=require("jsdom"),assert=require("node:assert/strict");
const {window}=new JSDOM('<div class="toolbar_x"><button aria-label="Inbox"></button></div><main><section><div class="hero"><h1>Nouveauté : les Discord Orbs</h1><button>Explorer la boutique d’Orbs</button></div><header><h2>Quêtes disponibles</h2><button>Filtre</button></header><article><h3>QUÊTE : Test</h3><button>Jouer</button><button>Accepter la quête</button></article><article data-quest-id="2"><button>Commencer la quête</button></article></section></main>',{url:"https://discord.com/quests"});
Object.assign(global,{window,document:window.document,location:window.location,MutationObserver:window.MutationObserver});
global.BdApi={Data:{save(){}},React:require("react"),ReactDOM:require("react-dom/client"),Webpack:{getStore:()=>({locale:"fr"})},DOM:{removeStyle(){}},Patcher:{unpatchAll(){}},UI:{showToast(){}}};
const P=require("../AutoQuest.plugin.js"),p=new P(),wait=()=>new Promise(r=>setTimeout(r,370));
const q=id=>({id,config:{messages:{questName:id==="1"?"Test":"Other"},taskConfig:{tasks:{WATCH_VIDEO:{target:10}}}},userStatus:{enrolledAt:1}});
const qs=new Map([["1",q("1")],["2",q("2")]]);
p.modules.QuestsStore={quests:qs};p._running=true;p._fetchOrbsFromAPI=async()=>40;

const grid=document.createElement("div");
grid.style.display="grid";document.querySelector("main section").append(grid);
for(const el of document.querySelectorAll("article"))grid.append(el);
qs.get("1").userStatus.claimedAt=1;qs.get("2").userStatus.completedAt=1;
for(const id of ["3","4"]){
 const article=document.createElement("article");article.dataset.questId=id;article.innerHTML="<button>Jouer</button>";grid.append(article);qs.set(id,q(id));
}
const ranks=()=>Array.from(grid.children,el=>Number(el.dataset.aqOrder||0));
const list=()=>p._displayOrder().map(q=>q.id).join("");
(async()=>{
p._watchPage();await wait();
assert.deepEqual(ranks(),[0,-1,-2,-2]);assert.equal(list(),"3421");
document.querySelector(".aq-gear").click();await wait();
const select=document.querySelector(".aq-sort");
const set=async value=>{select.value=value;select.dispatchEvent(new window.Event("change",{bubbles:true}));await wait()};
await set("claim");assert.equal(list(),"2341");assert.deepEqual(ranks(),[0,-2,-1,-1]);
qs.get("3").userStatus.completedAt=1;p._refresh();await wait();assert.deepEqual(ranks(),[0,-2,-2,-1]);
qs.get("2").userStatus.claimedAt=1;p._refresh();await wait();assert.deepEqual(ranks(),[0,0,-2,-1]);
await set("discord");assert.equal(list(),"1234");assert(!grid.querySelector("[data-aq-order]"));
await set("todo");assert.equal(list(),"4312");
assert.deepEqual(ranks(),[0,0,-1,-2]);p._unmountPage();assert(!grid.querySelector("[data-aq-order]"));
console.log("PASS priority modes, live status, stability and cleanup");
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>p.stop());
