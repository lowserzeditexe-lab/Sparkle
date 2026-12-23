const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
process.chdir(__dirname);
const target = "wasm32-unknown-unknown";
execFileSync("cargo", ["build", "--release", "--locked", "--target", target], {stdio:"inherit"});
const bytes = fs.readFileSync(path.join("target",target,"release","autoquest_core.wasm"));
const wasm = new WebAssembly.Module(bytes);
if (WebAssembly.Module.imports(wasm).length || new WebAssembly.Instance(wasm).exports.abi() !== 1)
    throw Error("Unexpected core ABI");
const ui = file => fs.readFileSync(path.join("ui", file));
const theme = (ui("theme.css").toString()+"\n"+ui("companion.css").toString()+"\n"+ui("fade.css").toString()).replace("__FONT__", ui("instrument-sans-latin-wght-normal.woff2").toString("base64"));
const js = fs.readFileSync("host.js","utf8")
    .replace("/* AQ_THEME */",()=>theme)
    .replace("/* AQ_MOTION */",()=>ui("themes.js").toString()+"\n"+ui("contours.js").toString())
    .concat("\n/* Instrument Sans\n"+ui("LICENSE").toString()+"\n*/\n");
if(js.split("__CORE_BASE64__").length !== 2) throw Error("Invalid template");
fs.writeFileSync("AutoQuest.plugin.js",js.replace("__CORE_BASE64__",bytes.toString("base64")));
console.log("Built AutoQuest.plugin.js with",bytes.length,"bytes of WebAssembly");
