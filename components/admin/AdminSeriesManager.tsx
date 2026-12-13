"use client";
import { useCallback,useEffect,useState } from "react";
import { supabase } from "@/lib/supabase/client";
type Session={id:string;title_tc:string|null;organizer_name:string|null;venue_name:string|null;start_date:string|null;status:string|null};
export default function AdminSeriesManager({eventId}:{eventId:string}){
 const [members,setMembers]=useState<Session[]>([]),[candidates,setCandidates]=useState<Session[]>([]);
 const [selected,setSelected]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const request=useCallback(async(method:string,body?:unknown)=>{
  const session=await supabase?.auth.getSession();const token=session?.data.session?.access_token;
  if(!token)throw new Error("請重新登入");
  const response=await fetch("/api/admin/event-series?id="+encodeURIComponent(eventId),{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
  const result=await response.json();if(!response.ok)throw new Error(result.error||"操作失敗");return result;
 },[eventId]);
 const load=useCallback(async()=>{try{const r=await request("GET");setMembers(r.members);setCandidates(r.candidates);}catch(e){setError(e instanceof Error?e.message:"讀取失敗");}},[request]);
 useEffect(()=>{void load();},[load]);
 async function change(targetId:string,action:"attach"|"detach"){
  if(busy)return;
  if(!window.confirm(action==="attach"?"確認屬於同一活動系列？":"確認解除此場次關聯？活動本身不會刪除。"))return;
  setBusy(true);setError("");setNotice("");
  try{await request("POST",{id:eventId,targetId,action});setSelected("");await load();setNotice("場次關聯已更新。");}catch(e){setError(e instanceof Error?e.message:"更新失敗");}finally{setBusy(false);}
 }
 return <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4" data-admin-series-manager>
 <h3 className="font-bold text-slate-950">多場地及場次管理</h3><p className="text-sm text-slate-600">只合併同一主辦單位及同一活動。每個場次保留獨立日期、報名及審批狀態。</p>
 {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="text-sm text-emerald-700">{notice}</p>}
 {members.map(m=><div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"><div className="min-w-0 text-sm"><a className="font-bold text-purple-700 break-words" href={"/admin/events/"+m.id}>{m.venue_name||m.title_tc||m.id}</a><p>{m.start_date||"日期待定"} · {m.status}</p></div>{m.id!==eventId&&<button type="button" disabled={busy} onClick={()=>void change(m.id,"detach")} className="rounded-lg border px-3 py-2 text-sm">解除關聯</button>}</div>)}
 <label className="block text-sm font-bold" htmlFor="series-candidate">加入已有場次</label><select id="series-candidate" value={selected} onChange={e=>setSelected(e.target.value)} disabled={busy} className="w-full rounded-xl border p-3 text-sm"><option value="">選擇同一活動的場次</option>{candidates.filter(c=>!members.some(m=>m.id===c.id)).map(c=><option key={c.id} value={c.id}>{c.venue_name||c.title_tc} · {c.start_date} · {c.status}</option>)}</select>
 <button type="button" disabled={!selected||busy} onClick={()=>void change(selected,"attach")} className="rounded-xl bg-purple-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">加入活動系列</button>
 </div>;
}
