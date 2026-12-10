import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Read-only verification of the exact newly reviewed public event.
// No session, login, payment, or deployment bypass.
const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Hong_Kong"}).format(new Date());
const targets=[
 {id:"540b9ed3-427a-42e7-8153-5e44cd63f7f7",end:"2027-01-05",cover:"central-christmas-town.webp",title:/聖誕小鎮|圣诞小镇|Christmas Town/i},
 {id:"581bb912-ef4f-4984-a35e-e624869db922",end:"2027-04-30",cover:"library-chinese-poetry.webp",title:/詩詞|诗词|Chinese Poetry/i},
 {id:"d38b2ed6-fe3a-46fb-9c13-c7ccf64e412a",end:"2027-04-30",cover:"library-chinese-poetry.webp",title:/詩詞|诗词|Chinese Poetry/i},
 {id:"4c9e904e-a31d-4cd1-9728-0b077141d331",end:"2027-04-30",cover:"library-chinese-poetry.webp",title:/詩詞|诗词|Chinese Poetry/i},
].filter(target=>today<=target.end);
if(!targets.length){console.log("Reviewed event windows ended; skip targeted browser check.");process.exit(0);}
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
 for(const {id,cover,title} of targets){
 await cmd("Page.navigate",{url:"https://www.hkfamilyfun.com/events/"+id});
 let evidence;
 for(let i=0;i<120;i++){
  try{evidence=await ev(`(()=>{const root=document.querySelector('[data-event-detail]');const img=root?.querySelector('img[src*="${cover}"]');const label=root?.querySelector('[data-ai-cover-label]');return {path:location.pathname,title:root?.querySelector('h1')?.textContent||"",width:img?.naturalWidth||0,label:label?.textContent||"",scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth};})()`);if(evidence?.path==="/events/"+id&&evidence?.width>0&&evidence?.title&&evidence?.label)break;}catch{}await sleep(250);
 }
 assert.equal(evidence?.path,"/events/"+id);
 assert.match(evidence?.title||"",title);
 assert.ok(evidence?.width>0,"Actual decoded cover required");
 assert.match(evidence?.label||"",/AI/i);
 assert.ok(evidence.scroll<=evidence.viewport+2,"Mobile page must not overflow");
 console.log("PASS canonical reviewed event actual browser rendering",JSON.stringify(evidence));
 }
}finally{ws?.close();chrome.kill();await sleep(250);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
