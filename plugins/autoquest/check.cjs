const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
process.chdir(__dirname);
const script = fs.readFileSync("AutoQuest.plugin.js", "utf8");
const bytes = Buffer.from(script.match(/atob\("([A-Za-z0-9+/=]+)"\)/)[1],"base64");
const api = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
assert.equal(new (require("./AutoQuest.plugin.js"))().engine, "Rust/WASM");
for(let mask=0;mask<1024;mask++) {
    for(let started=0;started<1024;started++) {
        const bits = (mask & started) || mask;
        assert.equal(api.preferred(mask,started),bits?Math.log2(bits & -bits):32);
    }
}
for(let n=0;n<16;n++) {
    assert.equal(api.classify(!!(n&1),!!(n&2),!!(n&4),!!(n&8)),n&8?4:n&4?2:!(n&1)?3:n&2?0:1);
}
for (const n of [0,1,-1,0.5,NaN,Infinity,Number.MAX_SAFE_INTEGER,2**53])
    assert.equal(!!api.valid_orbs(n),Number.isSafeInteger(n)&&n>=0);
assert.equal(api.percentage(50,0),0);
assert.equal(api.percentage(110,100),100);
assert.equal(api.percentage(-1,4),0);
assert.equal(api.percentage(3,4),75);
assert.equal(api.capacity(NaN),3);
assert.equal(api.capacity(50),10);
assert.equal(api.capacity(-1),1);
assert.equal(api.retry_ms(0.0001,0),1001);
assert.equal(api.retry_ms(0,999),901000);
console.log("PASS Rust exports");
for(const mode of ["Rust/WASM","JavaScript"]) {
    for (const test of ["settings","test","limit","batch","claims","xbox"]) {
        const prefix = mode==="JavaScript" ? "global.WebAssembly = undefined;" : "";
        execFileSync(process.execPath, ["-e", prefix + 'require("./tests/'+test+'.cjs")'],{stdio:"inherit"});
    }
    console.log("PASS",mode);
}
