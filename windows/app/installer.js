"use strict";
const fs=require("fs");
let ofs;try{ofs=require("original-fs")}catch{ofs=fs}
const path=require("path"),PLUGIN_NAME="AutoQuest.plugin.js";
function writeAppAsar(outFile, patcherPath) {
  const indexJs = "require(" + JSON.stringify(patcherPath) + ")";
  const packageJson = '{\n\t"name": "discord",\n\t"main": "index.js"\n}';
  const indexBytes = Buffer.byteLength(indexJs, "utf8");
  const pkgBytes = Buffer.byteLength(packageJson, "utf8");

  const header = {
    files: {
      "index.js": { size: indexBytes, offset: "0" },
      "package.json": { size: pkgBytes, offset: String(indexBytes) },
    },
  };
  let headerString = JSON.stringify(header);
  const headerStringSize = Buffer.byteLength(headerString, "utf8");
  const dataSize = 4;
  const alignedSize = (headerStringSize + dataSize - 1) & ~(dataSize - 1);
  const headerSize = alignedSize + 8;
  const headerObjectSize = alignedSize + dataSize;
  const diff = alignedSize - headerStringSize;
  if (diff > 0) headerString += "0".repeat(diff);

  const prefix = Buffer.alloc(16);
  prefix.writeUInt32LE(dataSize, 0);
  prefix.writeUInt32LE(headerSize, 4);
  prefix.writeUInt32LE(headerObjectSize, 8);
  prefix.writeUInt32LE(headerStringSize, 12);

  ofs.writeFileSync(outFile, Buffer.concat([
    prefix,
    Buffer.from(headerString, "utf8"),
    Buffer.from(indexJs + packageJson, "utf8"),
  ]));
}

function readPluginMeta(payloadDir) {
  const meta = { name: "AutoQuest", author: "999none", version: "inconnue", description: "" };
  try {
    const head = fs.readFileSync(path.join(payloadDir, PLUGIN_NAME), "utf8").slice(0, 2000);
    for (const key of ["name", "author", "description", "version"]) {
      const m = head.match(new RegExp("@" + key + "\\s+(.+)"));
      if (m) meta[key] = m[1].trim();
    }
  } catch (_) {}
  return meta;
}

module.exports={readPluginMeta,writeAppAsar};
