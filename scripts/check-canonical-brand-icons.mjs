import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const base="https://www.hkfamilyfun.com";
const get=async path=>{const r=await fetch(base+path,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});assert.equal(r.status,200,path);return r;};
const meta=JSON.parse(await readFile("assets/brand/app-icons-20261210.json","utf8"));
assert.equal(meta.assets.length,6);
for(const a of meta.assets){const r=await get("/"+a.name);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.length,a.bytes,a.name);assert.equal(createHash("sha256").update(b).digest("hex"),a.sha256,a.name);console.log("PASS canonical official icon",a.name);}
const manifest=await (await get("/manifest.webmanifest")).json();
assert.equal(manifest.name,"HK Family Fun");assert.equal(manifest.start_url,"/");assert.equal(manifest.icons.length,3);
for(const i of manifest.icons){const a=meta.assets.find(x=>"/"+x.name===i.src);assert.ok(a);assert.equal(i.sizes,a.size.join("x"));}
for(const path of ["/","/events"]){const html=await (await get(path)).text();const links=html.match(/<link\b[^>]*>/gi)||[];for(const file of ["/favicon.ico","/favicon-32.png","/apple-touch-icon.png","/manifest.webmanifest"]){assert.ok(links.some(x=>x.includes('href="'+file+'"')),path+" missing "+file);}assert.ok(!links.some(x=>/rel="[^"]*icon[^"]*"/i.test(x)&&/vercel\.svg|next\.svg/i.test(x)));console.log("PASS canonical brand metadata",path);}
console.log("PASS official Family Fun manifest, six exact icons and page metadata");