"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase/client";
const CLAIM_BUCKET = "event-claim-images";
const PUBLIC_BUCKET = "event-images";
function claimPath(url:string):string {
 const base = supabase!.storage.from(CLAIM_BUCKET).getPublicUrl("").data.publicUrl;
 const prefix = base.endsWith("/") ? base : base + "/";
 if(!url.startsWith(prefix)) throw new Error("無效的私人圖片路徑");
 const path = url.slice(prefix.length);
 if(!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path)) throw new Error("無效的私人圖片路徑");
 return path;
}
type Proposal={id:string;event_id:string;image_url:string;note:string|null;status:string;created_at:string;publication_status:string;publication_attempts:number;publication_error:string|null;publication_started_at:string|null;published_at:string|null};
export default function ImageReviewPage(){
 const [authorized,setAuthorized]=useState(false);
 const [loading,setLoading]=useState(true);
 const [list,setList]=useState<Proposal[]>([]);
 const [previews,setPreviews]=useState<Record<string,string>>({});
 const [notes,setNotes]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState("");
 const [error,setError]=useState("");
 const refresh=useCallback(async()=>{
  if(!supabase){setError("資料庫未設定");setLoading(false);return;}
  const check=await supabase.rpc("is_super_admin");
  if(check.error||check.data!==true){setAuthorized(false);setList([]);setPreviews({});setError("只有管理員可審批圖片");setLoading(false);return;}
  setAuthorized(true);
  const r=await supabase.from("event_claim_image_proposals").select("id,event_id,image_url,note,status,created_at,publication_status,publication_attempts,publication_error,publication_started_at,published_at").order("created_at",{ascending:false}).limit(200);
  const proposals=(r.data||[]) as Proposal[];
  const signed:Record<string,string>={};
  await Promise.all(proposals.map(async p=>{
   try {
    const preview=await supabase!.storage.from(CLAIM_BUCKET).createSignedUrl(claimPath(p.image_url),600);
    if(preview.data?.signedUrl) signed[p.id]=preview.data.signedUrl;
   } catch { /* invalid paths must not be rendered */ }
  }));
  setPreviews(signed);setError(r.error?.message||"");setList(proposals);setLoading(false);
 },[]);
 useEffect(()=>{void refresh();const timer=window.setInterval(()=>void refresh(),540000);return ()=>window.clearInterval(timer)},[refresh]);
 async function act(p:Proposal,approved:boolean){
  if(!supabase||busy)return;
  if(approved&&!previews[p.id])return;
  setBusy(p.id);setError("");
  try {
   const result=await supabase.rpc("review_event_claim_image",{p_id:p.id,p_approve:approved,p_note:notes[p.id]||null});
   if(result.error)throw new Error(result.error.message);
   await refresh();
  }catch(e){setError(e instanceof Error?e.message:"審批失敗");}
  finally{setBusy("");}
 }
 async function publish(p:Proposal){
  if(!supabase||busy)return;
  setBusy(p.id);setError("");
  let token:string|null=null;
  try{
   const started=await supabase.rpc("begin_claim_image_publication",{p_id:p.id});
   if(started.error)throw new Error(started.error.message);
   token=started.data as string|null;
   if(!token){await refresh();return;}
   const path=claimPath(p.image_url);
   const dest="claim-approved/"+p.id+"/"+path.split("/")[2];
   const source=await supabase.storage.from(CLAIM_BUCKET).download(path);
   if(source.error||!source.data)throw new Error("私人圖片下載失敗");
   const ext=path.split(".").pop();
   const contentType=ext==="png"?"image/png":ext==="webp"?"image/webp":"image/jpeg";
   const uploaded=await supabase.storage.from(PUBLIC_BUCKET).upload(dest,source.data,{contentType,upsert:false});
   // A previous attempt may already have copied the object. Never overwrite it.
   // Verify bytes before finalizing, including when upload response was lost.
   const existing=await supabase.storage.from(PUBLIC_BUCKET).download(dest);
   if(existing.error||!existing.data)throw new Error("公開圖片複製失敗："+(uploaded.error?.message||existing.error?.message||"無法讀取"));
   const [a,b]=await Promise.all([source.data.arrayBuffer(),existing.data.arrayBuffer()]);
   const x=new Uint8Array(a),y=new Uint8Array(b);
   if(x.length!==y.length||!x.every((v,i)=>v===y[i]))throw new Error("公開副本與審批原圖不符，請人工處理");
   const result=await supabase.rpc("finish_claim_image_publication",{p_id:p.id,p_token:token,p_error:null});
   if(result.error||result.data!=="published")throw new Error(result.error?.message||"發布未完成");
   token=null;
   await refresh();
  }catch(e){
   const message=e instanceof Error?e.message:"發布失敗";
   if(token){
    const failed=await supabase.rpc("finish_claim_image_publication",{p_id:p.id,p_token:token,p_error:message});
    if(failed.data==="published"){await refresh();return;}
    await refresh();
    if(failed.error){setError(message+"；狀態未確認，請重新載入，逾五分鐘可重試。");return;}
   }
   setError(message);
  }finally{setBusy("");}
 }
 return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900"><div className="mx-auto max-w-5xl">
  <Link href="/admin" className="text-sm font-bold text-purple-700">← Admin Dashboard</Link>
  <h1 className="mt-4 text-3xl font-black">認領活動圖片審批</h1>
  <p className="mt-2 text-sm text-slate-600">批准只記錄審核結果；正式發布才更新原活動封面。請先核對圖片與原活動相符、版權及內容準確性。</p>
  {error&&<p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm">{error}</p>}
  {loading?<p className="mt-5">正在載入…</p>:authorized&&list.length===0?<p className="mt-5">沒有圖片申請。</p>:null}
  {authorized&&<div className="mt-6 grid gap-5 sm:grid-cols-2">{list.map(p=><article key={p.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
   <div className="aspect-video bg-slate-100">{previews[p.id]?<img src={previews[p.id]} alt="活動圖片審核預覽" className="h-full w-full object-contain"/>:<p className="p-4 text-sm">無法預覽私人圖片</p>}</div>
   <div className="space-y-3 p-4">
    <span className="text-sm font-bold">{p.status==="pending"?"待審批":p.status==="approved"?"已批准":"已拒絕"}</span>
    {p.status==="approved"&&<div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm"><p>發布狀態：{p.publication_status==="published"?"已發布":p.publication_status==="publishing"?"發布中":p.publication_status==="failed"?"發布失敗":"等待發布"} · 嘗試 {p.publication_attempts} 次</p>{p.publication_error&&<p role="alert">{p.publication_error}</p>}{p.published_at&&<p>{new Date(p.published_at).toLocaleString("zh-HK")}</p>}{p.publication_status!=="published"&&<button disabled={!!busy} onClick={()=>void publish(p)} className="rounded-lg bg-purple-700 px-3 py-2 font-bold text-white disabled:opacity-40">{p.publication_status==="not_started"?"正式發布":"重新嘗試發布"}</button>}{p.publication_status==="publishing"&&<p>如上次中斷，五分鐘後可重試。</p>}</div>}
    {p.note&&<p className="text-sm">{p.note}</p>}
    <Link href={`/events/${p.event_id}`} target="_blank" className="block text-sm font-bold text-purple-700 underline">查看原活動</Link>
    {p.status==="pending"&&<>
     <textarea aria-label="審批備註" placeholder="審批備註" value={notes[p.id]||""} onChange={e=>setNotes(s=>({...s,[p.id]:e.target.value}))} className="w-full rounded-lg border p-2 text-sm"/>
     <div className="flex gap-2">
      <button disabled={!!busy||!previews[p.id]} onClick={()=>void act(p,true)} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-40">批准圖片（不發布）</button>
      <button disabled={!!busy} onClick={()=>void act(p,false)} className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-bold text-rose-800 disabled:opacity-40">拒絕</button>
     </div></>}
   </div></article>)}</div>}
 </div></main>;
}