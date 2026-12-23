const assert=require("node:assert/strict"),Plugin=require("../AutoQuest.plugin.js");
const React=require("react");
let saved={maxConcurrent:4,questOrder:"claim"},writes=0,starts=0,stops=0,pumps=0;
global.BdApi={React:{...React,useEffect:()=>{},useReducer:()=>[0,()=>{}]},Data:{load:()=>saved,save:(_,key,v)=>{assert.equal(key,"settings");saved={...v};writes++}}};
const p=new Plugin();p.getLocale=()=>"fr";p.startAutoComplete=()=>starts++;p.stopAutoComplete=()=>stops++;p._pump=()=>pumps++;
const grouped=()=>p.getSettingsPanel().type().props.children[2].props.children;
const group=grouped().find(r=>r.type==="details");
assert.equal(group.props.children[1].props.children.length,4);
const render=()=>grouped().filter(r=>r.key!=="theme").flatMap(r=>r.type==="details"?r.props.children[1].props.children:[r]);
const rows=render(),field=id=>rows.find(r=>r.key===id).props.children[1];
assert.equal(rows.length,12);
for(const [id,value,count] of [["maxConcurrent",4,10],["questOrder","claim",3]]){
    assert.equal(field(id).type,"select");
    assert.equal(field(id).props.value,value);
    assert.equal(field(id).props.children.length,count);
    assert.ok(field(id).props["aria-label"]);
}
const choose=(id,value)=>field(id).props.onChange({currentTarget:{value,checked:value}});
p._running=true;
choose("maxConcurrent","7");assert.equal(saved.maxConcurrent,7);assert.equal(pumps,1);
choose("questOrder","discord");assert.equal(saved.questOrder,"discord");
choose("autoComplete",true);choose("autoComplete",true);
assert.equal(starts,1);assert.equal(writes,3);choose("autoComplete",false);assert.equal(stops,1);
assert.equal(field("hideAds").props.checked,true);choose("hideAds",false);choose("hideXbox",true);choose("hideClaimed",true);choose("hideUnsupported",true);choose("notifications",false);choose("autoUpdate",false);
p._setPreference("theme","scarlet");p._setPreference("theme","invalid");choose("companion",false);
choose("cursor",false);choose("animated",false);choose("animated",true);choose("cursor","invalid");
assert.deepEqual(saved,{cursor:false,animated:true,theme:"scarlet",colors:["scarlet"],fade:true,animateFade:true,directional:true,duration:2,direction:90,companion:false,maxConcurrent:7,questOrder:"discord",hideXbox:true,hideClaimed:true,hideUnsupported:true,hideAds:false,notifications:false,autoComplete:false,autoUpdate:false});
choose("questOrder","invalid");assert.equal(saved.questOrder,"discord");
assert.equal(render()[1].props.children[1].props.value,7);
p.loadSettings();assert.equal(p.settings.cursor,false);assert.equal(p.settings.animated,true);
for(const motion of ["on","off"]){
    saved={motion};p.loadSettings();
    assert.equal(p.settings.cursor,motion==="on");assert.equal(p.settings.animated,motion==="on");
}
saved={theme:"amethyst"};p.loadSettings();assert.deepEqual(p.settings.colors,["amethyst"]);
p._setPreference("colors",["lapis","amethyst","lapis","bad"]);p._setPreference("animateFade",false);p._setPreference("direction",315);p._setPreference("duration",.5);
p._setPreference("colors",[]);p._setPreference("duration",9);p._setPreference("direction",40);
p.loadSettings();assert.deepEqual(p.settings.colors,["lapis","amethyst"]);assert.equal(p.settings.duration,.5);assert.equal(p.settings.direction,315);assert.equal(p.settings.animateFade,false);
console.log("PASS settings, palettes, transitions, persistence and scheduler");
