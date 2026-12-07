// Release must never compile or expose the rejected vector artwork.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createHash} from "node:crypto";
import sharp from "sharp";
const manifest=JSON.parse(await readFile("assets/editorial-cover-source/manifest.json","utf8"));
assert.equal(manifest.length,71);
assert.equal(new Set(manifest.map(x=>x.eventId)).size,71);
const candidates=manifest.filter(x=>x.visualStatus==="photorealistic_ai_candidate");
assert.equal(candidates.length,10);
assert.ok(manifest.filter(x=>x.visualStatus!=="photorealistic_ai_candidate").every(x=>x.visualStatus==="vector_rejected"&&x.review==="private_pending"));
for(const e of candidates){
 assert.ok(!e.source && /^\/images\/ai-event-covers\/[a-z-]+\.webp$/.test(e.cover));
 const bytes=await readFile(resolve(process.cwd(),"public"+e.cover));
 const meta=await sharp(bytes).metadata();
 assert.ok(meta.format==="webp"&&meta.width>=480&&meta.height>=250,e.cover);
 if(e.sha256)assert.equal(createHash("sha256").update(bytes).digest("hex"),e.sha256,e.cover);
 console.log("PASS photorealistic candidate bytes",e.cover);
}
console.log("HOLD 61 rejected-vector event mappings; no vector artwork compiled");
