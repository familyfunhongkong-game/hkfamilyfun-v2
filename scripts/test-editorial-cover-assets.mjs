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
const candidates=manifest.filter(e=>e.visualStatus==="photorealistic_ai_candidate");
assert.equal(candidates.length,10);
const originalPoster="https://www.hkfamilyfun.com/images/official-event-covers/canto-mas-on-the-beach-2026.webp";
// The live search excludes ended events in Asia/Hong_Kong. Private pending
// candidates are separate asset checks; ended candidates do not block relaunch.
const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const currentCandidates=candidates.filter(e=>e.endDate>=today);
// Reused historical vector paths are permitted only for the exact reviewed raster bytes.
const replacements=[];
for (const [file,count] of [["december-18-2026",8],["hkpm-december-2026",4],["hkaf-ice-library-2026",9],["festive-december-2026",4],["winter-programmes-2027",26]]) {
 const batch=JSON.parse(await readFile("assets/editorial-cover-source/"+file+".json","utf8"));
 assert.equal(batch.length,count,file);
 for (const entry of batch) assert.match(entry.sha256,/^[0-9a-f]{64}$/);
 replacements.push(...batch);
}
const approved=new Map(replacements.map(e=>[e.cover,e.sha256]));
assert.equal(approved.size,51);
const eventIdsByPath=new Map();
for(const event of all.events){
 const ids=eventIdsByPath.get(event.cover_image_url)||[];
 ids.push(event.id);eventIdsByPath.set(event.cover_image_url,ids);
}
const review=JSON.parse(await readFile("docs/relaunch-event-corrections-20261219.json","utf8"));
const reviewCovers=review.corrections.filter(e=>e.cover_candidate && e.expected.end_date>=today).map(e=>e.cover_candidate);
assert.equal(new Set(reviewCovers.map(e=>e.path)).size,reviewCovers.length);
for (const e of reviewCovers) { assert.equal(e.review,"private_pending"); assert.equal(e.required_label_tc,"AI示意圖"); assert.equal(e.required_label_en,"AI illustration"); }
const paths=[...new Set([originalPoster,...approved.keys(),...currentCandidates.map(e=>e.cover),...reviewCovers.map(e=>e.path),...eventIdsByPath.keys()])];
const failures=[];
const recordFailure=(path,kind,error)=>{
 const failure={path,kind,eventIds:eventIdsByPath.get(path)||[],message:error instanceof Error?error.message:String(error)};
 failures.push(failure);console.error("FAIL cover",JSON.stringify(failure));
};
for(const path of [...new Set(manifest.filter(e=>e.visualStatus==="vector_rejected").map(e=>e.cover))]){
 if(approved.has(path)) continue;
 try {
 const r=await fetch(base+path,{redirect:"manual",signal:AbortSignal.timeout(30000)});
 assert.ok([404,503].includes(r.status),path+" rejected vector unexpectedly served");
 assert.doesNotMatch(r.headers.get("content-type")||"",/^image\//,path);
 }catch(error){recordFailure(path,"rejected-vector",error);}
}
// These three future sessions must serve immutable reviewed source bytes, not a crop.
const preserveOriginal=new Set(["cambrian-party.webp","disaster-preparedness.webp","prehistoric-life.webp"]);
const thumbs=[];
for(const path of paths){
 try {
 assert.equal(typeof path,"string","Missing cover URL");
 const ownedLocal=path.startsWith("/images/ai-event-covers/");
 const ownedOfficial=/^https:\/\/www\.hkfamilyfun\.com\/images\/official-event-covers\/[a-z0-9-]+\.webp$/.test(path);
 const ownedEditorial=path==="https://www.hkfamilyfun.com/images/editorial-event-covers/canto-mas-on-the-beach-2026.svg";
 assert.ok(ownedLocal||ownedOfficial||ownedEditorial,"Expected approved local or first-party editorial cover "+path);
 const url=(ownedEditorial||ownedOfficial)?base+new URL(path).pathname:ownedLocal?base+path:path;
 const r=await fetch(url,{redirect:"manual",signal:AbortSignal.timeout(30000)});
 assert.equal(r.status,200,"HTTP "+r.status+" for "+path);
 assert.match(r.headers.get("content-type")||"",ownedEditorial?/image\/svg\+xml/i:/image\/webp/i,path);
 const buf=Buffer.from(await r.arrayBuffer());
 if(approved.has(path)) assert.equal(createHash("sha256").update(buf).digest("hex"),approved.get(path),path+" reviewed replacement digest");
 const m=await sharp(buf).metadata();
 const candidateReview=reviewCovers.find(e=>e.path===path);
 if(candidateReview){assert.equal(createHash("sha256").update(buf).digest("hex"),candidateReview.sha256,path+" AI candidate provenance");assert.equal(m.width,candidateReview.width);assert.equal(m.height,candidateReview.height);assert.equal(m.format,"webp");}
 if(path===originalPoster) assert.deepEqual(buf,await readFile("public"+new URL(path).pathname),"Original organizer poster bytes");
 const expected=candidates.find(e=>e.cover===path);
 if(expected){const local=await readFile("public"+path);assert.equal(createHash("sha256").update(buf).digest("hex"),createHash("sha256").update(local).digest("hex"),path);if(expected.sha256){const master=await readFile("assets/editorial-cover-source/legacy-webp/"+path.split("/").pop());assert.equal(createHash("sha256").update(master).digest("hex"),expected.sha256,path+" original provenance");}}
 assert.ok(m.width>=480&&m.height>=250&&(ownedEditorial?m.format==="svg":m.format==="webp"),path+" invalid image dimensions or format");
 if(ownedLocal){assert.deepEqual(buf,await readFile("public"+path),path+" original artwork bytes");}
 const fileName=path.split("/").pop();
 if(ownedLocal&&preserveOriginal.has(fileName)){
  const original=await readFile("assets/editorial-cover-source/legacy-webp/"+fileName);
  assert.deepEqual(buf,original,path+" immutable reviewed artwork and permanent disclosure");
  const originalMeta=await sharp(original).metadata();
  assert.equal(m.width,originalMeta.width);assert.equal(m.height,originalMeta.height);
 }else if((expected&&ownedLocal)||path==="/images/ai-event-covers/space-shenzhou13.webp"){assert.equal(m.width*10,m.height*16,path+" normalized artwork aspect ratio");}
 const pixels=await sharp(buf).resize(300,188,{fit:"contain",background:"#ffffff"}).png().toBuffer();
 const label=Buffer.from('<svg width="300" height="26"><rect width="300" height="26" fill="#fff"/><text x="5" y="17" font-size="11" font-family="sans-serif" fill="#222">'+path.split("/").pop().replace(".webp","")+'</text></svg>');
 thumbs.push(await sharp({create:{width:300,height:214,channels:3,background:"white"}}).composite([{input:pixels,top:0,left:0},{input:label,top:188,left:0}]).png().toBuffer());
 console.log("PASS served cover",path,m.width,m.height,createHash("sha256").update(buf).digest("hex").slice(0,12));
 }catch(error){recordFailure(path,eventIdsByPath.has(path)?"public":"private-asset",error);}
}
assert.equal(manifest.length,71);
assert.equal(new Set(manifest.map(e=>e.eventId)).size,71);
assert.equal(new Set(manifest.map(e=>e.cover)).size,59);
assert.equal(manifest.filter(e=>e.visualStatus==='vector_rejected').length,61);
assert.ok(manifest.every(e=>e.title&&e.expectedUpdatedAt&&e.review==="private_pending"));
const cols=4,rows=Math.ceil(thumbs.length/cols);
await mkdir("qa-screenshots",{recursive:true});
if(thumbs.length)await sharp({create:{width:cols*300,height:rows*214,channels:3,background:"#f5f5f5"}}).composite(thumbs.map((input,i)=>({input,top:Math.floor(i/cols)*214,left:i%cols*300}))).png().toFile("qa-screenshots/cover-assets-contact-sheet.png");
console.log("COVER AUDIT",JSON.stringify({publicEvents:all.total,publicCoverPaths:eventIdsByPath.size,currentPrivateCandidates:currentCandidates.length,checked:paths.length,passed:thumbs.length,failures}));
assert.deepEqual(failures,[],"All eligible assets must pass HTTP, type, dimensions, decode and provenance; rejected vectors must remain held.");
