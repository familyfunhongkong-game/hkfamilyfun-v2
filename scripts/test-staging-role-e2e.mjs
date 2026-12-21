import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readPublicSearchPages } from "./read-public-search-pages.mjs";
const url="https://gwoiocllrgdwuxzibcuu.supabase.co", base="http://127.0.0.1:3001";
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,url,"STAGING ONLY");
assert.equal(process.env.NEXT_PUBLIC_PUBLIC_FIRST_RELEASE,"false");
assert.ok(!process.env.RESEND_API_KEY,"No real email sending");
const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, service=process.env.HKFF_STAGING_SERVICE_KEY;
assert.ok(key&&service,"Dedicated staging credentials required");
const client=(k=key)=>createClient(url,k,{auth:{persistSession:false,autoRefreshToken:false}});
const seed=client(service), anon=client();
const tag="HKFF-QA-"+randomUUID().slice(0,12), password="Qz9!"+randomUUID();
const ids=[], sessions=[], cleanupErrors=[];
let merchantId,eventId,storagePath,chrome,socket,profile,bannerId,communityId,adminClient;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(r,label)=>{if(r.error)throw Error(label+": "+r.error.message);return r.data;};
const pass=label=>console.log("PASS "+label);
async function user(role,metadata={},confirm=false){
 const email=tag.toLowerCase()+"-"+role+"@example.com";
 const data=confirm?ok(await seed.auth.admin.generateLink({type:"signup",email,password,options:{data:metadata}}),"create signup token"):ok(await seed.auth.admin.createUser({email,password,email_confirm:true,user_metadata:metadata}),"create test account");
 const id=data.user.id;ids.push(id);
 const c=client();sessions.push(c);
 if(confirm){
   const verified=ok(await c.auth.verifyOtp({type:"signup",token_hash:data.properties.hashed_token}),"verify signup token");
   assert.ok(verified.session);pass("real email confirmation token (no mail sent)");
   await c.auth.signOut();
 }
 const auth=ok(await c.auth.signInWithPassword({email,password}),"password login "+role);
 assert.equal(auth.user.id,id);return {id,email,c,token:auth.session.access_token};
}
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+"/login")).ok)break;}catch{}await sleep(300);}
 const member=await user("member",{account_type:"member",display_name:tag},true);
 const admin=await user("admin",{account_type:"member",display_name:tag});adminClient=admin.c;
 ok(await seed.from("admin_users").insert({user_id:admin.id,email:admin.email,role:"admin",status:"active"}),"seed authorized admin");
 assert.equal(ok(await admin.c.rpc("is_platform_admin"),"admin permission"),true);
 assert.equal(ok(await member.c.rpc("is_platform_admin"),"member permission"),false);pass("real role isolation");
 const merchant=await user("merchant",{account_type:"merchant",display_name:tag,business_name:tag,contact_name:tag,contact_phone:"00000000",website_url:"https://example.com",terms_accepted:true,terms_accepted_at:new Date().toISOString(),terms_version:"2026-10-14",privacy_accepted:true,privacy_accepted_at:new Date().toISOString(),privacy_version:"2026-10-14"});
 const row=ok(await seed.from("merchants").select("id,status,terms_accepted_at,privacy_accepted_at").eq("owner_user_id",merchant.id).single(),"merchant trigger");
 merchantId=row.id;assert.equal(row.status,"pending");assert.ok(row.terms_accepted_at&&row.privacy_accepted_at);
 const blocked=await merchant.c.from("events").insert({merchant_id:merchantId,title_tc:tag,status:"draft"}).select("id");
 if(blocked.data?.length)eventId=blocked.data[0].id;
 assert.ok(blocked.error,"pending merchant draft blocked");pass("pending merchant cannot create event");
 const bin=spawnSync("bash",["-lc","command -v google-chrome || command -v chromium || command -v google-chrome-stable"],{encoding:"utf8"}).stdout.trim();assert.ok(bin);
 // Chrome startup is infrastructure, not a product assertion. Allow a bounded retry with diagnostics.
 let port, diagnostics="";
 for(let attempt=1;attempt<=2&&!port;attempt++){
  profile=await mkdtemp(join(tmpdir(),"hkff-role-"));
  chrome=spawn(bin,["--headless=new","--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:["ignore","ignore","pipe"]});
  chrome.stderr.on("data",chunk=>{diagnostics=(diagnostics+chunk.toString()).slice(-2000);});
  chrome.on("error",error=>{diagnostics=(diagnostics+" "+error.message).slice(-2000);});
  for(let i=0;i<200;i++){
   if(chrome.exitCode!==null||chrome.signalCode!==null)break;
   try{
    const candidate=(await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0];
    if(/^\d+$/.test(candidate)){const response=await fetch("http://127.0.0.1:"+candidate+"/json/list",{signal:AbortSignal.timeout(2000)});if(response.ok&&(await response.json()).some(x=>x.type==="page")){port=candidate;break;}}
   }catch{}
   await sleep(150);
  }
  if(!port){chrome.kill();await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});profile=undefined;console.warn("Chrome startup attempt "+attempt+" failed; "+diagnostics);}
 }
 assert.ok(port,"Chrome did not reach DevTools after two bounded attempts: "+diagnostics);
 const tabs=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
 socket=new WebSocket(tabs.find(x=>x.type==="page").webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.addEventListener("open",res,{once:true});socket.addEventListener("error",rej,{once:true});});
 let seq=0;const pending=new Map();
 socket.addEventListener("message",e=>{const m=JSON.parse(e.data);const f=pending.get(m.id);if(!f)return;pending.delete(m.id);m.error?f.reject(Error("CDP command failed")):f.resolve(m.result);});
 const cmd=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const r=await cmd("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error("Browser script error");return r.result.value;};
 const wait=async expression=>{for(let i=0;i<180;i++){try{if(await ev(expression))return;}catch{}await sleep(200);}throw Error("Browser wait failed: "+expression);};
 const go=async path=>{await cmd("Page.navigate",{url:base+path});await wait("location.pathname==="+JSON.stringify(path.split("?")[0])+" && document.readyState==='complete'");};
 await cmd("Page.enable");await cmd("Runtime.enable");

 // Exercise every currently returned public card in real Chromium, alongside the
 // independent API and full WebP byte/decode audit. No account/session is present.
 const {events:catalogue}=await readPublicSearchPages(async query=>{
  const response=await fetch(base+"/api/public/events/search"+query,{signal:AbortSignal.timeout(30000)});
  assert.equal(response.status,200,"Public catalogue API");
  return response.json();
 });
 assert.ok(catalogue.every(e=>e.series_membership_loaded),"Series memberships unavailable");
 const catalogueById=new Map(catalogue.map(e=>[e.id,e]));
 const groupFor=e=>e.series_id||e.id;
 const expectedGroups=new Set(catalogue.map(groupFor));
 assert.ok(expectedGroups.size>0,"Catalogue empty");
 for(const width of [390,1440]){
  await cmd("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:width<768});
  await go("/events");
  await wait("document.querySelectorAll('[data-event-cover-link]').length === "+expectedGroups.size+" && Number(document.querySelector('[data-public-result-count]')?.dataset.publicResultCount) === "+expectedGroups.size);
  const measured=await ev(`(async()=>{
   const links=[...document.querySelectorAll('[data-event-cover-link]')];
   for(const link of links){const image=link.querySelector('img');if(image)image.loading='eager';}
   await Promise.race([Promise.all(links.map(async link=>{try{await link.querySelector('img')?.decode();}catch{}})),new Promise(resolve=>setTimeout(resolve,30000))]);
   return links.map(link=>{
    const image=link.querySelector('img'),card=link.closest('article'),bounds=card.getBoundingClientRect(),imageBounds=image?.getBoundingClientRect();
    const label=link.querySelector('[data-ai-cover-label]');
    return {id:new URL(link.href).pathname.split('/').at(-1),source:image?.getAttribute('src'),decoded:!!(image?.naturalWidth&&image?.naturalHeight),visible:bounds.width>0&&bounds.left>=-1&&bounds.right<=document.documentElement.clientWidth+1&&imageBounds?.width>0&&imageBounds?.height>0,label:!!label&&label.getBoundingClientRect().width>0,alt:image?.alt||""};
   });
  })()`);
  const seen=new Set();const failures=[];
  for(const card of measured){
   const event=catalogueById.get(card.id);
   if(!event){failures.push({id:card.id,error:"Unexpected card"});continue;}
   const group=groupFor(event);
   if(seen.has(group))failures.push({id:card.id,error:"Duplicate series"});
   seen.add(group);
   if(card.source!==event.cover_image_url||!card.decoded||!card.visible||!card.alt)failures.push({id:card.id,error:"Cover path, decode, bounds or alt",source:card.source,decoded:card.decoded,visible:card.visible});
   if(card.source?.includes("/images/ai-event-covers/")&&!card.label)failures.push({id:card.id,error:"Missing AI disclosure"});
  }
  console.log("STAGING BROWSER CARD AUDIT",JSON.stringify({width,rendered:measured.length,expectedGroups:expectedGroups.size,decoded:measured.filter(c=>c.decoded).length,failed:failures,qualifiedRelease:false}));
  assert.deepEqual(failures,[],"Card-level browser failures");
  assert.equal(seen.size,expectedGroups.size,"Not all series visible");
  pass("all "+seen.size+" catalogue cards rendered and decoded at "+width+"px");
 }
 await cmd("Emulation.clearDeviceMetricsOverride");

 const login=async(path,u,loginPassword=password)=>{
  await cmd("Storage.clearDataForOrigin",{origin:base,storageTypes:"all"});await go(path);
  await wait("!!document.querySelector('input[type=email]') && !!document.querySelector('input[type=password]')");
  await ev("(()=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;for(const [type,value] of "+JSON.stringify([["email",u.email],["password",loginPassword]])+"){const input=document.querySelector('input[type='+type+']');setter.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));}return true;})()");
  await sleep(400);await ev("document.querySelector('form').requestSubmit()");
 };
 // Check the real staging settings independently of the UI fixtures below.
 const settings=await fetch(url+"/auth/v1/settings",{headers:{apikey:key},signal:AbortSignal.timeout(10000)});
 assert.ok(settings.ok,"Staging Auth settings unavailable");
 const {external}=await settings.json();
 for(const provider of ["google","facebook"]){
  assert.equal(typeof external?.[provider],"boolean");
  console.log("STAGING AUTH "+provider+" enabled="+external[provider]);
  if(!external[provider])continue;
  const start=new URL(url+"/auth/v1/authorize");
  start.searchParams.set("provider",provider);
  start.searchParams.set("redirect_to","https://hkfamilyfun-staging.vercel.app/member/account");
  const init=await fetch(start,{redirect:"manual",signal:AbortSignal.timeout(10000)});
  const destination=new URL(init.headers.get("location")||"about:blank");
  assert.ok(destination.protocol==="https:" && (provider==="google"?destination.hostname==="accounts.google.com":["www.facebook.com","facebook.com"].includes(destination.hostname)),"Provider redirect failed: "+provider);
  assert.equal(destination.searchParams.get("redirect_uri"),url+"/auth/v1/callback");
  console.log("STAGING AUTH "+provider+" redirect verified, consent not tested");
 }
 // Only the public provider listing is simulated. Never follow an external OAuth redirect.
 for (const enabled of [true, false]) {
  const source = `{
   const original = window.fetch.bind(window);
   window.fetch = (request, options) => {
    if (new URL(request.url || request, location.href).pathname !== "/auth/v1/settings") return original(request, options);
    document.documentElement.dataset.providerProbe = "done";
    return Promise.resolve(Response.json({external:{google:true,facebook:true}}, {status:${enabled ? 200 : 503}}));
   };
  }`;
  const {identifier}=await cmd("Page.addScriptToEvaluateOnNewDocument",{source});
  try {
   await go("/member/account");
   await wait("document.documentElement.dataset.providerProbe==='done' && !!document.querySelector('input[type=email]')");
   const googleMember="document.querySelector('[data-testid=member-google]')";
   if(enabled){
    await wait("!!"+googleMember);
    assert.equal(await ev(googleMember+".disabled"),true);
    await ev("document.querySelector('[data-testid=member-social-consent]').click()");
    await wait("!"+googleMember+".disabled");
   }
   assert.equal(await ev("!!"+googleMember),enabled);
   assert.equal(await ev("!!document.querySelector('[data-testid=member-facebook]')"),false);
   await ev("Array.from(document.querySelectorAll('main button')).find(b=>b.innerText==='註冊').click()");
   await wait("!!document.querySelector('form input[type=checkbox][required]')");
   assert.equal(await ev("document.querySelector('form input[type=checkbox]').checked"),false);
   assert.equal(await ev("document.querySelector('form input[type=password]').minLength"),8);
   await go("/member/account?mode=reset");
   await wait("location.search==='?mode=reset' && document.body.innerText.includes('重設連結已過期')");
   assert.equal(await ev("!!document.querySelector('form input[type=password]')"),false);
   for(const register of [false,true]){
    await go("/merchant/account?mode="+(register?"register":"login"));
    await wait("location.search === '?mode="+(register?"register":"login")+"' && document.documentElement.dataset.providerProbe === 'done' && !!document.querySelector('input[type=email]')");
    const google="Array.from(document.querySelectorAll('button')).find(b=>b.innerText.includes('Google'))";
    if(enabled) await wait("!!("+google+")");
    assert.equal(await ev("document.querySelector('main').innerText.includes('Facebook')"),false,"unreleased Facebook must not be advertised");
    assert.equal(await ev("!!("+google+")"),enabled);
    if(register){
     assert.equal(await ev("document.querySelector('button[type=submit]').disabled"),true);
     if(enabled) assert.equal(await ev("("+google+").disabled"),true);
     await ev("document.querySelector('input[type=checkbox][required]').click()");
     await wait("!document.querySelector('button[type=submit]').disabled");
     if(enabled) assert.equal(await ev("("+google+").disabled"),false);
    }
   }
  } finally { await cmd("Page.removeScriptToEvaluateOnNewDocument",{identifier}); }
 }
 pass("member social provider availability and consent (simulated settings), registration and expired recovery");
 pass("merchant login and registration provider visibility, consent and email fallback with simulated settings");
 await login("/admin/login",member);await wait("document.body.innerText.includes('沒有 HK Family Fun Admin 權限')");pass("member denied Admin via actual browser");
 await login("/admin/login",admin);await wait("location.pathname==='/admin'");pass("Admin browser login");
 await go("/admin/merchants?merchant_id="+merchantId);
 await wait("Array.from(document.querySelectorAll('article')).some(x=>x.innerText.includes("+JSON.stringify(tag)+"))");
 await ev("Array.from(document.querySelectorAll('article')).find(x=>x.innerText.includes("+JSON.stringify(tag)+")).querySelector('button[title=批准商戶]').click()");
 for(let i=0;i<60;i++){const r=ok(await seed.from("merchants").select("status").eq("id",merchantId).single(),"approval");if(r.status==="approved")break;await sleep(300);}
 assert.equal(ok(await seed.from("merchants").select("status").eq("id",merchantId).single(),"approval final").status,"approved");pass("Admin browser merchant approval");
 await login("/merchant/login",merchant);await wait("location.pathname.startsWith('/merchant/') && !location.pathname.includes('login') && !location.pathname.includes('account')");pass("approved merchant browser login");
 // Drop the first response only after a real staging write, then reload the tab.
 const retryCampaign=tag+" reload";
 const submitBrowserAd=async()=>{
  await wait("!!document.querySelector('[data-testid=ad-enquiry] input[required]')");
  await ev(`(()=>{const input=document.querySelector('[data-testid=ad-enquiry] input[required]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(retryCampaign)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await wait("!!document.querySelector('[data-testid=ad-enquiry] button[type=submit]:enabled')");
  await ev("document.querySelector('[data-testid=ad-enquiry] button[type=submit]').click()");
 };
 await go("/merchant/advertising");
 await ev(`(()=>{const real=window.fetch.bind(window);window.fetch=async(...args)=>{const response=await real(...args);if(args[0]==='/api/merchant-advertising-enquiry' && response.ok){window.lostAdResponse=await response.json();throw new TypeError('offline');}return response;};})()`);
 await submitBrowserAd();
 await wait("!!window.lostAdResponse?.order_id && document.body.innerText.includes('未能確認提交結果')");
 const savedId=await ev("window.lostAdResponse.order_id");
 await cmd("Page.reload");
 await wait("!window.lostAdResponse && document.readyState==='complete'");
 await submitBrowserAd();
 await wait("document.body.innerText.includes('已收到廣告查詢並安全儲存') && document.body.innerText.includes("+JSON.stringify(savedId)+")");
 const persisted=ok(await seed.from("merchant_advertising_orders").select("id").eq("merchant_id",merchantId).eq("campaign_name",retryCampaign),"reload retry");
 assert.deepEqual(persisted,[{id:savedId}]);
 pass("merchant browser lost response and reload preserve one saved order");
 const title=tag+" Event";
 const draft=ok(await merchant.c.from("events").insert({merchant_id:merchantId,title_tc:title,title_sc:title,title_en:title,title,short_description_tc:"Synthetic private staging test",status:"draft",start_date:"2030-01-15",end_date:"2030-01-15",venue_name:"Test Venue",district:"中西區",gallery_image_urls:[],price_display_mode:"free",price_label:"免費",is_free:true,cta_type:"none",registration_required:false}).select("id").single(),"draft");
 eventId=draft.id;
 storagePath=eventId+"/qa-cover.webp";
 const bytes=await readFile("public/images/ai-event-covers/mini-figures.webp");
 ok(await merchant.c.storage.from("event-images").upload(storagePath,bytes,{contentType:"image/webp",upsert:false}),"merchant image upload");
 const cover=merchant.c.storage.from("event-images").getPublicUrl(storagePath).data.publicUrl;
 assert.ok((await fetch(cover)).ok);ok(await merchant.c.from("events").update({cover_image_url:cover}).eq("id",eventId).select("id").single(),"save cover");
 // Real merchant browser regression: original multiline copy, safe fill and save-before-preview.
 const copy=tag+" promotional copy\n\n🎄 Synthetic staging text\n活動名稱：Should not overwrite existing title\n地址：QA Test Address\n";
 await go("/merchant/events/"+eventId+"/edit");
 await wait("!!document.querySelector('#merchant-promotional-copy') && !document.querySelector('#merchant-promotional-copy').disabled");
 await ev("(()=>{const t=document.querySelector('#merchant-promotional-copy');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,"+JSON.stringify(copy)+");t.dispatchEvent(new Event('input',{bubbles:true}));return true;})()");
 await wait("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('從宣傳稿補入空白欄位')&&!b.disabled)");
 await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('從宣傳稿補入空白欄位')).click()");
 await wait("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('儲存並預覽 Preview')&&!b.disabled)");
 await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('儲存並預覽 Preview')).click()");
 await wait("location.pathname==="+JSON.stringify("/merchant/events/"+eventId+"/preview")+" && document.body.innerText.includes("+JSON.stringify(tag+" promotional copy")+")");
 const savedCopy=ok(await merchant.c.from("events").select("title_tc,description_tc,status,address").eq("id",eventId).single(),"merchant preview persisted original");
 assert.equal(savedCopy.title_tc,title,"existing event name must not be overwritten");
 assert.equal(savedCopy.description_tc,copy,"promotional copy including line breaks must be saved intact");
 assert.equal(savedCopy.address,"QA Test Address","explicit empty field filled");
 assert.equal(savedCopy.status,"draft","preview must not submit or publish");
 pass("merchant browser paste, safe field fill and save-before-preview");
 ok(await merchant.c.from("events").update({status:"submitted"}).eq("id",eventId).select("id").single(),"submit");
 assert.equal((await anon.from("public_events_i18n").select("id").eq("id",eventId).maybeSingle()).data,null);
 const publishedStatus="published";
 await merchant.c.from("events").update({status:publishedStatus}).eq("id",eventId);
 assert.equal(ok(await seed.from("events").select("status").eq("id",eventId).single(),"verify self publish blocked").status,"submitted");
 pass("merchant draft upload submit and self publish blocked");
 const now=new Date().toISOString();
 ok(await admin.c.from("events").update({status:"approved",approved_at:now,reviewed_at:now}).eq("id",eventId).select("id").single(),"authenticated admin event approval");
 ok(await admin.c.from("events").update({status:publishedStatus,reviewed_at:now}).eq("id",eventId).select("id").single(),"authenticated admin event publication");
 assert.equal(ok(await anon.from("public_events_i18n").select("id").eq("id",eventId).single(),"public staging catalogue").id,eventId);pass("real authenticated Admin publication and anonymous catalogue");
 await login("/member/account",member);await wait("!!document.querySelector('[data-testid=member-dashboard]')");
 await wait("!!document.querySelector('[data-testid=member-event-select] option[value="+JSON.stringify(eventId)+"]')");
 await ev("(()=>{const s=document.querySelector('[data-testid=member-event-select]');s.value="+JSON.stringify(eventId)+";s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()");
 await wait("!document.querySelector('[data-testid=member-save]').disabled");
 await ev("document.querySelector('[data-testid=member-save]').click()");
 await wait("!!document.querySelector('[data-saved-id="+JSON.stringify(eventId)+"]')");
 await cmd("Page.reload");await wait("!!document.querySelector('[data-saved-id="+JSON.stringify(eventId)+"]')");
 assert.equal(ok(await member.c.from("user_saved_events").select("event_id").eq("event_id",eventId).single(),"saved event").event_id,eventId);
 const other=ok(await merchant.c.from("user_saved_events").select("event_id").eq("user_id",member.id),"other account read");assert.equal(other.length,0);
 await ev("document.querySelector('[data-saved-id="+JSON.stringify(eventId)+"] button').click()");
 await wait("!document.querySelector('[data-saved-id="+JSON.stringify(eventId)+"]')");
 pass("member browser login, add, reload persistence, isolation, remove");
 await wait("document.querySelector('[data-testid=account-menu]')?.textContent.includes('帳戶')");
 for(const width of [320,375,390,768,1440]){
  await cmd("Emulation.setDeviceMetricsOverride",{width,height:880,deviceScaleFactor:1,mobile:width<768});
  await ev("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
  assert.ok(await ev("document.querySelector('[data-testid=account-menu]').getBoundingClientRect().right <= innerWidth + 1"),"account menu width "+width);
  assert.ok(await ev("document.querySelector('[data-testid=member-dashboard]').getBoundingClientRect().right <= innerWidth + 1 && document.querySelector('[data-testid=member-event-select]').getBoundingClientRect().right <= innerWidth + 1"),"member width "+width);
 }
 await cmd("Emulation.clearDeviceMetricsOverride");
 pass("member dashboard and selector fit 320, 375, 390, 768, 1440");
 const nickname=tag+" Parent";
 await wait("!!document.querySelector('[data-testid=member-name]:enabled')");
 await ev(`(()=>{const input=document.querySelector('[data-testid=member-name]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(nickname)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await ev("document.querySelector('[data-testid=member-name-save]').click()");
 await wait("document.body.innerText.includes('稱呼已儲存')");
 await ev("(()=>{const s=document.querySelector('[data-testid=member-district]');s.value='中西區';s.dispatchEvent(new Event('change',{bubbles:true}));})()");
 await ev("document.querySelector('[data-testid=member-prefs-save]').click()");
 await wait("document.body.innerText.includes('活動偏好已儲存')");
 const privatePrefs=ok(await merchant.c.from("user_event_preferences").select("user_id").eq("user_id",member.id),"cross-account preferences");
 assert.equal(privatePrefs.length,0);
 await ev("document.querySelector('[data-testid=member-logout]').click()");
 await wait("!!document.querySelector('input[type=email]') && !document.querySelector('[data-testid=member-dashboard]')");
 await wait("document.querySelector('[data-testid=account-menu]')?.textContent.includes('登入')");
 await go("/login");
 await login("/member/account",member);
 await wait("document.querySelector('[data-testid=member-name]')?.value==="+JSON.stringify(nickname)+" && document.querySelector('[data-testid=member-district]')?.value==='中西區'");
 await wait("!!document.querySelector('[data-testid=member-event-select] option[value="+JSON.stringify(eventId)+"]')");
 assert.ok(await ev("Array.from(document.links).some(a=>a.pathname==='/data-deletion')"));
 pass("member profile, district filter, preference isolation, local logout and fresh login");
 // Community real browser member -> pending -> Admin browser moderation -> anonymous.
 await go("/community");
 await wait("!!document.querySelector('[data-testid=community-submit]')");
 await ev("(()=>{const inputs=[['community-name',"+JSON.stringify(tag)+"],['community-title',"+JSON.stringify(tag+" Community")+"],['community-body','Synthetic staging-only contribution']];for(const [id,value] of inputs){const el=document.querySelector('[data-testid='+id+']');const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));}document.querySelector('[data-testid=community-submit] input[type=checkbox]').click();return true;})()");
 await sleep(350);await ev("document.querySelector('[data-testid=community-submit]').requestSubmit()");
 await wait("document.querySelector('[data-testid=community-own]')?.innerText.includes("+JSON.stringify(tag+" Community")+")");
 const tip=ok(await member.c.from("community_tips").select("id,status").eq("author_id",member.id).eq("title",tag+" Community").single(),"community submission");
 communityId=tip.id;assert.equal(tip.status,"pending");
 assert.equal((await anon.from("community_tips").select("id").eq("id",communityId).maybeSingle()).data,null);
 assert.equal((await merchant.c.from("community_tips").select("id").eq("id",communityId).maybeSingle()).data,null);
 await member.c.from("community_tips").update({status:"approved"}).eq("id",communityId);
 assert.equal(ok(await member.c.from("community_tips").select("status").eq("id",communityId).single(),"self review blocked").status,"pending");
 pass("member browser community submission, pending isolation, self approval blocked");
 await login("/admin/login",admin);await wait("location.pathname==='/admin'");await go("/admin/community");
 await wait("!!document.querySelector('[data-community-review="+JSON.stringify(communityId)+"]')");
 await ev("document.querySelector('[data-community-review="+JSON.stringify(communityId)+"] [data-testid=community-approve]').click()");
 await wait("!document.querySelector('[data-community-review="+JSON.stringify(communityId)+"]')");
 assert.equal(ok(await anon.from("community_tips").select("status").eq("id",communityId).single(),"public approved community").status,"approved");
 pass("Admin browser moderation and public approved post");
 ok(await merchant.c.from("community_tip_likes").insert({post_id:communityId,user_id:merchant.id}),"like");
 const reply=ok(await merchant.c.from("community_tip_replies").insert({post_id:communityId,author_id:merchant.id,display_name:tag,body:"Synthetic reply",status:"pending"}).select("id").single(),"reply");
 assert.equal((await anon.from("community_tip_replies").select("id").eq("id",reply.id).maybeSingle()).data,null);
 ok(await admin.c.from("community_tip_replies").update({status:"approved",reviewed_by:admin.id,reviewed_at:new Date().toISOString()}).eq("id",reply.id).select("id").single(),"review reply");
 assert.equal(ok(await anon.from("community_tip_replies").select("id").eq("id",reply.id).single(),"public reply").id,reply.id);
 ok(await merchant.c.from("community_tip_likes").delete().eq("post_id",communityId).eq("user_id",merchant.id),"unlike");
 pass("approved reply and like/unlike lifecycle");
 
 for (const invalid of [null,{request_id:randomUUID(),promotion_type:"home_banner",campaign_name:tag,preferred_start:"2027-02-30"}]) {
  const rejected=await fetch(base+"/api/merchant-advertising-enquiry",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+merchant.token},body:JSON.stringify(invalid)});
  assert.equal(rejected.status,400);
 }
 pass("invalid advertising date and null payload return 400");
 const request_id=randomUUID();const submitEnquiry=campaign_name=>fetch(base+"/api/merchant-advertising-enquiry",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+merchant.token},body:JSON.stringify({request_id,promotion_type:"home_banner",campaign_name})});
 const response=await submitEnquiry(tag);
 assert.ok(response.ok,"advertising enquiry HTTP "+response.status);
 const order=ok(await seed.from("merchant_advertising_orders").select("id,status").eq("request_id",request_id).single(),"stored enquiry");
 assert.equal(order.status,"enquiry");pass("real advertising API saved enquiry; no payment");

 const initial=await response.json();
 assert.equal(initial.saved,true);
 assert.equal(initial.admin_notification_sent,false);
 assert.ok(initial.notification_warning);
 const replay=await submitEnquiry(tag);
 assert.equal(replay.status,200);
 const replayBody=await replay.json();
 assert.equal(replayBody.order_id,order.id);
 assert.equal(replayBody.replayed,true);
 const conflict=await submitEnquiry(tag+"-changed");
 assert.equal(conflict.status,409);
 const remaining=ok(await seed.from("merchant_advertising_orders").select("id,campaign_name").eq("request_id",request_id),"retry count");
 assert.deepEqual(remaining,[{id:order.id,campaign_name:tag}]);
 pass("saved enquiry survives unavailable email, identical retry and mismatched replay");
 // Isolated manual settlement, no real money. Actual browser admin order controls.
 const banner=ok(await admin.c.from("promo_banners").insert({title:tag,internal_name:tag,headline_tc:tag,headline_en:tag,image_url:cover,target_url:"/events/"+eventId,placement:"home_top",status:"draft",is_paid:false,sponsor_name:tag,priority:0}).select("id").single(),"draft banner");
 bannerId=banner.id;
 assert.equal((await anon.from("promo_banners").select("id").eq("id",bannerId).maybeSingle()).data,null);
 const bad=await admin.c.from("promo_banners").update({status:"active"}).eq("id",bannerId);
 assert.ok(bad.error,"unpaid sponsor activation must fail");
 await merchant.c.from("merchant_advertising_orders").update({status:"paid",payment_status:"paid",paid_at:new Date().toISOString()}).eq("id",order.id);
 assert.equal(ok(await seed.from("merchant_advertising_orders").select("status").eq("id",order.id).single(),"merchant pay gate").status,"enquiry");
 await go("/admin/advertising");
 await wait("!!document.querySelector('[data-ad-order="+JSON.stringify(order.id)+"]')");
 await ev("document.querySelector('[data-ad-order="+JSON.stringify(order.id)+"] [data-testid=ad-manage]').click()");
 await wait("!!document.querySelector('[data-testid=ad-status]')");
 const set=async(id,value)=>{await ev("(()=>{const el=document.querySelector('[data-testid="+id+"]');const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,"+JSON.stringify(value)+");el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));return true;})()");await sleep(120);};
 const save=async(status)=>{await ev("document.querySelector('[data-testid=ad-save]').click()");for(let i=0;i<80;i++){const a=ok(await seed.from("merchant_advertising_orders").select("status").eq("id",order.id).single(),"order stage");if(a.status===status){await sleep(900);return;}await sleep(200);}throw Error("Order stage not saved: "+status);};
 await set("ad-status","quoted");await set("ad-quote","100");await set("ad-banner",bannerId);await save("quoted");
 await set("ad-status","payment_pending");await set("ad-payment","pending");await save("payment_pending");
 await set("ad-status","paid");await set("ad-payment","paid");await save("paid");
 const hkTime=(ms)=>new Date(ms+8*3600_000).toISOString().slice(0,16);
 await set("ad-start",hkTime(Date.now()-3600_000));await set("ad-end",hkTime(Date.now()+3600_000));await set("ad-status","scheduled");await save("scheduled");
 assert.equal((await anon.from("promo_banners").select("id").eq("id",bannerId).maybeSingle()).data,null);
 await set("ad-status","live");await save("live");
 assert.equal(ok(await anon.from("promo_banners").select("id").eq("id",bannerId).single(),"paid active visible").id,bannerId);
 await go("/");await wait("document.body.innerText.includes("+JSON.stringify(tag)+")");
 pass("manual quote, payment confirmation, scheduling and live homepage sponsored placement");
 await go("/admin/advertising");await wait("!!document.querySelector('[data-ad-order="+JSON.stringify(order.id)+"]')");await ev("document.querySelector('[data-ad-order="+JSON.stringify(order.id)+"] [data-testid=ad-manage]').click()");await wait("!!document.querySelector('[data-testid=ad-status]')");
 await set("ad-status","completed");await save("completed");
 assert.equal((await anon.from("promo_banners").select("id").eq("id",bannerId).maybeSingle()).data,null);
 pass("completed ad removed from public display");

 await login("/member/account",member);
 await wait("document.querySelector('[data-testid=member-dashboard]') && document.body.innerText.includes('收到回覆') && document.body.innerText.includes('投稿已發布')");
 await ev("document.querySelector('[data-testid=member-read-all]').click()");
 await wait("document.querySelector('[data-testid=member-unread]')?.innerText==='0 則未讀'");
 await ev("window.beforeInboxReload=true");
 await cmd("Page.reload");
 await wait("!window.beforeInboxReload && document.body.innerText.includes('收到回覆') && document.querySelector('[data-testid=member-unread]')?.innerText==='0 則未讀'");
 await ev("document.querySelector('[data-testid=member-notification] button').click()");
 await wait("document.querySelector('[data-testid=member-unread]')?.innerText==='1 則未讀'");
 pass("member approved post and reply inbox, mark all, reload and mark unread");
 const denied=await fetch(base+"/api/google-calendar/callback?state=qa&error=access_denied",{redirect:"manual",headers:{cookie:"hkff_google_oauth_state=qa"}});
 const deniedUrl=new URL(denied.headers.get("location"),base);
 assert.equal(deniedUrl.pathname,"/planner");
 assert.equal(deniedUrl.searchParams.get("calendar"),"denied");
 assert.ok(denied.headers.get("set-cookie")?.includes("hkff_google_oauth_state="));
 await go("/planner?calendar=denied");
 await wait("document.querySelector('[data-testid=calendar-issue]')?.textContent.includes('未獲 Google 日曆授權')");
 pass("calendar denial returns to manual planner with visible warning (simulated callback)");
 const invalidCalendar=await fetch(base+"/api/google-calendar/callback?state=invalid&code=invalid",{redirect:"manual"});
 assert.equal(new URL(invalidCalendar.headers.get("location"),base).searchParams.get("calendar"),"error");
 assert.ok(invalidCalendar.headers.get("set-cookie")?.includes("hkff_google_oauth_state="));
 const disconnect=await fetch(base+"/api/google-calendar/disconnect",{method:"POST"});
 assert.equal((await disconnect.json()).disconnected,true);
 pass("calendar invalid callback and disconnect cookie handling without provider authorization");

 const recovery=ok(await seed.auth.admin.generateLink({type:"recovery",email:member.email}),"recovery token");
 const rc=client();sessions.push(rc);const recovered=ok(await rc.auth.verifyOtp({type:"recovery",token_hash:recovery.properties.hashed_token}),"verify recovery");
 const next=password+"Next";
 // Drive the actual recovery form with a disposable staging session. Never print the fragment.
 await cmd("Storage.clearDataForOrigin",{origin:base,storageTypes:"all"});
 await go("/login");
 const recoveryFragment=new URLSearchParams({type:"recovery",access_token:recovered.session.access_token,refresh_token:recovered.session.refresh_token,expires_in:String(recovered.session.expires_in),token_type:"bearer"});
 await cmd("Page.navigate",{url:base+"/member/account?mode=reset#"+recoveryFragment});
 await wait("location.pathname==='/member/account' && !!document.querySelector('input[autocomplete=new-password]') && document.body.innerText.includes('更新密碼')");
 const resetPair=async (first,second)=>{
  await ev(`(()=>{const inputs=document.querySelectorAll('input[autocomplete=new-password]');const values=${JSON.stringify([first,second])};inputs.forEach((input,i)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,values[i]);input.dispatchEvent(new Event('input',{bubbles:true}));});})()`);
  await ev("document.querySelector('form').requestSubmit()");
 };
 await resetPair(next,password);
 await wait("document.body.innerText.includes('兩次輸入的新密碼不一致')");
 await resetPair(password,password);
 await wait("document.body.innerText.includes('新密碼不能與目前密碼相同')");
 await resetPair(next,next);
 await wait("document.body.innerText.includes('密碼已更新') && !location.hash && !location.search");
 await ev("document.querySelector('[data-testid=member-logout]').click()");
 await wait("!!document.querySelector('input[type=email]') && !document.querySelector('[data-testid=member-dashboard]')");
 await wait("document.querySelector('[data-testid=account-menu]')?.textContent.includes('登入')");
 await go("/login");
 await login("/member/account",member);
 await wait("document.body.innerText.includes('電郵或密碼不正確')");
 await go("/login");
 await login("/member/account",member,next);
 await wait("document.querySelector('[data-testid=member-district]')?.value==='中西區'");
 await wait("document.querySelector('[data-testid=account-menu]')?.textContent.includes('帳戶')");
 await ev("document.querySelector('[data-testid=account-menu]').click()");
 await wait("document.querySelector('header details[open] a[href=\"/member/account\"]')?.textContent.includes('會員帳戶')");
 await ev("document.querySelector('header details[open] a[href=\"/member/account\"]').click()");
 await wait("!document.querySelector('header details[open]')");
 pass("member account menu follows login, logout and recovery");
 pass("real recovery, mismatch and reuse rejected, browser logout, old rejected, new login restores district (no mail sent)");
}finally{
 socket?.close();chrome?.kill();if(profile)await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
 async function clean(label,fn){try{ok(await fn(),label);}catch(e){cleanupErrors.push(label+": "+e.message);}}
 // Delete the exact synthetic banner using its authorized Admin session, not the deliberately restricted service API.
 if(bannerId)await clean("banner",async()=>{assert.ok(adminClient);const result=await adminClient.from("promo_banners").delete().eq("id",bannerId).eq("internal_name",tag).select("id");if(!result.error)assert.equal(result.data.length,1,"banner cleanup affected exactly one fixture");return result;});
 for(const s of sessions)await s.auth.signOut().catch(()=>{});
 if(ids.length)await clean("saved",()=>seed.from("user_saved_events").delete().in("user_id",ids));
 if(eventId)await clean("event notifications",()=>seed.from("platform_notifications").delete().eq("event_id",eventId));
 if(merchantId){await clean("merchant notifications",()=>seed.from("platform_notifications").delete().eq("merchant_id",merchantId));await clean("orders",()=>seed.from("merchant_advertising_orders").delete().eq("merchant_id",merchantId));}

 if(storagePath)await clean("storage",()=>seed.storage.from("event-images").remove([storagePath]));
 if(eventId)await clean("event",()=>seed.from("events").delete().eq("id",eventId));
 if(merchantId)await clean("merchant",()=>seed.from("merchants").delete().eq("id",merchantId));
 // Audit history is intentionally append-only, even to the service API. Never weaken it for tests.
 // Synthetic audit entries retain the QA tag and no real customer information.
 if(merchantId){const denied=await seed.from("merchant_change_history").delete().eq("merchant_id",merchantId);if(!denied.error||denied.error.code!=="42501")cleanupErrors.push("Expected append-only audit permission denial");else pass("append-only synthetic audit retained");}
 if(ids.length){await clean("actors",()=>seed.from("platform_notifications").delete().in("actor_user_id",ids));await clean("admin membership",()=>seed.from("admin_users").delete().in("user_id",ids));await clean("profiles",()=>seed.from("profiles").delete().in("id",ids));}
 // Delete post author first (cascades community replies/likes), then remaining users; admin last.
 for(const id of [ids[0],ids[2],ids[1]].filter(Boolean))await clean("auth user",()=>seed.auth.admin.deleteUser(id));
 if(communityId){const remaining=await anon.from("community_tips").select("id").eq("id",communityId).maybeSingle();if(remaining.error||remaining.data)cleanupErrors.push("Community fixture still publicly visible");}
 if(eventId){const r=ok(await seed.from("events").select("id").eq("id",eventId),"verify event cleanup");assert.equal(r.length,0);}
 if(merchantId){const r=ok(await seed.from("merchants").select("id").eq("id",merchantId),"verify merchant cleanup");assert.equal(r.length,0);const o=ok(await seed.from("merchant_advertising_orders").select("id").eq("merchant_id",merchantId),"verify order cleanup");assert.equal(o.length,0);}
 assert.equal(cleanupErrors.length,0,cleanupErrors.join("; "));pass("isolated operational fixture cleanup; synthetic audit preserved");
}
