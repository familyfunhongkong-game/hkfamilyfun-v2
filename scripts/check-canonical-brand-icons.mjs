import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const base="https://www.hkfamilyfun.com";
const meta=JSON.parse(await readFile(new URL("../assets/brand/app-icons-20261210.json",import.meta.url),"utf8"));
for(const a of meta.assets){
const r=await fetch(base+"/"+a.name,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
assert.equal(r.status,200,a.name);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.length,a.bytes,a.name);assert.equal(createHash("sha256").update(b).digest("hex"),a.sha256,a.name);console.log("PASS canonical brand icon",a.name);
}
const m=await fetch(base+"/manifest.webmanifest");assert.equal(m.status,200);const j=await m.json();assert.equal(j.name,"HK Family Fun");assert.equal(j.icons.length,3);
for(const route of ["/","/events"]){const r=await fetch(base+route);assert.equal(r.status,200);const html=await r.text();const icons=html.match(/<link\b[^>]*rel="(?:icon|shortcut icon|apple-touch-icon)"[^>]*>/g)||[];assert.ok(icons.some(x=>x.includes("/favicon-32.png")),route);assert.ok(icons.some(x=>x.includes("/apple-touch-icon.png")),route);assert.ok(icons.every(x=>!x.includes("vercel")),route);console.log("PASS canonical icon metadata",route,icons.join(" "));}
