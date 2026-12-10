import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const expected=process.argv[2];
assert.match(expected||"",/^[a-f0-9]{40}$/,"Pass exact approved release SHA");
const batch=JSON.parse(await readFile(new URL("../assets/editorial-cover-source/public-discovery-release-20261210.json",import.meta.url),"utf8"));
const base="https://www.hkfamilyfun.com";
const get=path=>fetch(base+path,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
const health=await get("/api/health");assert.equal(health.status,200);
const h=await health.json();assert.equal(h.ok,true);assert.equal(h.buildSha,expected);assert.equal(h.releaseMode,"public-first");
const art=JSON.parse(await readFile(new URL("../assets/editorial-cover-source/cover-batch04a-20261210.json",import.meta.url),"utf8"));
assert.equal(batch.assets.length,19);assert.equal(art.length,4);
const newArt=JSON.parse(await readFile(new URL("../assets/editorial-cover-source/cover-batch04b-20261210.json",import.meta.url),"utf8"));
assert.equal(newArt.length,4);
const allAssets=[...batch.assets,...art,...newArt];assert.equal(new Set(allAssets.map(a=>a.sha256)).size,27);
for(const a of allAssets){assert.match(a.filename,/^[a-z0-9-]+\.webp$/);const response=await get("/images/ai-event-covers/"+a.filename);assert.equal(response.status,200,a.filename);assert.match(response.headers.get("content-type")||"",/^image\/webp/i);const bytes=Buffer.from(await response.arrayBuffer());assert.equal(bytes.length,a.bytes);assert.equal(createHash("sha256").update(bytes).digest("hex"),a.sha256,a.filename);console.log("PASS canonical cover",a.filename);}
const html=await get("/events");assert.equal(html.status,200);assert.ok(!(await html.text()).includes("圖片完成"),"Internal image metric must not render");
console.log("PASS exact public-first deployment and 27 canonical asset hashes; editorial review still required.");
