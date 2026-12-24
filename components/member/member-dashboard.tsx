"use client";

import MemberInbox from "./member-inbox";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { publicSupabase } from "@/lib/supabase/public-client";
import { DISTRICT_SELECT_OPTIONS } from "@/lib/locationOptions";
import { matchesDistrict } from "@/lib/events/district-search";
import { groupMatched, seriesKey } from "@/lib/events/verified-series";
import { loadSeriesMembership, type SeriesMember } from "@/lib/events/series-membership";

type EventRow = { id:string; title_tc:string|null; start_date:string|null; district:string|null; category:string|null; is_free:boolean|null };
const field="block mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-purple-600 focus:ring-4 focus:ring-purple-100";
const action="min-h-11 rounded-xl bg-purple-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-purple-800 focus-visible:outline focus-visible:outline-purple-600 disabled:opacity-50";
const defaults={favorite_district:"",preferred_category:"",free_only:false};

async function loadCatalogue() {
  if (!publicSupabase) throw Error("catalogue unavailable");
  const rows:EventRow[]=[];
  for (;;) {
    const {data,error}=await publicSupabase.from("public_events_i18n")
      .select("id,title_tc,start_date,district,category,is_free")
      .order("start_date").order("id").range(rows.length,rows.length+199);
    if(error || !data) throw Error("catalogue unavailable");
    rows.push(...data);
    if(data.length<200) return rows;
  }
}

export default function MemberDashboard({userId}:{userId:string}) {
  const [name,setName]=useState("");
  const [prefs,setPrefs]=useState(defaults);
  const [events,setEvents]=useState<EventRow[]>([]);
  const [members,setMembers]=useState<SeriesMember[]|null>(null);
  const [saved,setSaved]=useState<string[]>([]);
  const [selection,setSelection]=useState("");
  const [busy,setBusy]=useState(false);
  const [reload,setReload]=useState(0);
  const [state,setState]=useState<"loading"|"ready"|"error">("loading");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  useEffect(()=>{
    let active=true;
    async function load(){
      const client=supabase;
      if(!client) throw Error("offline");
      const [profile,preferences,bookmarks,rows,series]=await Promise.all([
        client.from("profiles").select("display_name").eq("id",userId).single(),
        client.from("user_event_preferences").select("favorite_district,preferred_category,free_only").eq("user_id",userId).maybeSingle(),
        client.from("user_saved_events").select("event_id").eq("user_id",userId).order("created_at",{ascending:false}),
        loadCatalogue(),loadSeriesMembership()
      ]);
      if(!active)return;
      if(profile.error||preferences.error||bookmarks.error)throw Error("account unavailable");
      setName(profile.data.display_name||"");
      setPrefs(preferences.data||defaults);
      setSaved(bookmarks.data.map(row=>String(row.event_id)));
      setMembers(series);setEvents(rows);setState("ready");
    }
    void load().catch(()=>{if(active)setState("error");});
    return ()=>{active=false;};
  },[userId,reload]);

  async function write(task:(client:NonNullable<typeof supabase>)=>Promise<void>,message:string){
    if(!supabase||busy)return;
    setBusy(true);setError("");setNotice("");
    try{
      const {data,error}=await supabase.auth.getUser();
      if(error||data.user?.id!==userId)throw Error("session changed");
      await task(supabase);setNotice(message);
    }catch{setError("未能確認儲存結果，請檢查連線及登入狀態後重試。");}
    finally{setBusy(false);}
  }

  function changeSaved(id:string,remove:boolean){
    if(!id)return;
    void write(async client=>{
      const result=remove
        ? await client.from("user_saved_events").delete().eq("user_id",userId).eq("event_id",id)
        : await client.from("user_saved_events").upsert({user_id:userId,event_id:id},{onConflict:"user_id,event_id",ignoreDuplicates:true});
      if(result.error)throw result.error;
      setSaved(prev=>remove?prev.filter(x=>x!==id):Array.from(new Set([...prev,id])));
      setSelection("");
    },remove?"已移除收藏。":"已加入帳戶收藏。");
  }

  if(state==="loading")return <p role="status">正在讀取會員資料…</p>;
  if(state==="error")return <div role="alert">暫時未能讀取會員資料或活動。 <button type="button" className={action} onClick={()=>{setState("loading");setReload(n=>n+1);}}>重新載入</button></div>;
  const selected=new Set(saved.map(id=>seriesKey(id,members)));
  const choices=groupMatched(events.filter(e=>!selected.has(seriesKey(e.id,members))
    && (!prefs.favorite_district||matchesDistrict(e.district||"",prefs.favorite_district))
    && (!prefs.preferred_category||e.category===prefs.preferred_category)
    && (!prefs.free_only||e.is_free===true)),events,members);
  const categories=Array.from(new Set([prefs.preferred_category,...events.map(e=>e.category||"")].filter(Boolean))).sort();
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const weekEnd=new Date(Date.parse(today+"T00:00:00Z")+6*86400000).toISOString().slice(0,10);
  const upcoming=events.filter(e=>saved.includes(e.id)&&e.start_date&&e.start_date>=today&&e.start_date<=weekEnd);
  const unavailable=saved.filter(id=>!events.some(e=>e.id===id));
  return <div className="grid gap-4 lg:grid-cols-2">
    <div aria-live="polite" className="lg:col-span-2 empty:hidden">{notice&&<p role="status" className="text-emerald-800">{notice}</p>}{error&&<p role="alert" className="text-rose-800">{error}</p>}</div>
    <div className="lg:col-span-2"><MemberInbox userId={userId} upcoming={upcoming} unavailable={unavailable}/></div>
    <form className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" onSubmit={e=>{e.preventDefault();if(!name.trim())return;void write(async client=>{
      const r=await client.from("profiles").update({display_name:name.trim()}).eq("id",userId).select("display_name").single();
      if(r.error)throw r.error;
      setName(r.data.display_name);
    },"稱呼已儲存。");}}>
      <h2 className="text-xl font-black text-slate-900">個人資料</h2><label className="block text-sm font-semibold">會員稱呼<input data-testid="member-name" className={field} required maxLength={60} autoComplete="nickname" disabled={busy} value={name} onChange={e=>setName(e.target.value)}/></label>
      <button className={action} data-testid="member-name-save" disabled={busy||!name.trim()}>儲存稱呼</button>
    </form>
    <form className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" onSubmit={e=>{e.preventDefault();void write(async client=>{
      const r=await client.from("user_event_preferences").upsert({user_id:userId,...prefs,updated_at:new Date().toISOString()},{onConflict:"user_id"}).select("user_id").single();
      if(r.error)throw r.error;
    },"活動偏好已儲存。");}}>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <legend className="text-xl font-bold">活動偏好</legend>
        <p className="text-sm text-slate-600">以下設定會篩選可加入收藏嘅活動。儲存後可跨裝置使用。</p>
        <label className="block">地區<select data-testid="member-district" className={field} value={prefs.favorite_district} onChange={e=>{setSelection("");setPrefs({...prefs,favorite_district:e.target.value});}}>
          <option value="">所有地區</option>{DISTRICT_SELECT_OPTIONS.slice(4).map(x=><option key={x.zh} value={x.zh}>{x.zh}</option>)}
        </select></label>
        <label className="block">類別<select className={field} value={prefs.preferred_category} onChange={e=>{setSelection("");setPrefs({...prefs,preferred_category:e.target.value});}}>
          <option value="">所有類別</option>{categories.map(x=><option key={x}>{x}</option>)}
        </select></label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={prefs.free_only} onChange={e=>{setSelection("");setPrefs({...prefs,free_only:e.target.checked});}}/>只顯示免費活動</label>
        <button className={action} data-testid="member-prefs-save">儲存偏好</button>
        <button type="button" className="px-3 py-2 underline" onClick={()=>{setSelection("");setPrefs(defaults);setNotice("篩選已清除，請儲存偏好以同步。");}}>清除篩選</button>
      </fieldset>
    </form>
    <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-2">
      <h2 className="text-xl font-black text-slate-900">跨裝置收藏 <span className="ml-2 align-middle text-sm font-bold text-purple-700">{saved.length} 項</span></h2>
      <p className="text-sm text-slate-600">帳戶收藏與訪客本機收藏分開儲存。</p>
      <label className="block">新增公開活動<select className={field} data-testid="member-event-select" value={selection} disabled={busy} onChange={e=>setSelection(e.target.value)}>
        <option value="">{choices.length?"選擇活動（"+choices.length+"）":"暫無符合條件的新活動"}</option>
        {choices.map(({event,sessions})=><option key={event.id} value={event.id}>{event.title_tc||"活動"} · {Array.from(new Set(sessions.map(x=>x.district).filter(Boolean))).join("、")} · {event.start_date}</option>)}
      </select></label>
      <button className={action} data-testid="member-save" disabled={busy||!selection} onClick={()=>changeSaved(selection,false)}>加入收藏</button>
      <div id="member-saved" data-testid="member-saved-list">{saved.length===0?<div className="rounded-2xl border border-dashed border-purple-200 bg-purple-50/50 p-6 text-center"><p className="font-semibold text-slate-800">未有帳戶收藏。</p><p className="mt-1 text-sm text-slate-600">在上方選擇活動，建立你的家庭活動清單。</p></div>:saved.map(id=>{
        const item=events.find(x=>x.id===id);
        return <div key={id} data-saved-id={id} className="flex items-center justify-between gap-3 border-t py-3">
          {item?<Link className="break-words text-purple-700" href={"/events/"+id}>{item.title_tc||"活動"}</Link>:<span>活動已下架或未公開</span>}
          <button className="shrink-0 py-3 text-rose-700" disabled={busy} onClick={()=>changeSaved(id,true)}>移除</button>
        </div>;
      })}</div>
    </section>
  </div>;
}