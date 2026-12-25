"use strict";
const path = require("node:path");
const exec = require("node:util").promisify(require("node:child_process").execFile);
const {spawn} = require("node:child_process");

// Only touch the selected executable in this Windows session. Never match by name alone.
async function processState(client, close=false) {
  const script = `
    $ErrorActionPreference="Stop"
    $session=(Get-Process -Id $PID).SessionId
    $name=[IO.Path]::GetFileNameWithoutExtension($env:SPARKLE_CLIENT)
    function Get-SparkleClient {
      [Diagnostics.Process]::GetProcessesByName($name) | Where-Object {
        $_.SessionId -eq $session -and $_.MainModule.FileName -eq $env:SPARKLE_CLIENT
      }
    }
    $targets=@(Get-SparkleClient)
    if (!$targets.Count) { "closed"; exit 0 }
    if ($env:SPARKLE_CLOSE -ne 'yes') { "running"; exit 0 }
    foreach ($p in $targets) {
      if (!$p.HasExited -and $p.MainWindowHandle -ne 0) { [void]$p.CloseMainWindow() }
    }
    $deadline=[DateTime]::UtcNow.AddSeconds(3)
    while ((Get-SparkleClient) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 200 }
    # Discord often minimizes to the notification area on window close.
    foreach ($p in $targets) {
      if (!$p.HasExited -and $p.MainModule.FileName -eq $env:SPARKLE_CLIENT) {
        try { $p.Kill() } catch { if (!$p.HasExited) { throw } }
      }
    }
    $deadline=[DateTime]::UtcNow.AddSeconds(5)
    while (Get-SparkleClient) {
      if ([DateTime]::UtcNow -ge $deadline) { "busy"; exit 0 }
      Start-Sleep -Milliseconds 200
    }
    "stopped"
  `;
  const {stdout}=await exec(path.join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe"),
    ["-NoLogo","-NoProfile","-NonInteractive","-Command",script],
    {windowsHide:true,timeout:18000,env:{...process.env,SPARKLE_CLIENT:client.exe,SPARKLE_CLOSE:close?"yes":"no"}});
  const state=stdout.trim();
  if(!["running","closed","stopped","busy"].includes(state))throw Error("État du client inconnu.");
  return state;
}

async function reopen(client) {
  if(await processState(client)==="running")return;
  await new Promise((resolve,reject)=>{
    const child=spawn(client.exe,[],{cwd:path.dirname(client.exe),detached:true,stdio:"ignore"});
    child.once("error",reject);
    child.once("spawn",()=>{child.unref();resolve()});
  });
}

async function updateClient(client,work,send,state=processState,open=reopen) {
  const name=client.flavor;
  send?.({pct:1,label:"Vérification de "+name});
  const active=await state(client)==="running";
  if(!active)return work();
  send?.({pct:3,label:"Fermeture de "+name+"…"});
  let result,error;
  try {
    const status=await state(client,true);
    if(status!=="stopped"&&status!=="closed")throw Error("Ferme "+name+" depuis la zone de notification, puis réessaie.");
    result=await work();
  } catch(e) { error=e }
  send?.({pct:98,label:"Redémarrage de "+name+"…"});
  try {
    await open(client);
  } catch {
    const instruction="Relance "+name+" manuellement.";
    if(error)throw Error(error.message+" "+instruction);
    return {message:result.message.split("\nRouvre ")[0]+" "+instruction};
  }
  if(error)throw error;
  send?.({pct:100,label:"Terminé"});
  return {message:result.message.split("\nRouvre ")[0].replace(" Recharge Discord si nécessaire.","")+" Redémarrage de "+name+" demandé."};
}
module.exports={processState,updateClient,reopen};
