const assert=require("node:assert/strict");
const {updateClient}=require("../app/recovery");
const c={flavor:"Discord"};
async function scenario(active,fail=false,noLaunch=false){
 const calls=[];
 const probe=async(client,close)=>{
  assert.equal(client,c);
  if(close){calls.push("close");return "stopped"}
  return active?"running":"closed";
 };
 const open=async client=>{
  assert.equal(client,c);
  calls.push("reopen");
  if(noLaunch)throw Error("launch failed");
 };
 const task=updateClient(c,async()=>{
  calls.push("update");
  if(fail)throw Error("update failed");
  return {message:"OK"};
 },null,probe,open);
 if(fail)await assert.rejects(task,/update failed/);
 else if(noLaunch)assert.match((await task).message,/manuellement/);
 else await task;
 assert.deepEqual(calls,active?["close","update","reopen"]:["update"]);
}
(async()=>{
 await scenario(false);
 await scenario(true);
 await scenario(true,true);
 await scenario(true,false,true);
 await scenario(false,true);
 console.log("PASS update lifecycle");
})().catch(err=>{console.error(err);process.exitCode=1});
