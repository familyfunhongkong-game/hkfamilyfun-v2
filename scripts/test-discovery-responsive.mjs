import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const base="http://127.0.0.1:3001";
const browser=spawnSync("bash",["-lc","command -v google-chrome || command -v google-chrome-stable || command -v chromium || command -v chromium-browser"],{encoding:"utf8"}).stdout.trim();
assert.ok(browser,"Chrome required");
const profile=await mkdtemp(join(tmpdir(),"hkff-responsive-"));
const proc=spawn(browser,["--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:"ignore"});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let socket;
try {
 let port;for(let i=0;i<80;i++){try{port=(await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0];break;}catch{await sleep(100);}}
 assert.ok(port,"CDP port");
 const tabs=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
 socket=new WebSocket(tabs.find(x=>x.type==="page").webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.addEventListener("open",res,{once:true});socket.addEventListener("error",rej,{once:true})});
 let sequence=0;const pending=new Map();
 socket.addEventListener("message",e=>{const m=JSON.parse(e.data);if(!m.id)return;const f=pending.get(m.id);if(!f)return;pending.delete(m.id);m.error?f.reject(new Error(JSON.stringify(m.error))):f.resolve(m.result);});
 const cmd=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const r=await cmd("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const ready=async expression=>{for(let i=0;i<100;i++){try{if(await evaluate(expression))return;}catch{}await sleep(150);}throw Error("Page readiness timeout: "+expression);};
 await cmd("Page.enable");await cmd("Runtime.enable");
 await mkdir("qa-screenshots",{recursive:true});
 for(const width of [320,375,390,768,1440]){
  const mobile=width<768;
  await cmd("Emulation.setDeviceMetricsOverride",{width,height:mobile?844:1000,deviceScaleFactor:1,mobile,screenWidth:width,screenHeight:mobile?844:1000});
  await cmd("Page.navigate",{url:base+"/"});
  await ready("document.readyState==='complete' && !!document.querySelector('[data-discovery-home]')");
  await ready("!!document.querySelector('[data-editorial-placement=home_top] img') && document.querySelector('[data-editorial-placement=home_top] img').naturalWidth>0");
  const result=await evaluate(`(()=>{const img=document.querySelector('[data-editorial-placement=home_top] img');const form=document.querySelector('form[action="/events"]');return {viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,image:img.naturalWidth,opacity:getComputedStyle(img).opacity,search:form.getBoundingClientRect().width,labels:document.querySelectorAll('[data-ai-cover-label]').length,heroWidth:img.getBoundingClientRect().width};})()`);
  assert.ok(result.scroll<=result.viewport+2,JSON.stringify({width,...result}));
  assert.ok(result.viewport<=width+2&&result.viewport>=width-20,JSON.stringify({width,...result}));
  assert.equal(result.opacity,"1");assert.ok(result.image>0&&result.heroWidth>0&&result.labels>0);
  assert.ok(result.search>200);
  const shot=await cmd("Page.captureScreenshot",{format:"png",captureBeyondViewport:false,fromSurface:true});
  await writeFile("qa-screenshots/home-"+width+".png",Buffer.from(shot.data,"base64"));
  console.log("PASS viewport",width,JSON.stringify(result));
 }
 await cmd("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true,screenWidth:390,screenHeight:844});
 await cmd("Page.navigate",{url:base+"/"});
 await ready("document.readyState==='complete' && !!document.querySelector('form[action=\\\"/events\\\"]')");
 await evaluate(`(()=>{const form=document.querySelector('form[action="/events"]');form.querySelector('input[name=q]').value='物色對話';form.requestSubmit();return true;})()`);
 await ready("location.pathname==='/events' && new URLSearchParams(location.search).get('q')==='物色對話'");
 console.log("PASS home search form navigation");
}finally{socket?.close();proc.kill();await sleep(300);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
