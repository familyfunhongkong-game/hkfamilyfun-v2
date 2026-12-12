import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import sharp from "sharp";
import { storedAiCover } from "../lib/events/editorial-cover-location.mjs";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
let merchantId,eventId,storagePath,editorialTestPath,chrome,socket,profile,bannerId,communityId,adminClient;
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
 const browserEnv = { ...process.env };
 delete browserEnv.HKFF_STAGING_SERVICE_KEY;
 let debuggerUrl;
 let launchFailure;
 for (let attempt = 1; attempt <= 2; attempt++) {
   profile = await mkdtemp(join(tmpdir(), "hkff-role-"));
   chrome = spawn(bin, [
     "--headless=new", "--no-sandbox", "--disable-dev-shm-usage",
     "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank",
   ], { stdio: "ignore", env: browserEnv });
   let spawnError;
   chrome.once("error", (error) => { spawnError = error; });
   const deadline = Date.now() + 30_000;
   while (!spawnError && chrome.exitCode === null && chrome.signalCode === null && Date.now() < deadline) {
     try {
       const port = (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
       if (/^\d+$/.test(port)) {
         const response = await fetch("http://127.0.0.1:" + port + "/json/list", {
           signal: AbortSignal.timeout(1_000),
         });
         if (response.ok) {
           const tabs = await response.json();
           debuggerUrl = tabs.find((tab) => tab.type === "page")?.webSocketDebuggerUrl;
           if (debuggerUrl) break;
         }
       }
     } catch {
       // Chromium has started writing its profile but the debugger may still be initializing.
     }
     await sleep(150);
   }
   if (debuggerUrl) break;
   launchFailure = spawnError?.code ?? chrome.exitCode ?? chrome.signalCode ?? "debugger timeout";
   chrome.kill();
   await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
   console.warn(`Chromium startup attempt ${attempt} failed: ${launchFailure}`);
 }
 assert.ok(debuggerUrl, `Chromium did not expose a page debugger: ${launchFailure}`);
 socket = new WebSocket(debuggerUrl);
 await new Promise((res,rej)=>{socket.addEventListener("open",res,{once:true});socket.addEventListener("error",rej,{once:true});});
 let seq=0;const pending=new Map();
 socket.addEventListener("message",e=>{const m=JSON.parse(e.data);const f=pending.get(m.id);if(!f)return;pending.delete(m.id);m.error?f.reject(Error("CDP command failed")):f.resolve(m.result);});
 const cmd=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const r=await cmd("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error("Browser script error");return r.result.value;};
 const wait=async expression=>{for(let i=0;i<180;i++){try{if(await ev(expression))return;}catch{}await sleep(200);}throw Error("Browser wait failed: "+expression);};
 const go=async path=>{await cmd("Page.navigate",{url:base+path});await wait("location.pathname==="+JSON.stringify(path.split("?")[0])+" && document.readyState==='complete'");};
 await cmd("Page.enable");await cmd("Runtime.enable");
 const login=async(path,u)=>{
  await cmd("Storage.clearDataForOrigin",{origin:base,storageTypes:"all"});await go(path);
  await wait("!!document.querySelector('input[type=email]') && !!document.querySelector('input[type=password]')");
  await ev("(()=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;for(const [type,value] of "+JSON.stringify([["email",u.email],["password",password]])+"){const input=document.querySelector('input[type='+type+']');setter.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));}return true;})()");
  await sleep(400);await ev("document.querySelector('form').requestSubmit()");
 };
 await login("/admin/login",member);await wait("document.body.innerText.includes('沒有 HK Family Fun Admin 權限')");pass("member denied Admin via actual browser");
 await login("/admin/login",admin);await wait("location.pathname==='/admin'");pass("Admin browser login");
 await go("/admin/merchants?merchant_id="+merchantId);
 await wait("Array.from(document.querySelectorAll('article')).some(x=>x.innerText.includes("+JSON.stringify(tag)+"))");
 await ev("Array.from(document.querySelectorAll('article')).find(x=>x.innerText.includes("+JSON.stringify(tag)+")).querySelector('button[title=批准商戶]').click()");
 for(let i=0;i<60;i++){const r=ok(await seed.from("merchants").select("status").eq("id",merchantId).single(),"approval");if(r.status==="approved")break;await sleep(300);}
 assert.equal(ok(await seed.from("merchants").select("status").eq("id",merchantId).single(),"approval final").status,"approved");pass("Admin browser merchant approval");
 await login("/merchant/login",merchant);await wait("location.pathname.startsWith('/merchant/') && !location.pathname.includes('login') && !location.pathname.includes('account')");pass("approved merchant browser login");
 const title=tag+" Event";
 const draft=ok(await merchant.c.from("events").insert({merchant_id:merchantId,title_tc:title,title_sc:title,title_en:title,title,short_description_tc:"Synthetic private staging test",status:"draft",start_date:"2030-01-15",end_date:"2030-01-15",venue_name:"Test Venue",district:"中西區",gallery_image_urls:[],price_display_mode:"free",price_label:"免費",is_free:true,cta_type:"none",registration_required:false}).select("id").single(),"draft");
 eventId=draft.id;
 storagePath=eventId+"/qa-cover.webp";
 const bytes=await readFile("public/images/ai-event-covers/mini-figures.webp");
 ok(await merchant.c.storage.from("event-images").upload(storagePath,bytes,{contentType:"image/webp",upsert:false}),"merchant image upload");
 const cover=merchant.c.storage.from("event-images").getPublicUrl(storagePath).data.publicUrl;
 assert.ok((await fetch(cover)).ok);ok(await merchant.c.from("events").update({cover_image_url:cover}).eq("id",eventId).select("id").single(),"save cover");

 // Real merchant edit browser: dispatch native clipboard event with both MIME representations.
 // This synthetic payload tests formatting without storing the organizer's outdated ticket prices.
 const emojiUrl="https://fonts.gstatic.com/s/e/notoemoji/17.0/1f575_fe0f_200d_2642_fe0f/32.png";
 const plainPress="🎄 Synthetic Christmas family event\nFree Entry! QA fixture only.\n\n📅 Dates: 15 January 2030\n🔗 https://example.com/programme";
 const richPress='<div>🎄 Synthetic Christmas family event</div><div>Free Entry! QA fixture only.</div><div><br></div><div><img src="'+emojiUrl+'"> Kids mission / 親子歷奇</div><div>📅 Dates: 15 January 2030</div><div>🔗 <a href="https://example.com/programme">Official programme</a></div><script>window.hkffPasteExecuted=true</script>';
 const expectedPress="🎄 Synthetic Christmas family event\nFree Entry! QA fixture only.\n\n🕵️‍♂️ Kids mission / 親子歷奇\n📅 Dates: 15 January 2030\n🔗 Official programme (https://example.com/programme)";
 await go("/merchant/events/"+eventId+"/edit");
 await wait("Array.from(document.querySelectorAll('button')).some(b=>b.innerText.includes('6. 內容提交'))");
 await ev("Array.from(document.querySelectorAll('button')).find(b=>b.innerText.includes('6. 內容提交')).click()");
 const field="[data-event-copy-editor] textarea";
 await wait("!!document.querySelector("+JSON.stringify(field)+")&&!document.querySelector("+JSON.stringify(field)+").disabled");
 const pastePress=async(plain,html)=>ev("(()=>{const node=document.querySelector("+JSON.stringify(field)+");node.focus();node.select();const clipboardData=new DataTransfer();clipboardData.setData('text/plain',"+JSON.stringify(plain)+");if("+JSON.stringify(Boolean(html))+")clipboardData.setData('text/html',"+JSON.stringify(html)+");node.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));return true;})()");
 await pastePress(plainPress,"");
 await wait("document.querySelector("+JSON.stringify(field)+")?.value==="+JSON.stringify(plainPress));
 await wait("!document.querySelector("+JSON.stringify(field)+").disabled");
 await pastePress(plainPress,richPress);
 await wait("document.querySelector("+JSON.stringify(field)+")?.value==="+JSON.stringify(expectedPress));
 assert.equal(await ev("Boolean(window.hkffPasteExecuted)"),false,"pasted script did not execute");
 await ev("Array.from(document.querySelectorAll('[data-event-copy-editor] button')).find(b=>b.innerText==='預覽貼上內容').click()");
 await wait("Array.from(document.querySelectorAll('[data-event-copy-editor] [data-event-copy]')).some(e=>e.textContent==="+JSON.stringify(expectedPress)+" && e.querySelector('a[href=\"https://example.com/programme\"]'))");
 await wait("!document.querySelector('[data-testid=event-save-preview]').disabled");
 await ev("document.querySelector('[data-testid=event-save-preview]').click()");
 await wait("location.pathname==="+JSON.stringify("/merchant/events/"+eventId+"/preview"));
 await wait("Array.from(document.querySelectorAll('[data-event-copy]')).some(e=>e.textContent==="+JSON.stringify(expectedPress)+" && e.querySelector('a[href=\"https://example.com/programme\"]'))");
 const persisted=ok(await merchant.c.from("events").select("description_tc,status").eq("id",eventId).single(),"saved organizer press copy");
 assert.equal(persisted.description_tc,expectedPress);assert.equal(persisted.status,"draft");
 assert.equal((await anon.from("public_events_i18n").select("id").eq("id",eventId).maybeSingle()).data,null);
 await cmd("Page.reload");
 await wait("Array.from(document.querySelectorAll('[data-event-copy]')).some(e=>e.textContent==="+JSON.stringify(expectedPress)+")");
 pass("merchant browser plain and HTML clipboard paste, emoji recovery, safe URL, save and reload preview, draft private");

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
 await cmd("Storage.clearDataForOrigin",{origin:base,storageTypes:"all"});
 await go("/events/"+eventId);
 await wait("document.querySelector('[data-event-detail] h1')?.textContent.includes("+JSON.stringify(title)+")");
 await wait("Array.from(document.querySelectorAll('[data-event-detail] img')).some(image=>image.src==="+JSON.stringify(cover)+" && image.complete && image.naturalWidth>0)");
 pass("published event details and uploaded cover render in an anonymous browser");
 await wait("Array.from(document.querySelectorAll(\'[data-event-detail] [data-event-copy]\')).some(e=>e.textContent==="+JSON.stringify(expectedPress)+" && e.querySelector(\'a[href=\"https://example.com/programme\"]\'))");
 assert.equal(await ev("Boolean(window.hkffPasteExecuted)"),false);
 pass("same merchant-pasted description and safe link on actual public detail after approval");
 // Exercise the actual independent image pipeline on the existing synthetic event.
 // Random, non-personal pixels produce unique bytes; no real event image is changed.
 const fixtureBytes=await sharp(randomBytes(480*270*3),{raw:{width:480,height:270,channels:3}}).webp({quality:60}).toBuffer();
 const fixtureDigest=createHash("sha256").update(fixtureBytes).digest("hex");
 const fixtureName=fixtureDigest+".webp";
 const fixturePath="editorial-ai/v1/"+fixtureName;
 const bucket=seed.storage.from("event-images");
 const existing=ok(await bucket.list("editorial-ai/v1",{search:fixtureName,limit:10}),"check unused exact fixture path");
 assert.ok(!existing.some(x=>x.name===fixtureName),"Refuse to modify an existing editorial object");
 editorialTestPath=fixturePath;
 for(const [role,actor] of [["anonymous",anon],["member",member.c],["merchant",merchant.c]]){
   const denied=await actor.storage.from("event-images").upload(fixturePath,fixtureBytes,{contentType:"image/webp",upsert:false});
   assert.ok(denied.error,role+" must not upload editorial assets");
 }
 ok(await admin.c.storage.from("event-images").upload(fixturePath,fixtureBytes,{contentType:"image/webp",upsert:false}),"admin editorial upload");
 const duplicate=await admin.c.storage.from("event-images").upload(fixturePath,fixtureBytes,{contentType:"image/webp",upsert:false});
 assert.ok(duplicate.error,"Create-only upload must reject duplicate path");
 const editorialCover=admin.c.storage.from("event-images").getPublicUrl(fixturePath).data.publicUrl;
 assert.deepEqual(storedAiCover(editorialCover),{project:"gwoiocllrgdwuxzibcuu",sha256:fixtureDigest});
 const stored=await fetch(editorialCover,{redirect:"error",signal:AbortSignal.timeout(20000)});
 assert.equal(stored.status,200);assert.equal((stored.headers.get("content-type")||"").split(";")[0].trim().toLowerCase(),"image/webp");
 const downloaded=Buffer.from(await stored.arrayBuffer());
 assert.equal(downloaded.length,fixtureBytes.length);
 assert.equal(createHash("sha256").update(downloaded).digest("hex"),fixtureDigest);
 const dimensions=await sharp(downloaded).metadata();assert.equal(dimensions.width,480);assert.equal(dimensions.height,270);
 ok(await admin.c.from("events").update({cover_image_url:editorialCover}).eq("id",eventId).select("id").single(),"associate synthetic editorial cover");
 assert.equal(ok(await anon.from("public_events_i18n").select("cover_image_url").eq("id",eventId).single(),"anonymous synthetic cover").cover_image_url,editorialCover);
 await cmd("Page.reload");
 await wait("Array.from(document.querySelectorAll('[data-event-detail] img')).some(image=>image.src==="+JSON.stringify(editorialCover)+" && image.complete && image.naturalWidth>0 && !!image.parentElement?.querySelector('[data-ai-cover-label=true]'))");
 assert.ok(await ev("Array.from(document.querySelectorAll('[data-ai-cover-label=true]')).some(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(el).visibility!=='hidden'&&/AI\\s*(示意[圖图]|Illustration)/i.test(el.innerText)})"),"Visible AI disclosure for stored asset");
 pass("real staging editorial Storage admin upload, denied anonymous/member/merchant upload, create-only hash and decoded browser AI label");

 await login("/member/account",member);await wait("!!document.querySelector('[data-testid=member-dashboard]')");
 await wait("!!document.querySelector('[data-testid=member-event-select] option[value="+JSON.stringify(eventId)+"]')");
 await ev("(()=>{const s=document.querySelector('[data-testid=member-event-select]');s.value="+JSON.stringify(eventId)+";s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()");
 await wait("!document.querySelector('[data-testid=member-save]').disabled");
 await ev("document.querySelector('[data-testid=member-save]').click()");
 await wait("!!document.querySelector('[data-saved-id="+JSON.stringify(eventId)+"]')");
  const beforeReload = await ev("performance.timeOrigin");
  await cmd("Page.reload");
  await wait("performance.timeOrigin!=="+JSON.stringify(beforeReload)+" && document.readyState==='complete' && !!document.querySelector('[data-saved-id="+JSON.stringify(eventId)+"]')");
 assert.equal(ok(await member.c.from("user_saved_events").select("event_id").eq("event_id",eventId).single(),"saved event").event_id,eventId);
 const other=ok(await merchant.c.from("user_saved_events").select("event_id").eq("user_id",member.id),"other account read");assert.equal(other.length,0);
  // Check and click atomically after the new document is ready; do not suppress a missing button.
  await wait("(()=>{const button=document.querySelector('[data-saved-id="+JSON.stringify(eventId)+"] button');if(!button||button.disabled)return false;button.click();return true;})()");
 await wait("!document.querySelector('[data-saved-id="+JSON.stringify(eventId)+"]')");
 const removedBookmark=ok(await member.c.from("user_saved_events").select("event_id").eq("event_id",eventId),"removed event persistence");
 assert.equal(removedBookmark.length,0,"removed bookmark must be absent in database");
 pass("member browser login, add, reload persistence, isolation, remove");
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
 
 const request_id=randomUUID();const response=await fetch(base+"/api/merchant-advertising-enquiry",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+merchant.token},body:JSON.stringify({request_id,promotion_type:"home_banner",campaign_name:tag})});
 assert.ok(response.ok,"advertising enquiry HTTP "+response.status);
 const order=ok(await seed.from("merchant_advertising_orders").select("id,status").eq("request_id",request_id).single(),"stored enquiry");
 assert.equal(order.status,"enquiry");pass("real advertising API saved enquiry; no payment");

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
 await go("/");await wait("!!document.querySelector('[data-commercial-discovery]') && !!document.querySelector('[data-commercial-placement=home_top]') && document.querySelector('[data-commercial-placement=home_top]').innerText.includes("+JSON.stringify(tag)+")");
 assert.ok(await ev("!!document.querySelector('[data-commercial-discovery] form[action=\\\"/events\\\"] input[name=q]')"),"Commercial homepage requires search");
 assert.ok(await ev("document.querySelector('[data-commercial-discovery] form').compareDocumentPosition(document.querySelector('[data-commercial-placement=home_top]')) & Node.DOCUMENT_POSITION_FOLLOWING"),"Search precedes commercial advertising");
 assert.ok(await ev("!!document.querySelector('[data-commercial-placement=home_top] a[href="+JSON.stringify("/events/"+eventId)+"]')"),"Live sponsored link points to actual activity");
 pass("manual quote, payment confirmation, scheduling and live homepage sponsored placement");
 await go("/admin/advertising");await wait("!!document.querySelector('[data-ad-order="+JSON.stringify(order.id)+"]')");await ev("document.querySelector('[data-ad-order="+JSON.stringify(order.id)+"] [data-testid=ad-manage]').click()");await wait("!!document.querySelector('[data-testid=ad-status]')");
 await set("ad-status","completed");await save("completed");
 assert.equal((await anon.from("promo_banners").select("id").eq("id",bannerId).maybeSingle()).data,null);
 pass("completed ad removed from public display");

 // Use the existing synthetic published event to exercise organizer lifecycle controls.
 await go("/admin/events/"+eventId);
 await cmd("Page.addScriptToEvaluateOnNewDocument",{source:"window.confirm = () => true"});
 await cmd("Page.reload");
 for (const [button, status, notice] of [
   ["標記延期", "postponed", "活動已標記為延期。"],
   ["標記取消", "cancelled", "活動已取消。"],
   ["轉回草稿", "draft", "活動已轉回草稿。"],
 ]) {
   const buttonLookup = "Array.from(document.querySelectorAll('button')).find(button => button.textContent.trim() === "+JSON.stringify(button)+")";
   await wait("!!("+buttonLookup+")");
   await ev("("+buttonLookup+").click()");
   await wait("document.body.innerText.includes("+JSON.stringify(notice)+")");
   const saved = ok(await seed.from("events").select("status").eq("id",eventId).single(),"persisted Admin lifecycle state");
   assert.equal(saved.status,status);
   const visible = ok(await anon.from("public_events_i18n").select("id").eq("id",eventId).maybeSingle(),"anonymous lifecycle visibility");
   assert.equal(visible,null, "Non-published fixture must leave the public catalogue");
   let notification;
   for (let attempt = 0; attempt < 30; attempt++) {
     notification = ok(await seed.from("platform_notifications").select("id").eq("kind","event_status_changed").eq("event_id",eventId).eq("status_snapshot",status).maybeSingle(),"lifecycle notification queue");
     if (notification) break;
     await sleep(200);
   }
   assert.ok(notification, "Expected a queued merchant notification for "+status);
   pass("Admin browser "+status+", anonymous exclusion and merchant notification queue");
 }
 await cmd("Storage.clearDataForOrigin",{origin:base,storageTypes:"all"});
 await go("/events/"+eventId);
 await wait("(!document.querySelector('[data-event-detail]')) && (Boolean(document.querySelector('[data-event-unavailable]')) || /This event could not be found|找不到此活動|找不到此活动/.test(document.body.innerText))");
 pass("anonymous detail suppresses a withdrawn event");

 const recovery=ok(await seed.auth.admin.generateLink({type:"recovery",email:member.email}),"recovery token");
 const rc=client();sessions.push(rc);ok(await rc.auth.verifyOtp({type:"recovery",token_hash:recovery.properties.hashed_token}),"verify recovery");
 const next=password+"Next";ok(await rc.auth.updateUser({password:next}),"update password");
 assert.ok((await client().auth.signInWithPassword({email:member.email,password})).error);
 ok(await rc.auth.signInWithPassword({email:member.email,password:next}),"new password");pass("real recovery token and changed password (no mail sent)");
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
 if(editorialTestPath){await clean("editorial test object",()=>seed.storage.from("event-images").remove([editorialTestPath]));const name=editorialTestPath.split("/").at(-1);const remaining=await seed.storage.from("event-images").list("editorial-ai/v1",{search:name,limit:10});if(remaining.error||remaining.data.some(x=>x.name===name))cleanupErrors.push("Editorial test object cleanup not verified");else pass("exact synthetic editorial object removed");}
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
