"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import MemberDashboard from "./member-dashboard";
import { socialSignInAvailability } from "@/lib/merchant-google-provider";
type Provider = "google" | "facebook";
type Mode = "login" | "register" | "forgot" | "reset" | "resend";
const field = "mt-2 block w-full rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-base outline-none focus:border-purple-600 focus:ring-4 focus:ring-purple-100";
const button = "inline-flex min-h-12 items-center justify-center rounded-2xl bg-purple-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-purple-800 focus-visible:outline focus-visible:outline-purple-600 disabled:opacity-50";
export default function MemberAccountPanel() {
 const [providers,setProviders]=useState<Provider[]>([]);
 const [socialConsent,setSocialConsent]=useState(false);
 const [user,setUser]=useState<User|null>(null);
 const [mode,setMode]=useState<Mode>("login");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [visible,setVisible]=useState(false);
 function clearPasswords(){setPassword("");setConfirm("");setVisible(false);}
 const [name,setName]=useState("");
 const [consent,setConsent]=useState(false);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 const [error,setError]=useState("");
 useEffect(()=>{
  const client=supabase;
  if(!client){setLoading(false);setError("帳戶服務暫時未能連接。");return;}
  let active=true;
  if(new URLSearchParams(window.location.search).get("mode")==="reset")setMode("reset");
  let received=false;
  void client.auth.getUser().then(({data})=>{if(active&&!received){setUser(data.user);setLoading(false);}})
    .catch(()=>{if(active&&!received){setLoading(false);setError("無法驗證登入狀態，請重新登入。");}});
  const {data:{subscription}}=client.auth.onAuthStateChange((event,session)=>{
    if(!active)return;
    received=true;
    if(event==="SIGNED_OUT"){setMode("login");clearPasswords();setEmail("");setNotice("");setName("");setConsent(false);setSocialConsent(false);setProviders([]);}
    setUser(session?.user||null);setLoading(false);
    if(event==="PASSWORD_RECOVERY")setMode("reset");
  });
  return()=>{active=false;subscription.unsubscribe();};
 },[]);
 useEffect(()=>{
  if(user||loading||mode!=="login")return;
  let active=true;
  const supported:Provider[]=["google","facebook"];
  void Promise.all(supported.map(provider=>socialSignInAvailability(provider))).then(states=>{
    if(active)setProviders(supported.filter((_,i)=>states[i]==="enabled"));
  });
  return()=>{active=false;};
 },[user,loading,mode]);
 async function loginWith(provider:Provider){
  const client=supabase;
  if(!client||busy||!socialConsent||!providers.includes(provider))return;
  setBusy(true);setError("");setNotice("");
  try{
    if(await socialSignInAvailability(provider)!=="enabled"){
      setProviders(previous=>previous.filter(p=>p!==provider));
      throw Error("unavailable");
    }
    const result=await client.auth.signInWithOAuth({provider,options:{redirectTo:window.location.origin+"/member/account"}});
    if(result.error)throw result.error;
  }catch{setError("社交登入暫時未能使用，請用電郵登入。");}
  finally{setBusy(false);}
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const client=supabase;if(!client||busy)return;
  // Submit the current form values even when a password manager skipped input events.
  const form=new FormData(e.currentTarget);
  const email=String(form.get("email")??"");
  const password=String(form.get("password")??"");
  setBusy(true);setNotice("");setError("");setVisible(false);
  try{
   if(mode==="register"){
    if(!consent||!name.trim())throw Error("consent");
    const {error:failure}=await client.auth.signUp({email:email.trim(),password,options:{data:{account_type:"member",display_name:name.trim(),terms_accepted:true,privacy_accepted:true},emailRedirectTo:window.location.origin+"/member/account"}});
    if(failure)throw failure;
    setEmail(email.trim());
    setNotice("如屬新註冊且可寄送，請查看收件匣及垃圾郵件完成驗證。若已驗證，請使用原有密碼登入，或選擇忘記密碼。未收到確認電郵，可選擇重發確認電郵。");setMode("login");
   }else if(mode==="resend"){
    const {error:failure}=await client.auth.resend({type:"signup",email:email.trim(),options:{emailRedirectTo:window.location.origin+"/member/account"}});
    if(failure)throw failure;
    setEmail(email.trim());
    setNotice("如帳戶仍待驗證且符合寄送條件，將收到新的確認電郵。請查看垃圾郵件；若已驗證，請直接登入或重設密碼。");
   }else if(mode==="forgot"){
    const {error:failure}=await client.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin+"/member/account?mode=reset"});
    if(failure)throw failure;
    setNotice("如電郵已登記，將收到重設密碼指示。");
   }else if(mode==="reset"){
    if(!user)throw Error("recovery session");
    if(password!==form.get("confirmPassword")){setError("兩次輸入的新密碼不一致，請核對後再試。");return;}
    const {error:failure}=await client.auth.updateUser({password});
    if(failure)throw failure;
    window.history.replaceState(null,"","/member/account");setMode("login");setNotice("密碼已更新。下次登入請使用新密碼，並更新裝置儲存的密碼。");
   }else{
    const {error:failure}=await client.auth.signInWithPassword({email:email.trim(),password});
    if(failure)throw failure;
    setNotice("登入成功。");
   }
   clearPasswords();
  }catch(err){
   const {code,status,name}=(err??{}) as {code?:string;status?:number;name?:string};
   if(status===429||code==="over_email_send_rate_limit"||code==="over_request_rate_limit")setError("嘗試次數過多，請稍後再試，避免重複發送電郵。");
   else if(name==="AuthRetryableFetchError"||err instanceof TypeError)setError("暫時無法連接帳戶服務，請檢查網絡後重試。");
   else if(mode==="reset"&&code==="same_password")setError("新密碼不能與目前密碼相同，請選用另一組密碼。");
   else if(code==="weak_password")setError("密碼強度不足，請使用更長、更難猜的密碼。");
   else if(mode==="login"&&code==="invalid_credentials")setError("電郵或密碼不正確。請核對完整電郵，清除自動填入的密碼，再手動輸入最新密碼。");
   else if(mode==="login"&&code==="email_not_confirmed")setError("請先開啟註冊確認電郵完成驗證，或選擇「重發確認電郵」。");
   else if(mode==="resend")setNotice("如帳戶仍待驗證且符合寄送條件，將收到確認電郵。如仍無法收到，請稍後再試或聯絡客服。");
   else setError("操作未能完成，請檢查資料、電郵驗證及密碼後重試。");
  }
  finally{setBusy(false);}
 }
 return <main className="min-h-screen bg-[#faf8f5] px-4 py-8 sm:px-6 sm:py-12"><section className={"mx-auto space-y-6 "+(user&&mode!=="reset"?"max-w-6xl":"max-w-lg rounded-[2rem] border border-slate-200 bg-white p-6 shadow-lg sm:p-9")}>
 <Link href="/events" className="inline-flex min-h-11 items-center text-sm font-bold text-purple-700 hover:underline">← 探索親子活動</Link>
 <header className={user&&mode!=="reset"?"rounded-[2rem] bg-[#26163e] p-6 text-white sm:p-9":"space-y-3 border-b border-slate-100 pb-6"}>
 <p className={"text-sm font-bold tracking-wide "+(user&&mode!=="reset"?"text-purple-200":"text-purple-700")}>HK Family Fun</p>
 <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{user&&mode!=="reset"?"我的會員中心":mode==="register"?"開始你的親子探索":mode==="forgot"?"忘記密碼":mode==="resend"?"重發確認電郵":mode==="reset"?"設定新密碼":"歡迎回來！"}</h1>
 <p className={"mt-2 text-sm leading-relaxed "+(user&&mode!=="reset"?"text-purple-100":"text-slate-600")}>{user&&mode!=="reset"?"收藏心儀活動、安排家庭時光，管理你的會員資料。":mode==="register"?"建立免費帳戶，收藏喜愛的活動及規劃家庭行程。":mode==="forgot"||mode==="resend"?"使用註冊時的完整電郵，我們會按帳戶狀態發送安全指示。":mode==="reset"?"設定新的密碼，保障你的會員帳戶。":"登入帳戶，繼續探索香港親子好去處。"}</p>
 </header>
 {error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-800">{error}</p>}
 {notice&&<p role="status" className="rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}
 {loading?<p>正在驗證登入狀態…</p>:user&&mode!=="reset"?<div data-testid="member-dashboard" className="space-y-4">
 <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
 <div className="flex min-w-0 items-center gap-4"><span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-purple-100 text-xl font-black text-purple-800">{(user.email||"M").slice(0,1).toUpperCase()}</span><div className="min-w-0"><p className="font-bold text-slate-900">會員帳戶</p><p className="break-all text-sm text-slate-600">{user.email}</p><p className="mt-1 text-xs font-semibold text-emerald-700">已登入</p></div></div>
 <button className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:border-purple-600 hover:text-purple-700 focus-visible:outline focus-visible:outline-purple-600 disabled:opacity-50" type="button" data-testid="member-logout" disabled={busy} onClick={async()=>{
  if(!supabase)return;
  setBusy(true);
  try{
   const disconnected=await fetch("/api/google-calendar/disconnect",{method:"POST",signal:AbortSignal.timeout(5000)}).then(r=>r.ok).catch(()=>false);
   const {error:failure}=await supabase.auth.signOut({scope:"local"});
   if(failure)throw failure;
   setUser(null);setMode("login");setEmail("");clearPasswords();setNotice("");setError(disconnected?"":"已登出會員。未能確認 Google 日曆已斷開，請清除本網站資料後才將裝置交給其他人。");
  }catch{setError("登出未成功，請重試。");}finally{setBusy(false);}
 }}>登出此裝置</button>
 </div>
 <nav aria-label="會員功能" className="grid gap-3 sm:grid-cols-3">
 {([{href:"/community",title:"家長交流及投稿",description:"分享親子活動與心得",tone:"bg-rose-50 border-rose-200"},{href:"/calendar",title:"活動月曆",description:"找出適合家庭的日子",tone:"bg-amber-50 border-amber-200"},{href:"/planner",title:"行程規劃及 Google 日曆",description:"安排下一次家庭出遊",tone:"bg-purple-50 border-purple-200"}]).map(item=><Link key={item.href} href={item.href} className={"flex min-h-28 flex-col justify-between rounded-2xl border p-4 transition hover:shadow-md focus-visible:outline focus-visible:outline-purple-600 "+item.tone}><span className="font-bold text-slate-900">{item.title}</span><span className="flex items-end justify-between gap-2 text-sm text-slate-600">{item.description}<span aria-hidden="true" className="text-lg text-purple-700">↗</span></span></Link>)}
 </nav>
 <MemberDashboard key={user.id} userId={user.id}/>
 <nav aria-label="帳戶及私隱" className="flex flex-wrap gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm font-semibold"><Link className="text-purple-700 hover:underline" href="/privacy">私隱政策</Link><Link className="text-slate-700 hover:underline" href="/data-deletion">申請刪除帳戶或資料</Link></nav>
 </div>:<><div aria-label="帳戶操作" className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-2 sm:grid-cols-4">{(["login","register","forgot","resend"] as const).map(m=><button key={m} disabled={busy} aria-pressed={mode===m} type="button" className={"min-h-11 rounded-xl px-2 py-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-purple-600 "+(mode===m?"bg-white font-bold text-purple-800 shadow-sm ring-1 ring-purple-200":"text-slate-600 hover:bg-white")} onClick={()=>{clearPasswords();setMode(m);setError("");setNotice("");}}>{m==="login"?"登入":m==="register"?"註冊":m==="resend"?"重發確認電郵":"忘記密碼"}</button>)}</div>
 {mode==="reset"&&!user?<p role="alert">重設連結已過期或未能驗證，請選擇「忘記密碼」重新申請。</p>:<form onSubmit={submit} className="space-y-5">{mode==="register"&&<label className="block text-sm font-semibold text-slate-800">稱呼<input className={field} maxLength={60} value={name} required onChange={e=>setName(e.target.value)} /></label>}
 {mode!=="reset"&&<label className="block text-sm font-semibold text-slate-800">電郵<input type="email" name="email" autoCapitalize="none" required className={field} value={email} autoComplete="username" onChange={e=>setEmail(e.target.value)}/></label>}
 {(mode==="forgot"||mode==="resend")&&<p className="text-sm">請輸入註冊時的完整電郵，包括「+」及其後的字元。{mode==="resend"?" 已驗證的帳戶請直接登入或重設密碼。":""}</p>}
 {mode==="reset"&&<label className="block break-all text-sm">重設帳戶<input readOnly className={field} autoComplete="username" name="email" value={user?.email??""}/></label>}
 {mode!=="forgot"&&mode!=="resend"&&<>
 <label className="block text-sm font-semibold text-slate-800">{mode==="reset"?"新密碼（最少 8 個字元）":"密碼"}<input name="password" type={visible?"text":"password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={mode==="login"?1:8} className={field} value={password} autoComplete={mode==="login"?"current-password":"new-password"} onChange={e=>setPassword(e.target.value)}/></label>
 {mode==="reset"&&<label className="block text-sm font-semibold text-slate-800">確認新密碼<input type={visible?"text":"password"} name="confirmPassword" required minLength={8} autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={field} value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>}
 <button type="button" className="min-h-11 text-sm font-bold text-purple-700" disabled={busy} onClick={()=>setVisible(v=>!v)}>{visible?"隱藏密碼":"顯示密碼"}</button>
 {password!==password.trim()&&<p role="status" className="text-sm text-amber-900">密碼開頭或結尾有空格，請確認是否需要保留。</p>}
 </>}
 {mode==="register"&&<label className="flex gap-2 text-sm"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>同意<Link href="/terms" className="text-purple-700">使用條款</Link>及<Link href="/privacy" className="text-purple-700">私隱政策</Link></span></label>}
 <button type="submit" disabled={busy} className={button+" w-full"}>{busy?"處理中…":mode==="register"?"建立會員帳戶":mode==="forgot"?"發送重設指示":mode==="resend"?"重發確認電郵":mode==="reset"?"更新密碼":"會員登入"}</button></form>}
 {mode==="login"&&providers.length>0&&<section className="space-y-3 border-t pt-4">
  <h2 className="font-bold">使用其他帳戶登入</h2>
  <label className="flex gap-2 text-sm"><input data-testid="member-social-consent" type="checkbox" checked={socialConsent} onChange={e=>setSocialConsent(e.target.checked)}/><span>首次登入會建立帳戶。我同意<Link href="/terms" className="underline">使用條款</Link>及<Link href="/privacy" className="underline">私隱政策</Link>。</span></label>
  {providers.map(provider=><button key={provider} type="button" data-testid={"member-"+provider} className={button+" w-full"} disabled={busy||!socialConsent} onClick={()=>void loginWith(provider)}>使用 {provider==="google"?"Google":"Facebook"} 登入</button>)}
 </section>}
 </>}
 </section></main>;
}