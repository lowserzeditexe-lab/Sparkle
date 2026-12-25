const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const installer = require("./clients");


app.setName("Sparkle");
if (process.platform === "win32") app.setAppUserModelId("lowserzeditexe-lab.Sparkle.Installer");

function payloadDir() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "payload")
    : path.join(__dirname, "..", "payload");
}

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 960,
    height: 650,
    resizable: true, minWidth: 520, minHeight: 520,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: "#101010",
    title: "Sparkle",
    icon: path.join(__dirname, "icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname,"ui","index.html"));
  win.on("close",e=>{if(working)e.preventDefault()});
}
let working=false;
app.setPath("userData",path.join(app.getPath("appData"),"SparkleInstaller"));
if(!app.requestSingleInstanceLock()){
 app.quit();
}else{
app.on("second-instance",()=>{
 if(win&&!win.isDestroyed()){
  if(win.isMinimized())win.restore();
  win.show();
  win.focus();
  if(!win.isFocused()){win.flashFrame(true);win.once("focus",()=>win?.flashFrame(false))}
 }
});
app.whenReady().then(()=>{
 const handle=(name,action)=>ipcMain.handle("sparkle:"+name,async(event,opts)=>{
  if(!win || event.sender!==win.webContents || event.senderFrame!==win.webContents.mainFrame)throw Error("Fenêtre invalide.");
  if(working)throw Error("Une opération est déjà en cours.");
  working=true;
  try{return await action(opts)}finally{working=false}
 });
 ipcMain.on("sparkle:minimize",event=>{if(win&&event.sender===win.webContents)win.minimize()});
 const desktop=require("./desktop");
 const manifest=require("./client-hash.json");
 let destination=desktop.defaults();
 handle("destination",async()=>{
  const result=await dialog.showOpenDialog(win,{title:"Choisir le dossier parent de Sparkle",properties:["openDirectory","createDirectory"]});
  if(!result.canceled&&result.filePaths.length)destination=path.join(result.filePaths[0],"Sparkle");
  return {destination,repair:desktop.repairable(destination)};
 });
 ipcMain.handle("sparkle:getInfo",()=>({destination,repair:desktop.repairable(destination),clientVersion:manifest.version,version:app.getVersion(),plugin:installer.readPluginMeta(payloadDir())}));
 const list=()=>installer.detect().map(({profile,folder,...item})=>item);
 ipcMain.handle("sparkle:detect",async event=>{
  if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)throw Error("Fenêtre invalide.");
  await installer.scanWindows();return list();
 });
 handle("browse",async()=>{
  const answer=await dialog.showOpenDialog(win,{title:"Sélectionner le client installé",properties:["openFile"],filters:[{name:"Application Windows",extensions:["exe"]}]});
  if(answer.canceled||!answer.filePaths.length)return null;
  const id=installer.addManual(answer.filePaths[0]);return {id,apps:list()};
 });
 const send=d=>{if(win&&!win.isDestroyed())win.webContents.send("sparkle:progress",d)};
 handle("install",async opts=>{
  if(opts.id!=="new-sparkle"&&installer.selected(opts.id).kind!=="sparkle")return installer.change(opts,payloadDir(),send);
  const existing=opts.id!=="new-sparkle";
  const target=existing?path.dirname(installer.selected(opts.id).exe):destination;
  const result=await desktop.install({target,existing,setup:path.join(payloadDir(),"SparkleSetup.exe"),send,expected:manifest.sha256,manifest});
  installer.addManual(path.join(target,"Sparkle.exe"));
  return result;
 });
 handle("uninstall",opts=>{
  const client=installer.selected(opts.id);
  if(client.kind==="sparkle")return desktop.uninstall({client,confirmed:opts.confirmDesktop,send});
  return installer.change(opts,payloadDir(),send,true);
 });
 createWindow();
 app.on("activate",()=>{if(!BrowserWindow.getAllWindows().length)createWindow()});
});
app.on("window-all-closed",()=>app.quit());
}

