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
 await cmd("Page.enable");await cmd("Runtime.enable");await cmd("DOM.enable");await cmd("CSS.enable");
 await mkdir("qa-screenshots",{recursive:true});
 await cmd("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true,screenWidth:390,screenHeight:844});
 await cmd("Page.navigate",{url:base+"/"});
 await ready("!!document.querySelector('[data-testid=cookie-reject]') && !!document.querySelector('[data-discovery-home] h1')");
 await evaluate("document.fonts.ready.then(()=>true)");
 const doc=await cmd("DOM.getDocument");
 const h1=await cmd("DOM.querySelector",{nodeId:doc.root.nodeId,selector:"[data-discovery-home] h1"});
 const fonts=await cmd("CSS.getPlatformFontsForNode",{nodeId:h1.nodeId});
 assert.ok(fonts.fonts.some(f=>/Noto Sans CJK|PingFang|Microsoft JhengHei/i.test(f.familyName)&&f.glyphCount>0),"Missing rendered CJK glyphs: "+JSON.stringify(fonts));
 console.log("PASS actual CJK font rendering",JSON.stringify(fonts));
 const firstVisit=await cmd("Page.captureScreenshot",{format:"png",captureBeyondViewport:false,fromSurface:true});
 await writeFile("qa-screenshots/first-visit-cookie-390.png",Buffer.from(firstVisit.data,"base64"));
 await evaluate("document.querySelector('[data-testid=cookie-reject]').click()");
 await ready("!!document.querySelector('[data-testid=cookie-save-confirmation]')");
 await evaluate("document.querySelector('[data-testid=cookie-confirm-close]').click()");
 await ready("!document.querySelector('[data-testid=cookie-banner]')");
 await cmd("Page.reload");
 await ready("document.readyState==='complete' && !!document.querySelector('[data-discovery-home]')");
 await sleep(500);
 assert.equal(await evaluate("!!document.querySelector('[data-testid=cookie-banner]')"),false,"cookie rejection did not persist");
 console.log("PASS consent rejection, confirmation and persisted choice");
 for(const width of [320,375,390,768,1440,1920]){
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
  const order=await evaluate("document.querySelector('[data-editorial-placement=home_top]').compareDocumentPosition(document.querySelector('[data-discovery-home] nav')) & Node.DOCUMENT_POSITION_FOLLOWING");
  assert.ok(order,"Image-led hero must precede quick discovery categories");
  for(const href of ["/today","/calendar","/events/map","/events?sen=true","/events?price=free"]){
    assert.ok(await evaluate(`!!document.querySelector(\'[data-discovery-home] nav a[href="${href}"]\')`),"Missing home discovery shortcut: "+href);
  }
  if(await evaluate("!!document.querySelector('[data-hero-next]')")){
    await evaluate("document.querySelector('[data-hero-next]').click()");
    await ready("document.querySelector('[data-hero-dot=\\\"1\\\"]')?.getAttribute('aria-current')==='true'");
    await evaluate("document.querySelector('[data-hero-prev]').click()");
    await ready("document.querySelector('[data-hero-dot=\\\"0\\\"]')?.getAttribute('aria-current')==='true'");
    assert.ok(await evaluate("document.querySelector('[data-hero-prev]').disabled"),"First slide must disable previous button");
    await evaluate("document.querySelector('[data-hero-track]').focus();document.querySelector('[data-hero-track]').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));");
    await ready("document.querySelector('[data-hero-next]').disabled");
    await evaluate("document.querySelector('[data-hero-track]').dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}));");
    await ready("document.querySelector('[data-hero-prev]').disabled");
    console.log("PASS interactive hero next/previous and keyboard Home/End",width);
  }
  const credits=await evaluate(`(()=>Array.from(document.querySelectorAll('[data-ai-cover-label]')).map(label=>{const parent=label.parentElement;const img=parent.querySelector('img');const s=getComputedStyle(label);const a=label.getBoundingClientRect();const b=img.getBoundingClientRect();return {count:parent.querySelectorAll('[data-ai-cover-label]').length,font:s.fontSize,background:s.backgroundColor,backgroundImage:s.backgroundImage,position:s.position,padding:s.padding,border:s.borderWidth,inside:a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1};}))()`);
  assert.ok(credits.length>0,"AI credits required");
  for(const credit of credits){assert.equal(credit.count,1);assert.equal(credit.font,"10px");assert.equal(credit.background,"rgba(0, 0, 0, 0)");assert.equal(credit.backgroundImage,"none");assert.equal(credit.position,"absolute");assert.equal(credit.padding,"0px");assert.equal(credit.border,"0px");assert.ok(credit.inside,JSON.stringify(credit));}
  console.log("PASS uniform AI credit geometry and styling",width,credits.length);
  const shot=await cmd("Page.captureScreenshot",{format:"png",captureBeyondViewport:false,fromSurface:true});
  await writeFile("qa-screenshots/home-"+width+".png",Buffer.from(shot.data,"base64"));
  console.log("PASS viewport",width,JSON.stringify(result));
 }
 await cmd("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true,screenWidth:390,screenHeight:844});
 await cmd("Page.navigate",{url:base+"/"});
 await ready("document.readyState==='complete' && !!document.querySelector('form[action=\\\"/events\\\"]')");
 await evaluate(`(()=>{const form=document.querySelector('form[action="/events"]');form.querySelector('input[name=q]').value='物色對話';form.requestSubmit();return true;})()`);
 await ready("location.pathname==='/events' && new URLSearchParams(location.search).get('q')==='物色對話'");
 await ready("!!document.querySelector('[data-search-keyword]') && document.querySelector('[data-search-keyword]').value==='物色對話'");
 console.log("PASS home search form navigation and filter hydration");
 const catalogue=await (await fetch(base+"/api/public/events/search?limit=100")).json();
 const example=catalogue.events.find(e=>String(e.cover_image_url||"").startsWith("/images/ai-event-covers/"));
 assert.ok(example,"real public event required");
 const routes=["/events","/today","/calendar","/events/map","/events/"+example.id,"/favorites"];
 for(const width of [320,375,390,768,1440,1920]){
  const mobile=width<768;
  await cmd("Emulation.setDeviceMetricsOverride",{width,height:mobile?844:1000,deviceScaleFactor:1,mobile,screenWidth:width,screenHeight:mobile?844:1000});
  for(const path of routes){
   await cmd("Page.navigate",{url:base+path});
   await ready("location.pathname==="+JSON.stringify(path)+" && document.readyState==='complete' && !!document.querySelector('main')");
   if(path==="/events/"+example.id)await ready("!!document.querySelector('[data-event-detail] img') && document.querySelector('[data-event-detail] img').naturalWidth>0");
   if(path==="/events")await ready("!!document.querySelector('[data-search-keyword]')");
   if(path==="/events/map"){
     try{
       await ready("Number(document.querySelector('[data-mapped-places]')?.dataset.mappedPlaces)>=4 && document.querySelectorAll('.leaflet-overlay-pane svg path.leaflet-interactive').length>=4");
     }catch(error){
       const diagnostic=await evaluate("({count:document.querySelector('[data-mapped-places]')?.outerHTML,paths:[...document.querySelectorAll('.leaflet-overlay-pane svg path')].map(p=>p.outerHTML.slice(0,200)),body:document.body.innerText.slice(0,700)})");
       console.error("Map diagnostic",JSON.stringify(diagnostic));
       const failure=await cmd("Page.captureScreenshot",{format:"png",captureBeyondViewport:false,fromSurface:true});
       await writeFile("qa-screenshots/map-failure-"+width+".png",Buffer.from(failure.data,"base64"));
       throw error;
     }
   }
   await sleep(250);
   const metrics=await evaluate(`(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,body:document.body.scrollWidth,detailActions:!!document.querySelector('[data-detail-actions]'),bottomNav:!!document.querySelector('nav.fixed.bottom-0'),visibleImages:[...document.querySelectorAll('main img')].filter(i=>i.getBoundingClientRect().top<innerHeight&&i.getBoundingClientRect().bottom>0).map(i=>({src:i.getAttribute('src'),width:i.naturalWidth})).slice(0,4)}))()`);
   assert.ok(metrics.scroll<=metrics.width+2 && metrics.body<=metrics.width+2,JSON.stringify({width,path,...metrics}));
   if(path==="/events/"+example.id){assert.ok(metrics.detailActions);assert.equal(metrics.bottomNav,false);}
   const shot=await cmd("Page.captureScreenshot",{format:"png",captureBeyondViewport:false,fromSurface:true});
   await writeFile("qa-screenshots/"+path.replaceAll("/","-").slice(1)+"-"+width+".png",Buffer.from(shot.data,"base64"));
   console.log("PASS route viewport",width,path,JSON.stringify(metrics));
  }
 }
 await cmd("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true,screenWidth:390,screenHeight:844});
 await cmd("Page.navigate",{url:base+"/events"});
 await ready("!!document.querySelector('[data-search-keyword]') && !!document.querySelector('article a[href^=\"/events/\"]')");
 const resultBefore=await evaluate("Number(document.querySelector('[data-public-result-count]').dataset.publicResultCount)");
 assert.ok(resultBefore>0,"Expected unfiltered public catalogue");
 assert.ok(await evaluate("!/圖片完成|图片完成|Image Ready|已有活動封面或 Gallery|Events with a cover or gallery/i.test(document.querySelector('main').innerText)"),"Internal image QA metrics visible");
 await evaluate("document.querySelector('[data-sen-filter]').click()");
 await ready("document.querySelector('[data-sen-filter]').getAttribute('aria-pressed')==='true'");
 const hasSenEmpty=await evaluate("!!document.querySelector('[data-clear-sen]')");
 if(hasSenEmpty){await evaluate("document.querySelector('[data-clear-sen]').click()");await ready("document.querySelector('[data-sen-filter]').getAttribute('aria-pressed')==='false'");}
 await evaluate("document.querySelector('[data-clear-public-filters]').click()");
 await ready("document.querySelector('[data-sen-filter]').getAttribute('aria-pressed')==='false' && Number(document.querySelector('[data-public-result-count]').dataset.publicResultCount)>0");
 assert.equal(await evaluate("Number(document.querySelector('[data-public-result-count]').dataset.publicResultCount)"),resultBefore);
 console.log("PASS consumer-only search, SEN filter and clear-all restore results");
 // CoverGate deliberately withholds links while images are being decoded.
 // Check that the actual link reappears, not just the result counter.
 await ready("!!document.querySelector('[data-event-cover-link]')");
 await cmd("Page.navigate",{url:base+"/events?category=sen&is_sen_friendly=true"});
 await ready("location.pathname==='/events' && new URLSearchParams(location.search).get('category')==='sen' && document.querySelector('[data-sen-filter]')?.getAttribute('aria-pressed')==='true'");
 await evaluate("document.querySelector('[data-sen-filter]').click()");
 await ready("document.querySelector('[data-sen-filter]').getAttribute('aria-pressed')==='false' && !new URLSearchParams(location.search).has('category') && !new URLSearchParams(location.search).has('is_sen_friendly') && !!document.querySelector('[data-event-cover-link]')");
 await cmd("Page.reload");
 await ready("document.readyState==='complete' && document.querySelector('[data-sen-filter]')?.getAttribute('aria-pressed')==='false' && Number(document.querySelector('[data-public-result-count]')?.dataset.publicResultCount)==="+resultBefore+" && !!document.querySelector('[data-event-cover-link]')");
 console.log("PASS legacy SEN URL cleared; restored catalogue and real cover links after reload");
 await evaluate("document.querySelector('[data-event-cover-link]').scrollIntoView({block:'center',behavior:'instant'})");
 await sleep(300);
 const point=await evaluate(`(()=>{const link=document.querySelector('[data-event-cover-link]');const r=link.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;const hit=document.elementFromPoint(x,y);if(!hit||!link.contains(hit))throw Error("image link covered by "+hit?.outerHTML?.slice(0,300)+" at "+x+","+y);return {x,y}})()`);
 await cmd("Input.dispatchMouseEvent",{type:"mousePressed",x:point.x,y:point.y,button:"left",clickCount:1});
 await cmd("Input.dispatchMouseEvent",{type:"mouseReleased",x:point.x,y:point.y,button:"left",clickCount:1});
 await ready("location.pathname.startsWith('/events/') && !!document.querySelector('[data-event-detail]')");
 console.log("PASS clickable result image and detail navigation");

 // Calendar controls: actual mobile navigation, filtering and date selection.
 await cmd("Page.navigate",{url:base+"/calendar?month=2026-12"});
 await ready("document.querySelector('[data-calendar-page]')?.dataset.calendarMonth==='2026-12'");
 for(const selector of ["[data-calendar-prev]","[data-calendar-next]","[data-calendar-current]","[data-calendar-apply]"]){
   const size=await evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");const r=e.getBoundingClientRect();return {w:r.width,h:r.height}})()");
   assert.ok(size.h>=44&&size.w>=44,JSON.stringify({selector,...size}));
 }
 await evaluate("document.querySelector('[data-calendar-next]').click()");
 await ready("document.querySelector('[data-calendar-page]')?.dataset.calendarMonth==='2027-01'");
 await evaluate("document.querySelector('[data-calendar-prev]').click()");
 await ready("document.querySelector('[data-calendar-page]')?.dataset.calendarMonth==='2026-12'");
 await evaluate("document.querySelector('[data-calendar-filters] select[name=price]').value='free';document.querySelector('[data-calendar-apply]').click()");
 await ready("new URLSearchParams(location.search).get('price')==='free' && document.querySelector('[data-calendar-filters] select[name=price]')?.value==='free'");
 await evaluate("document.querySelector('[data-calendar-next]').click()");
 await ready("document.querySelector('[data-calendar-page]')?.dataset.calendarMonth==='2027-01' && new URLSearchParams(location.search).get('price')==='free'");
 await evaluate("document.querySelector('[data-calendar-date=\\\"2027-01-01\\\"]').click()");
 await ready("document.querySelector('[data-calendar-page]')?.dataset.calendarDay==='2027-01-01' && !!document.querySelector('[data-calendar-results]') && new URLSearchParams(location.search).get('price')==='free'");
 await evaluate("document.querySelector('[data-calendar-reset]').click()");
 await ready("!new URLSearchParams(location.search).has('price') && document.querySelector('[data-calendar-page]')?.dataset.calendarDay==='2027-01-01'");
 await evaluate("document.querySelector('[data-calendar-all-days]').click()");
 await ready("document.querySelector('[data-calendar-page]')?.dataset.calendarDay===''");
 assert.ok(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+2"));
 await evaluate("window.scrollTo(0,0)");
 const calendarShot=await cmd("Page.captureScreenshot",{format:"png",captureBeyondViewport:false,fromSurface:true});
 await writeFile("qa-screenshots/calendar-controls-390.png",Buffer.from(calendarShot.data,"base64"));
 console.log("PASS calendar mobile month controls, preserved filters, selected date, reset and whole month");


 // Verify the founder's actual duplicate-tour regression using the public rows,
 // not simulated HTML. Original physical-session links remain intact.
 const poetryIds=["581bb912-ef4f-4984-a35e-e624869db922","d38b2ed6-fe3a-46fb-9c13-c7ccf64e412a","4c9e904e-a31d-4cd1-9728-0b077141d331"];
 const poetryRows=catalogue.events.filter(e=>poetryIds.includes(e.id));
 if(poetryRows.length>=2){
   await cmd("Page.navigate",{url:base+"/"});
   await ready("document.readyState==='complete' && !!document.querySelector('[data-discovery-home]')");
   const keys=await evaluate("[...document.querySelectorAll('[data-programme-card]')].map(e=>e.getAttribute('data-programme-card')).filter(Boolean)");
   assert.equal(new Set(keys).size,keys.length,"duplicate touring programme on home");
   const q=encodeURIComponent("第36屆中文詩詞創作比賽得獎作品巡迴展覽");
   const countExpr="Number(document.querySelector('[data-public-result-count]')?.dataset.publicResultCount)";
   const cardExpr="document.querySelectorAll('[data-programme-card=hkpl-poetry-36]').length";
   await cmd("Page.navigate",{url:base+"/events?q="+q});
   await ready(countExpr+"===1 && "+cardExpr+"===1");
   for(const row of poetryRows){
     await cmd("Page.navigate",{url:base+"/events?q="+q+"&district="+encodeURIComponent(row.district)});
     await ready(countExpr+"===1 && "+cardExpr+"===1 && !!document.querySelector('[data-programme-card=hkpl-poetry-36] a[href=\"/events/"+row.id+"\"]')");
   }
   const selected=poetryRows[0];
   await cmd("Page.navigate",{url:base+"/events/"+selected.id});
   await ready("!!document.querySelector('[data-programme-summary]') && document.querySelectorAll('[data-programme-session]').length==="+poetryRows.length);
   const sessionIds=await evaluate("[...document.querySelectorAll('[data-programme-session]')].map(e=>e.dataset.programmeSession).sort()");
   assert.deepEqual(sessionIds,poetryRows.map(e=>e.id).sort());
   for(const row of poetryRows){
     assert.ok(await evaluate("document.querySelector('[data-programme-session=\""+row.id+"\"]').innerText.includes("+JSON.stringify(row.district)+")"));
   }
   assert.ok(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+2"));
   await evaluate("document.querySelector('[data-programme-venues]').scrollIntoView({block:'start'})");
   const programmeShot=await cmd("Page.captureScreenshot",{format:"png",captureBeyondViewport:false,fromSurface:true});
   await writeFile("qa-screenshots/programme-venues-390.png",Buffer.from(programmeShot.data,"base64"));
   console.log("PASS multi-district home dedup, filtered venue links and actual detail sessions",JSON.stringify(sessionIds));
 } else console.log("SKIP live poetry browser fixture: fewer than two currently public venue rows; unit fixture remains mandatory");

}finally{socket?.close();proc.kill();await sleep(300);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
