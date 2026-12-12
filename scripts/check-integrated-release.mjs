import {readdir,readFile,mkdir,writeFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import path from "node:path";
const pkg=JSON.parse(await readFile("package.json","utf8"));
async function walk(dir){const result=[];for(const entry of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())result.push(...await walk(p));else if(/^page\.(tsx|ts|jsx|js)$/.test(entry.name))result.push(p);}return result;}
const pages=await walk("app");
const checks=["type-check","lint",...Object.keys(pkg.scripts).filter(k=>k.startsWith("check:")&&k!=="check:release"),"build"];
const results=[];
for(const check of checks){console.log("=== "+check+" ===");const r=spawnSync("npm",["run",check],{stdio:"inherit",env:process.env});results.push({check,passed:r.status===0,status:r.status});}
await mkdir("qa-results",{recursive:true});await writeFile("qa-results/integrated-release.json",JSON.stringify({pages,results},null,2));
console.log(JSON.stringify({pageCount:pages.length,results},null,2));
if(results.some(r=>!r.passed))process.exitCode=1;
