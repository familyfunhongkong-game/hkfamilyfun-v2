"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { publicSupabase } from "@/lib/supabase/public-client";

type EventOption = { id: string; title_tc: string | null; start_date: string | null };
type Mode = "login" | "register" | "forgot" | "reset";
const field = "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm";
const button = "rounded-xl bg-purple-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50";
export default function MemberAccountPanel() {
 const [user,setUser]=useState<User|null>(null);
 const [mode,setMode]=useState<Mode>("login");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [name,setName]=useState("");
 const [consent,setConsent]=useState(false);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 const [error,setError]=useState("");
 const [events,setEvents]=useState<EventOption[]>([]);
 const [saved,setSaved]=useState<string[]>([]);
 const [selection,setSelection]=useState("");
 // Token refreshes can emit a new User object for the same account. Keep the
 // bookmark loading lifecycle tied to account identity, not object identity.
 const userId=user?.id;
 useEffect(()=>{
  const client=supabase;
  if(!client){setLoading(false);setError("帳戶服務暫時未能連接。");return;}
  let active=true;
  if(new URLSearchParams(window.location.search).get("mode")==="reset")setMode("reset");
  void client.auth.getUser().then(({data})=>{if(active){setUser(data.user);setLoading(false);}});
  const {data:{subscription}}=client.auth.onAuthStateChange((event,session)=>{
    if(!active)return;
    setUser(session?.user||null);setLoading(false);
    if(event==="PASSWORD_RECOVERY")setMode("reset");
  });
  return()=>{active=false;subscription.unsubscribe();};
 },[]);
 useEffect(()=>{
  const client=supabase, catalogue=publicSupabase;
  let active=true;setSaved([]);setEvents([]);setSelection("");
  if(!userId||!client||!catalogue)return;
  void Promise.all([
    client.from("user_saved_events").select("event_id").eq("user_id",userId),
    catalogue.from("public_events_i18n").select("id,title_tc,start_date").order("start_date").limit(200)
  ]).then(([bookmarks,publicEvents])=>{
    if(!active)return;
    if(bookmarks.error||publicEvents.error){setError("暫時未能讀取收藏或公開活動。");return;}
    setSaved((bookmarks.data||[]).map(row=>String(row.event_id)));setEvents((publicEvents.data||[]) as EventOption[]);
  });
  return()=>{active=false;};
 },[userId]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const client=supabase;if(!client||busy)return;
  setBusy(true);setNotice("");setError("");
  try{
   if(mode==="register"){
    if(!consent)throw Error("consent");
    const {error:failure}=await client.auth.signUp({email:email.trim(),password,options:{data:{account_type:"member",display_name:name.trim(),terms_accepted:true,privacy_accepted:true},emailRedirectTo:window.location.origin+"/member/account"}});
    if(failure)throw failure;
    setNotice("請查看電郵確認帳戶。如已登記，可直接登入。");setMode("login");
   }else if(mode==="forgot"){
    const {error:failure}=await client.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin+"/member/account?mode=reset"});
    if(failure)throw failure;
    setNotice("如電郵已登記，將收到重設密碼指示。");
   }else if(mode==="reset"){
    if(!user)throw Error("recovery session");
    const {error:failure}=await client.auth.updateUser({password});
    if(failure)throw failure;
    setMode("login");setNotice("密碼已更新。");
   }else{
    const {error:failure}=await client.auth.signInWithPassword({email:email.trim(),password});
    if(failure)throw failure;
    setNotice("登入成功。");
   }
   setPassword("");
  }catch{setError("操作未能完成，請檢查資料、電郵驗證及密碼後重試。");}
  finally{setBusy(false);}
 }
 async function changeSaved(id:string,remove:boolean){
  const client=supabase;if(!client||!user||busy||!id)return;
  if(!remove&&!events.some(event=>event.id===id))return;
  setBusy(true);setError("");
  try{
   const result=remove?await client.from("user_saved_events").delete().eq("user_id",user.id).eq("event_id",id):await client.from("user_saved_events").upsert({user_id:user.id,event_id:id},{onConflict:"user_id,event_id",ignoreDuplicates:true});
   if(result.error)throw result.error;
   setSaved(previous=>remove?previous.filter(x=>x!==id):Array.from(new Set([...previous,id])));
   if(!remove)setSelection("");
  }catch{setError("未能更新收藏，請重試。");}finally{setBusy(false);}
 }
 return <main className="min-h-screen bg-slate-50 px-4 py-10"><section className="mx-auto max-w-xl space-y-5 rounded-3xl border bg-white p-6 shadow-sm">
 <Link href="/events" className="text-sm font-bold text-purple-700">← 搜尋活動</Link>
 <h1 className="text-2xl font-black">HK Family Fun 會員帳戶</h1>
 {error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-800">{error}</p>}
 {notice&&<p role="status" className="rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}
 {loading?<p>正在驗證登入狀態…</p>:user&&mode!=="reset"?<div data-testid="member-dashboard" className="space-y-4">
 <p className="break-all text-sm">已登入：{user.email}</p>
 <button className={button} type="button" onClick={async()=>{const r=await supabase?.auth.signOut();if(r?.error){setError("登出未成功，請重試。");return;}setUser(null);setSaved([]);setNotice("");}}>登出</button>
 <Link href="/community" className="block rounded-xl border border-violet-200 p-3 font-bold text-violet-700">家長交流及投稿</Link><h2 className="text-xl font-bold">跨裝置收藏</h2><p className="text-sm text-slate-600">帳戶收藏與訪客本機收藏分開儲存。</p>
 <label className="block text-sm">新增公開活動<select className={field} data-testid="member-event-select" value={selection} onChange={e=>setSelection(e.target.value)}><option value="">選擇活動</option>{events.filter(x=>!saved.includes(x.id)).map(x=><option key={x.id} value={x.id}>{x.title_tc||"活動"} · {x.start_date}</option>)}</select></label>
 <button className={button} data-testid="member-save" disabled={busy||!selection} onClick={()=>void changeSaved(selection,false)}>加入收藏</button>
 <div data-testid="member-saved-list">{saved.length===0?<p className="text-slate-500">未有帳戶收藏。</p>:saved.map(id=><div key={id} data-saved-id={id} className="flex items-center justify-between gap-3 border-t py-3"><span>{events.find(x=>x.id===id)?<Link className="text-purple-700" href={"/events/"+id}>{events.find(x=>x.id===id)?.title_tc||"活動"}</Link>:"活動已下架或未公開"}</span><button className="shrink-0 text-sm text-rose-700" disabled={busy} onClick={()=>void changeSaved(id,true)}>移除</button></div>)}</div>
 </div>:<><div className="flex flex-wrap gap-3">{(["login","register","forgot"] as const).map(m=><button key={m} type="button" className={"rounded-full border px-3 py-2 text-sm "+(mode===m?"bg-purple-100 font-bold":"")} onClick={()=>{setMode(m);setError("");setNotice("");}}>{m==="login"?"登入":m==="register"?"註冊":"忘記密碼"}</button>)}</div>
 <form onSubmit={submit} className="space-y-4">{mode==="register"&&<label className="block text-sm">稱呼<input className={field} value={name} required onChange={e=>setName(e.target.value)} /></label>}
 {mode!=="reset"&&<label className="block text-sm">電郵<input type="email" required className={field} value={email} autoComplete="email" onChange={e=>setEmail(e.target.value)}/></label>}
 {mode!=="forgot"&&<label className="block text-sm">密碼<input type="password" required minLength={mode==="login"?1:8} className={field} value={password} autoComplete={mode==="login"?"current-password":"new-password"} onChange={e=>setPassword(e.target.value)}/></label>}
 {mode==="register"&&<label className="flex gap-2 text-sm"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>同意<Link href="/terms" className="text-purple-700">使用條款</Link>及<Link href="/privacy" className="text-purple-700">私隱政策</Link></span></label>}
 <button type="submit" disabled={busy} className={button}>{busy?"處理中…":mode==="register"?"建立會員帳戶":mode==="forgot"?"發送重設指示":mode==="reset"?"更新密碼":"會員登入"}</button></form></>}
 </section></main>;
}
