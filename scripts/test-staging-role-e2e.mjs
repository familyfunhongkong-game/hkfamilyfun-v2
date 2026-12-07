import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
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
let merchantId,eventId,storagePath,chrome,socket,profile;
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
 const admin=await user("admin",{account_type:"member",display_name:tag});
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
 profile=await mkdtemp(join(tmpdir(),"hkff-role-"));
 chrome=spawn(bin,["--headless=new","--no-sandbox","--disable-dev-shm-usage","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:"ignore"});
 let port;for(let i=0;i<100;i++){try{port=(await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0];break;}catch{await sleep(100);}}
 assert.ok(port);const tabs=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
 socket=new WebSocket(tabs.find(x=>x.type==="page").webSocketDebuggerUrl);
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
 const request_id=randomUUID();const response=await fetch(base+"/api/merchant-advertising-enquiry",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+merchant.token},body:JSON.stringify({request_id,promotion_type:"home_banner",campaign_name:tag})});
 assert.ok(response.ok,"advertising enquiry HTTP "+response.status);
 const order=ok(await seed.from("merchant_advertising_orders").select("id,status").eq("request_id",request_id).single(),"stored enquiry");
 assert.equal(order.status,"enquiry");pass("real advertising API saved enquiry; no payment");
 const recovery=ok(await seed.auth.admin.generateLink({type:"recovery",email:member.email}),"recovery token");
 const rc=client();sessions.push(rc);ok(await rc.auth.verifyOtp({type:"recovery",token_hash:recovery.properties.hashed_token}),"verify recovery");
 const next=password+"Next";ok(await rc.auth.updateUser({password:next}),"update password");
 assert.ok((await client().auth.signInWithPassword({email:member.email,password})).error);
 ok(await rc.auth.signInWithPassword({email:member.email,password:next}),"new password");pass("real recovery token and changed password (no mail sent)");
}finally{
 socket?.close();chrome?.kill();if(profile)await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
 async function clean(label,fn){try{ok(await fn(),label);}catch(e){cleanupErrors.push(label+": "+e.message);}}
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
 for(const id of ids)await clean("auth user",()=>seed.auth.admin.deleteUser(id));
 if(eventId){const r=ok(await seed.from("events").select("id").eq("id",eventId),"verify event cleanup");assert.equal(r.length,0);}
 if(merchantId){const r=ok(await seed.from("merchants").select("id").eq("id",merchantId),"verify merchant cleanup");assert.equal(r.length,0);const o=ok(await seed.from("merchant_advertising_orders").select("id").eq("merchant_id",merchantId),"verify order cleanup");assert.equal(o.length,0);}
 assert.equal(cleanupErrors.length,0,cleanupErrors.join("; "));pass("isolated operational fixture cleanup; synthetic audit preserved");
}
