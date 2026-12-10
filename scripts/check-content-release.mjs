import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const batch=JSON.parse(await readFile(new URL("../assets/editorial-cover-source/content-release-batch-20261210.json",import.meta.url),"utf8"));
const base="https://www.hkfamilyfun.com";
assert.equal(batch.canonical_origin,base);
assert.equal(batch.assets.length,10);
assert.equal(new Set(batch.assets.map(a=>a.sha256)).size,10);
const health=await fetch(base+"/api/health",{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
assert.equal(health.status,200);
const h=await health.json();
assert.equal(h.ok,true);
assert.equal(h.buildSha,batch.candidate,"Do not associate new images until the exact content release is deployed");
assert.equal(h.releaseMode,batch.release_mode,"Do not change the current public-first mode");
for(const asset of batch.assets){
 assert.match(asset.filename,/^[a-z0-9-]+\.webp$/);
 assert.match(asset.sha256,/^[a-f0-9]{64}$/);
 const response=await fetch(base+"/images/ai-event-covers/"+asset.filename,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
 assert.equal(response.status,200,asset.filename);
 assert.match(response.headers.get("content-type")||"",/^image\/webp/i,asset.filename);
 const buf=Buffer.from(await response.arrayBuffer());
 assert.equal(buf.length,asset.bytes,asset.filename);
 assert.equal(buf.toString("ascii",0,4),"RIFF");
 assert.equal(buf.toString("ascii",8,12),"WEBP");
 assert.equal(createHash("sha256").update(buf).digest("hex"),asset.sha256,asset.filename);
 console.log("PASS canonical cover",asset.filename,asset.bytes);
}
console.log("PASS exact content-only deployment; 10 verified image bytes. Editorial approvals remain separate.");
