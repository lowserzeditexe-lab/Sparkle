const fs = require("node:fs");
const path = require("node:path");
const name = "AutoQuest.plugin.js";
const built = path.join(__dirname, name);
const bundled = path.join(__dirname, "../../windows/payload", name);

if (process.argv[2] === "--write") fs.copyFileSync(built, bundled);
if (!fs.readFileSync(built).equals(fs.readFileSync(bundled))) {
    throw Error("Le plugin compilé diffère du fichier embarqué dans Sparkle.");
}
console.log("AutoQuest et le plugin embarqué dans Sparkle sont identiques.");
