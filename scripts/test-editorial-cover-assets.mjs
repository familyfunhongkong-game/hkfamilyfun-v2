import { readPublicSearchPages } from "./read-public-search-pages.mjs";
import assert from "node:assert/strict";
import {readFile,mkdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import sharp from "sharp";
const base="http://127.0.0.1:3001";
const manifest=JSON.parse(await readFile("assets/editorial-cover-source/manifest.json","utf8"));
const all=await readPublicSearchPages(async query => {
  const response = await fetch(base + "/api/public/events/search" + query);
  assert.equal(response.status, 200);
  return response.json();
});
const libraryBatch=JSON.parse(await readFile("assets/editorial-cover-source/library-cover-batch-20261210.json","utf8"));
assert.equal(libraryBatch.length,6);
assert.equal(new Set(libraryBatch.map(e=>e.sha256)).size,6);
const batch02=JSON.parse(await readFile("assets/editorial-cover-source/cover-batch02-20261210.json","utf8"));
assert.equal(batch02.length,4);
assert.equal(new Set([...libraryBatch,...batch02].map(e=>e.sha256)).size,10);
const batch03=JSON.parse(await readFile("assets/editorial-cover-source/cover-batch03-20261210.json","utf8"));
assert.equal(batch03.length,9);
assert.equal(new Set([...libraryBatch,...batch02,...batch03].map(e=>e.sha256)).size,19);
const batch04a=JSON.parse(await readFile("assets/editorial-cover-source/cover-batch04a-20261210.json","utf8"));
assert.equal(batch04a.length,4);
assert.equal(new Set([...libraryBatch,...batch02,...batch03,...batch04a].map(e=>e.sha256)).size,23);
const batch04b=JSON.parse(await readFile("assets/editorial-cover-source/cover-batch04b-20261210.json","utf8"));
assert.equal(batch04b.length,4);
assert.equal(new Set([...libraryBatch,...batch02,...batch03,...batch04a,...batch04b].map(e=>e.sha256)).size,27);
const batch05a=JSON.parse(await readFile("assets/editorial-cover-source/cover-batch05a-20261210.json","utf8"));
assert.equal(batch05a.length,4);
assert.equal(new Set([...libraryBatch,...batch02,...batch03,...batch04a,...batch04b,...batch05a].map(e=>e.sha256)).size,31);
const batch05b=JSON.parse(await readFile("assets/editorial-cover-source/cover-batch05b-20261210.json","utf8"));
assert.equal(batch05b.length,4);
assert.equal(new Set([...libraryBatch,...batch02,...batch03,...batch04a,...batch04b,...batch05a,...batch05b].map(e=>e.sha256)).size,35);
const libraryByPath=new Map([...libraryBatch,...batch02,...batch03,...batch04a,...batch04b,...batch05a,...batch05b].map(e=>["/images/ai-event-covers/"+e.filename,e]));
const candidates=manifest.filter(e=>e.visualStatus==="photorealistic_ai_candidate");
assert.equal(candidates.length,10);
// Verify this owned cover before the held event enters the anonymous catalogue.
const centralChristmasCover = "/images/ai-event-covers/central-christmas-town.webp";
const fanlingCover = "/images/ai-event-covers/fanling-story-colouring.webp";
const kfbgBatch=JSON.parse(await readFile("assets/editorial-cover-source/kfbg-cover-batch-20261211.json","utf8"));
assert.equal(kfbgBatch.length,2);
assert.equal(new Set(kfbgBatch.map(a=>a.sha256)).size,2);
const scienceBatch=JSON.parse(await readFile("assets/editorial-cover-source/science-cover-batch-20261211.json","utf8"));
assert.equal(scienceBatch.length,2);
const fourBatch=JSON.parse(await readFile("assets/editorial-cover-source/four-cover-batch-20261211.json","utf8"));
assert.equal(fourBatch.length,4);
assert.equal(new Set([...libraryByPath.values(),...kfbgBatch,...scienceBatch,...fourBatch].map(a=>a.sha256)).size,43);
assert.equal(new Set([...kfbgBatch,...scienceBatch,...fourBatch].map(a=>a.filename)).size,8);
const kfbgByPath=new Map([...kfbgBatch,...scienceBatch,...fourBatch].map(a=>["/images/ai-event-covers/"+a.filename,a]));
const cantoManifest=JSON.parse(await readFile("assets/editorial-cover-source/canto-mas-official-20261211.json","utf8"));
// Only canonical local filenames are permitted in this local-asset QA.
// Reject traversal, URL suffixes and SVG markup before HTTP, disk or contact-sheet use.
const isLocalCoverPath = path => typeof path === "string" &&
  /^\/images\/(?:ai-event-covers|official-event-covers)\/[a-z0-9][a-z0-9-]*\.webp$/.test(path) &&
  (path.startsWith("/images/ai-event-covers/") || path === cantoManifest.path);
assert.equal(isLocalCoverPath(cantoManifest.path), true);
assert.equal(isLocalCoverPath(fanlingCover), true);
for (const invalid of [
  null, "", "/images/ai-event-covers/../secret.webp",
  "/images/ai-event-covers/%2e%2e/secret.webp",
  "/images/ai-event-covers/a.webp?x=1",
  "/images/ai-event-covers/a.webp#x",
  "/images/ai-event-covers/a<svg>.webp",
  "/images/ai-event-covers/a.webp/extra",
  "https://example.com/images/ai-event-covers/a.webp",
  "/images/official-event-covers/unreviewed.webp",
]) assert.equal(isLocalCoverPath(invalid), false, String(invalid));
const paths=[...new Set([cantoManifest.path,centralChristmasCover,fanlingCover,...kfbgByPath.keys(),...libraryByPath.keys(),...candidates.map(e=>e.cover),...all.events.map(e=>e.cover_image_url)])];
for(const path of [...new Set(manifest.filter(e=>e.visualStatus==="vector_rejected").map(e=>e.cover))]){
 const r=await fetch(base+path,{redirect:"manual",signal:AbortSignal.timeout(30000)});
 assert.ok([404,503].includes(r.status),path+" rejected vector unexpectedly served");
 assert.doesNotMatch(r.headers.get("content-type")||"",/^image\//,path);
}
const thumbs=[];
for(const path of paths){
 assert.ok(isLocalCoverPath(path),"Expected canonical local cover path "+path);
 const r=await fetch(base+path,{redirect:"error",signal:AbortSignal.timeout(30000)});assert.equal(r.status,200,path);
 assert.match(r.headers.get("content-type")||"",/image\/webp/i,path);
 const buf=Buffer.from(await r.arrayBuffer());
 const m=await sharp(buf).metadata();
 const expected=candidates.find(e=>e.cover===path);
 if(expected){const local=await readFile("public"+path);assert.equal(createHash("sha256").update(buf).digest("hex"),createHash("sha256").update(local).digest("hex"),path);if(expected.sha256){const master=await readFile("assets/editorial-cover-source/legacy-webp/"+path.split("/").pop());assert.equal(createHash("sha256").update(master).digest("hex"),expected.sha256,path+" original provenance");}}
 const library=libraryByPath.get(path);
 if(path===cantoManifest.path){
   assert.equal(buf.length,cantoManifest.bytes,path+" byte length");
   assert.equal(createHash("sha256").update(buf).digest("hex"),cantoManifest.sha256,path+" original poster SHA256");
   assert.deepEqual(buf,await readFile("public"+path),path+" original poster bytes");
   assert.equal(m.format,"webp",path);assert.equal(m.width,cantoManifest.width,path);assert.equal(m.height,cantoManifest.height,path);
   console.log("PASS exact served CANTO-mas organizer poster");
 } else if(library){
   assert.equal(createHash("sha256").update(buf).digest("hex"),library.sha256,path+" verified source hash");
   assert.equal(buf.length,library.bytes,path);
   assert.equal(m.format,"webp",path);
   assert.equal(m.width,library.width,path);
   assert.equal(m.height,library.height,path);
   assert.deepEqual(buf,await readFile("public"+path),path);
 } else if (kfbgByPath.has(path)) {
   const entry=kfbgByPath.get(path);
   assert.equal(buf.length,entry.bytes,path+" byte length");
   assert.equal(createHash("sha256").update(buf).digest("hex"),entry.sha256,path+" SHA256");
   assert.deepEqual(buf,await readFile("public"+path),path+" served bytes");
   assert.equal(m.format,"webp",path);
   assert.equal(m.width,entry.width,path);
   assert.equal(m.height,entry.height,path);
 } else if (path === fanlingCover) {
   const local = await readFile("public" + path);
   assert.equal(buf.length,123854,path+" byte length");
   assert.deepEqual(buf,local,path+" served bytes");
   assert.equal(createHash("sha1").update("blob "+buf.length+"\0").update(buf).digest("hex"),"07bd9c89839f993389c14d41b67fa83917d7d87c",path+" exact reviewed Git object");
   assert.ok(m.format==="webp"&&m.width>=480&&m.height>=250,path+" decoded dimensions");
 } else if (path === centralChristmasCover) {
   assert.deepEqual(buf, await readFile("public" + path), path);
   assert.equal(m.format, "webp", path);
   assert.equal(m.width, 1199, path);
   assert.equal(m.height, 750, path);
 } else {
   assert.ok(m.width>=480&&m.height>=250&&m.format==="webp"&&m.width*10===m.height*16,path);
 }
 const pixels=await sharp(buf).resize(300,188,{fit:"contain",background:"#ffffff"}).png().toBuffer();
 const label=Buffer.from('<svg width="300" height="26"><rect width="300" height="26" fill="#fff"/><text x="5" y="17" font-size="11" font-family="sans-serif" fill="#222">'+path.split("/").pop().replace(".webp","")+'</text></svg>');
 thumbs.push(await sharp({create:{width:300,height:214,channels:3,background:"white"}}).composite([{input:pixels,top:0,left:0},{input:label,top:188,left:0}]).png().toBuffer());
 console.log("PASS served cover",path,m.width,m.height,createHash("sha256").update(buf).digest("hex").slice(0,12));
}
assert.equal(manifest.length,71);
assert.equal(new Set(manifest.map(e=>e.eventId)).size,71);
assert.equal(new Set(manifest.map(e=>e.cover)).size,59);
assert.equal(manifest.filter(e=>e.visualStatus==='vector_rejected').length,61);
assert.ok(manifest.every(e=>e.title&&e.expectedUpdatedAt&&e.review==="private_pending"));
const cols=4,rows=Math.ceil(thumbs.length/cols);
await mkdir("qa-screenshots",{recursive:true});
await sharp({create:{width:cols*300,height:rows*214,channels:3,background:"#f5f5f5"}}).composite(thumbs.map((input,i)=>({input,top:Math.floor(i/cols)*214,left:i%cols*300}))).png().toFile("qa-screenshots/cover-assets-contact-sheet.png");
console.log("PASS current public covers, Central Christmas Town and 10 photo candidates; 61 rejected records remain held");

