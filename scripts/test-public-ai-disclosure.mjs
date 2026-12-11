import { isEditorialAiCover } from "../lib/events/editorial-cover-location.mjs";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Read-only local browser check of an actual public AI illustration.
// Real elapsed time: wait for the event fetch, image decode and rendered disclosure.
const [base,id,cover]=process.argv.slice(2);
assert.equal(base,"http://127.0.0.1:3001");
assert.match(id||"",/^[a-f0-9-]{36}$/);
assert.ok(isEditorialAiCover(cover),"Expected exact editorial AI cover URL");
const browser=spawnSync("bash",["-lc","command -v google-chrome || command -v google-chrome-stable || command -v chromium || command -v chromium-browser"],{encoding:"utf8"}).stdout.trim();
assert.ok(browser,"Chrome required");
const profile=await mkdtemp(join(tmpdir(),"hkff-canonical-event-"));
const chrome=spawn(browser,["--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:["ignore","ignore","pipe"]});
let chromeDiagnostics="";
chrome.stderr?.on("data",chunk=>{chromeDiagnostics=(chromeDiagnostics+String(chunk)).slice(-4000);});
let launchError;
chrome.on("error",err=>{launchError=err;});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let page;
 const deadline=Date.now()+30000;
 while(Date.now()<deadline){
  if(launchError||chrome.exitCode!==null)break;
  try{
   const port=(await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0];
   if(!/^\d+$/.test(port))throw Error("Invalid CDP port");
   const response=await fetch("http://127.0.0.1:"+port+"/json/list",{signal:AbortSignal.timeout(1000)});
   if(response.ok){const tabs=await response.json();page=tabs.find(t=>t.type==="page"&&t.webSocketDebuggerUrl);if(page)break;}
  }catch{}
  await sleep(200);
 }
 assert.ok(page,"Chrome CDP startup failed: "+(launchError?.message||"exit="+chrome.exitCode)+"; "+chromeDiagnostics);
 ws=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener("open",resolve,{once:true});ws.addEventListener("error",reject,{once:true});});
 let seq=0;const pending=new Map();
 ws.addEventListener("message",e=>{const m=JSON.parse(e.data);const f=pending.get(m.id);if(!f)return;pending.delete(m.id);m.error?f.reject(Error(JSON.stringify(m.error))):f.resolve(m.result);});
 const cmd=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const r=await cmd("Runtime.evaluate",{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 await cmd("Page.enable");await cmd("Runtime.enable");
 await cmd("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true,screenWidth:390,screenHeight:844});
 await cmd("Page.navigate",{url:base+"/events/"+id});
 let evidence;
 const expectedPath="/events/"+id;
 const expression=`(()=>{const root=document.querySelector('[data-event-detail]');const img=Array.from(root?.querySelectorAll('img')||[]).find(i=>i.getAttribute('src')===${JSON.stringify(cover)});const label=img?.parentElement?.querySelector('[data-ai-cover-label="true"]');const style=label&&getComputedStyle(label);const r=label?.getBoundingClientRect();return {path:location.pathname,title:root?.querySelector('h1')?.textContent||"",width:img?.naturalWidth||0,label:label?.textContent||"",visible:!!(r&&r.width>0&&r.height>0&&style.visibility!=="hidden"&&style.display!=="none"&&style.opacity!=="0"),scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth};})()`;
 const stop=Date.now()+45000;
 while(Date.now()<stop){
  try{evidence=await ev(expression);if(evidence?.path===expectedPath&&evidence.width>0&&evidence.title&&evidence.label&&evidence.visible)break;}catch{}await sleep(250);
 }
 assert.equal(evidence?.path,expectedPath);
 assert.ok(evidence?.title,"Actual event title required: "+JSON.stringify(evidence));
 assert.ok(evidence?.width>0,"Expected decoded image "+cover+": "+JSON.stringify(evidence));
 assert.match(evidence?.label||"",/^AI\s*(示意[圖图]|Illustration)$/i);
 assert.ok(evidence?.visible,"AI disclosure must be visible");
 assert.ok(evidence.scroll<=evidence.viewport+2,"Mobile page must not overflow");
 console.log("PASS exact decoded image and visible AI disclosure",JSON.stringify({id,cover,...evidence}));
}finally{ws?.close();chrome.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
