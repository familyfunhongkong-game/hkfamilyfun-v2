import assert from "node:assert/strict";
import { isEditorialAiCover } from "../lib/events/editorial-cover-location.mjs";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Read-only local browser check of an actual public AI illustration.
// Real elapsed time: wait for the event fetch, image decode and rendered disclosure.
const [base,id,cover,widthArg="390",heightArg="844",mode]=process.argv.slice(2);
const width=Number(widthArg),height=Number(heightArg);
assert.ok([[390,844],[1440,1000]].some(([w,h])=>w===width&&h===height),"Supported viewport required");
assert.ok(mode===undefined||mode==="check-held","Invalid mode");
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
 await cmd("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<768,screenWidth:width,screenHeight:height});
 await cmd("Page.navigate",{url:base+"/events/"+id});
 let evidence;
 const expectedPath="/events/"+id;
 const expression=`(()=>{const root=document.querySelector('[data-event-detail]');const img=Array.from(root?.querySelectorAll('img')||[]).find(i=>i.getAttribute('src')===${JSON.stringify(cover)});const label=img?.parentElement?.querySelector('[data-ai-cover-label="true"]');const style=label&&getComputedStyle(label);const r=label?.getBoundingClientRect();return {path:location.pathname,title:root?.querySelector('h1')?.textContent||"",width:img?.naturalWidth||0,label:label?.textContent||"",visible:!!(r&&r.width>0&&r.height>0&&style.visibility!=="hidden"&&style.display!=="none"&&style.opacity!=="0"),scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,placeholder:[...root?.querySelectorAll("img")||[]].some(i=>/placeholder|fallback|generic/i.test(i.getAttribute("src")||"")),claim:!!document.querySelector(\'a[href^="/merchant/claim-event/"]\'),missing:document.body.innerText.includes("找不到此活動"),clientError:document.body.innerText.includes("Application error: a client-side exception")};})()`;
 const stop=Date.now()+45000;
 while(Date.now()<stop){
  try{evidence=await ev(expression);if(evidence?.path===expectedPath&&evidence.width>0&&evidence.title&&evidence.label&&evidence.visible)break;}catch{}await sleep(250);
 }
 assert.equal(evidence?.path,expectedPath);
 assert.ok(evidence?.title,"Actual event title required: "+JSON.stringify(evidence));
 assert.ok(evidence?.width>0,"Expected decoded image "+cover+": "+JSON.stringify(evidence));
 assert.match(evidence?.label||"",/^AI\s*(示意[圖图]|Illustration)$/i);
 assert.ok(evidence?.visible,"AI disclosure must be visible");
 assert.ok(evidence.scroll<=evidence.viewport+2,"Detail page must not overflow");
 assert.ok(evidence.viewport<=width+2&&evidence.viewport>=width-20,"Actual viewport differs: "+JSON.stringify(evidence));
 assert.equal(evidence.placeholder,false,"Placeholder cover rendered");
 assert.equal(evidence.claim,false,"Held merchant claim CTA visible");
 assert.equal(evidence.missing,false,"Eligible detail missing");
 assert.equal(evidence.clientError,false,"Client-side application error");
 console.log("PASS exact decoded image and visible AI disclosure",JSON.stringify({id,cover,...evidence}));
 if(mode==="check-held"){
  const held="/events/5e59f970-0223-48a9-a2d6-5bc5b1885f4e";
  await cmd("Page.navigate",{url:base+held});
  const end=Date.now()+30000;let state;
  while(Date.now()<end){try{state=await ev(`({path:location.pathname,missing:!!document.querySelector("[data-event-unavailable]") && /此活動可能已結束或已下架|此活动可能已结束或已下架|This event may have ended or is no longer available\\./.test(document.querySelector("[data-event-unavailable]").textContent||""),detail:!!document.querySelector("[data-event-detail]")})`);if(state?.path===held&&state.missing&&!state.detail)break;}catch{}await sleep(250);}
  assert.equal(state?.path,held);assert.equal(state?.missing,true,"Unapproved event must remain unavailable: "+JSON.stringify(state));assert.equal(state?.detail,false,"Held event details exposed");
  console.log("PASS held event remains unavailable",JSON.stringify(state));
 }
}finally{ws?.close();chrome.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
