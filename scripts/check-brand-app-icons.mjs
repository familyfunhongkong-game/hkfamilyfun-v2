import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {publicFirstRoute} from "../lib/public-first-release.ts";
const meta=JSON.parse(await readFile("assets/brand/app-icons-20261210.json","utf8"));
const manifest=JSON.parse(await readFile("public/manifest.webmanifest","utf8"));
assert.equal(manifest.name,"HK Family Fun");assert.equal(manifest.start_url,"/");assert.equal(manifest.scope,"/");assert.equal(manifest.id,"/");
assert.equal(manifest.icons.length,3);
assert.equal(manifest.icons.filter(x=>x.purpose==="maskable").length,1);
const layout=await readFile("app/layout.tsx","utf8");
assert.ok(layout.includes('manifest: "/manifest.webmanifest"'));
for(const a of meta.assets){
 const b=await readFile("public/"+a.name);
 assert.equal(b.length,a.bytes,a.name);assert.equal(createHash("sha256").update(b).digest("hex"),a.sha256,a.name);
 if(a.name.endsWith(".png")){assert.equal(b.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.equal(b.readUInt32BE(16),a.size[0]);assert.equal(b.readUInt32BE(20),a.size[1]);}
 else assert.equal(b.readUInt16LE(2),1);
 assert.equal(publicFirstRoute("/"+a.name,"GET"),"allow");assert.equal(publicFirstRoute("/"+a.name,"POST"),"api-hold");
}
for(const icon of manifest.icons){const a=meta.assets.find(a=>"/"+a.name===icon.src);assert.ok(a);assert.equal(icon.sizes,a.size.join("x"));}
assert.equal(publicFirstRoute("/manifest.webmanifest","GET"),"allow");assert.equal(publicFirstRoute("/manifest.webmanifest","POST"),"api-hold");
assert.ok(layout.includes('url: "/apple-touch-icon.png"'));assert.ok(layout.includes('url: "/favicon-32.png"'));
console.log("PASS original Family Fun logo favicon, Apple touch, Android 192/512 and maskable icons; public-first route safety");
