// Preserve the original AI-labelled source bytes outside public/. Never compile rejected vectors.
import assert from "node:assert/strict";
import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import sharp from "sharp";
const manifest=JSON.parse(await readFile("assets/editorial-cover-source/manifest.json","utf8"));
const sources={
  "black-kites.webp": "347a394d6341a4d87603fea9c6b28a071637a128",
  "cambrian-party.webp": "f4b094350c99b5854b019ff26c438630f54891d8",
  "children-book-fair.webp": "feb03a7545ccd45d69462bea6587c32d9a663b3c",
  "chinese-writing-history.webp": "df4e3bcc7ce8bdb86a04b34a323759da9caa9796",
  "conversing-colours.webp": "21a33098b51f117707c3d701370b69016c7b9594",
  "creative-chinese-characters.webp": "2a883fdf0b47445c25a8c483cbd3adb16691b06b",
  "disaster-preparedness.webp": "136013b962a26b1c8eec6251cd15b4d08c8164fb",
  "discovery-bay-christmas-market.webp": "cbeab653cf279e87845aa8437974a8db563a4785",
  "everyday-wonders.webp": "224e29c889d88c0ab444aed9a3da5aa6881fbc9a",
  "hong-kong-jelly.webp": "1b56dba69914338d51cb93b49784dc59122cf12a",
  "ink-bamboo.webp": "774c02a4f9eec774394993e0b25ed94dbae6d115",
  "library-storytime.webp": "92963a4324deccf962f1d098a3d4eff25355879b",
  "marine-biodiversity.webp": "7469ceab194eb46a8c635c6ac31fa75d3e9ba718",
  "mini-figures.webp": "03a428a05050239a443bed05698305f0fd1325ee",
  "nature-palette.webp": "2c6d43c8cc2b1a0a0ee2ef63a0dae729885bdf06",
  "oi-art-garden.webp": "188e75ae0c67e72373ef960464dc2ff898263c19",
  "plastic-recycling-carnival.webp": "9c79b6e4214918e88ef184c660e948db9b1db0e4",
  "prehistoric-life.webp": "e8b9ded6c0c7e123b0d60787ec10e0d9a6c72c2e",
  "sea-turtle.webp": "78396449fbad13ad0cdb3a68a9f41881c068020d",
  "unusual-drawing.webp": "a2dc96dafff6a450d972125d203a65e6e1b05b42",
  "west-kowloon-christmas.webp": "7031a7291661b4c7b0e1d49cbde71eeac7b3c3a4",
  "wetland-discovery.webp": "83ea6fa91206d9925091861307b3006453172893",
  "winter-farm.webp": "61c2bae08f88996a8276cce182d82da5ac6281d4"
};
// Future-session catalogue rows reuse these exact historically reviewed, permanently
// AI-labelled originals. Cropping/re-encoding would invalidate their source hashes.
const preserveOriginal=new Set(["cambrian-party.webp","disaster-preparedness.webp","prehistoric-life.webp"]);
const originalDir="assets/editorial-cover-source/legacy-webp/";
const publicDir="public/images/ai-event-covers/";
assert.equal(manifest.length,71);
assert.equal(new Set(manifest.map(x=>x.eventId)).size,71);
const candidates=manifest.filter(x=>x.visualStatus==="photorealistic_ai_candidate");
assert.equal(candidates.length,10);
assert.ok(manifest.filter(x=>x.visualStatus!=="photorealistic_ai_candidate").every(x=>x.visualStatus==="vector_rejected"&&x.review==="private_pending"));
for(const e of candidates){
 assert.ok(!e.source && /^\/images\/ai-event-covers\/[a-z-]+\.webp$/.test(e.cover));
 assert.ok(sources[e.cover.split("/").pop()],e.cover);
}
for(const [name,gitSha] of Object.entries(sources)){
 const bytes=await readFile(originalDir+name);
 const gitHash=createHash("sha1").update(Buffer.from("blob "+bytes.length+"\0")).update(bytes).digest("hex");
 assert.equal(gitHash,gitSha,name+" original asset integrity");
 const candidate=candidates.find(e=>e.cover.endsWith("/"+name));
 if(candidate?.sha256)assert.equal(createHash("sha256").update(bytes).digest("hex"),candidate.sha256,name+" original source hash");
 const meta=await sharp(bytes).metadata();
 assert.ok(meta.format==="webp"&&meta.width&&meta.height,name);
 if(preserveOriginal.has(name)){
  assert.ok(meta.width>=480&&meta.height>=250,name+" original resolution");
  await sharp(bytes).raw().toBuffer();
  await writeFile(publicDir+name,bytes);
  console.log("PRESERVED AI-labelled original",name,meta.width,meta.height,createHash("sha256").update(bytes).digest("hex"));
  continue;
 }
 // Crop only the original platform-owned disclosure margins. The UI continues to
 // disclose AI illustration; source assets retain their original permanent labels.
 // These are preview candidates: inspect every crop before merging the release.
 const top=Math.ceil(meta.height*0.12);
 const bottom=Math.ceil(meta.height*0.09);
 const usable=meta.height-top-bottom;
 const outWidth=Math.floor(Math.min(meta.width,usable*1.6,960)/16)*16;
 const outHeight=outWidth/16*10;
 assert.ok(outWidth>=480&&outHeight>=250,name+" insufficient cropped resolution");
 const output=await sharp(bytes).extract({left:0,top,width:meta.width,height:usable})
   .resize(outWidth,outHeight,{fit:"cover",position:"centre"}).webp({quality:88}).toBuffer();
 await writeFile(publicDir+name,output);
 console.log("BUILT AI cover candidate",name,outWidth,outHeight,createHash("sha256").update(output).digest("hex"));
}
console.log("HOLD 61 rejected-vector event mappings; no vector artwork compiled");

// This existing AI illustration is not the rejected shenzhou-space-travel vector.
// Preserve its exact original bytes and all visible disclosures; letterbox instead of cropping.
const shenzhouName="space-shenzhou13.webp";
const shenzhouMaster=await readFile(originalDir+shenzhouName);
const shenzhouHash=createHash("sha1").update(Buffer.from("blob "+shenzhouMaster.length+"\0")).update(shenzhouMaster).digest("hex");
assert.equal(shenzhouHash,"7245a89f92e6b46c623ef70ad4bc205d19455e18","Shenzhou original asset integrity");
const shenzhouMeta=await sharp(shenzhouMaster).metadata();
assert.equal(shenzhouMeta.format,"webp");
assert.ok(shenzhouMeta.width>=480&&shenzhouMeta.height>=250);
const shenzhouOutput=await sharp(shenzhouMaster).resize(688,430,{fit:"contain",background:"#101827"}).webp({quality:90}).toBuffer();
await writeFile(publicDir+shenzhouName,shenzhouOutput);
console.log("BUILT AI cover candidate",shenzhouName,688,430);
