const fs = require("node:fs");
const assert = require("node:assert/strict");
const name = "AutoQuest.plugin.js";
const data = fs.readFileSync(name);
const version = data.toString().match(/@version (\d+\.\d+\.\d+)\s/)[1];
assert.equal(typeof require("./"+name),"function");
assert(data.toString().includes('version: "' + version + '"'));
assert(fs.readFileSync("Cargo.toml","utf8").includes('version = "' + version + '"'));
// Sparkle and its plugins have independent release versions.
if (process.env.AUTOQUEST_VERSION) assert.equal(process.env.AUTOQUEST_VERSION,version);
const hash = require("node:crypto").createHash("sha256").update(data).digest("hex");
fs.writeFileSync("SHA256SUMS",hash+"  "+name+"\n");
console.log("AutoQuest v"+version,hash);
