"use client";
import Link from "next/link";
import {useCallback,useEffect,useState} from "react";
import {supabase} from "@/lib/supabase/client";
type Row={id:string;display_name:string;body:string;title?:string;post_id?:string;status:string;source_url?:string|null;created_at:string};
export default function AdminCommunityPage(){
 const [posts,setPosts]=useState<Row[]>([]),[replies,setReplies]=useState<Row[]>([]),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{if(!supabase)return;const auth=await supabase.rpc("is_platform_admin");if(auth.error||auth.data!==true){setPosts([]);setReplies([]);setError("沒有審批權限。");return;}
 const [p,r]=await Promise.all([supabase.from("community_tips").select("id,title,display_name,body,status,source_url,created_at").eq("status","pending").order("created_at").limit(100),supabase.from("community_tip_replies").select("id,post_id,display_name,body,status,created_at").eq("status","pending").order("created_at").limit(100)]);
 if(p.error||r.error){setError("未能讀取審批清單。");return;}setPosts((p.data||[]) as Row[]);setReplies((r.data||[]) as Row[]);
 },[]);useEffect(()=>{void load();},[load]);
 async function review(table:"community_tips"|"community_tip_replies",id:string,approved:boolean){if(!supabase||busy)return;setBusy(true);setError("");setNotice("");try{
 const {data:{user}}=await supabase.auth.getUser();const a=await supabase.rpc("is_platform_admin");if(!user||a.error||a.data!==true)throw Error("authorization");
 const r=await supabase.from(table).update({status:approved?"approved":"rejected",reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",id).eq("status","pending").select("id").maybeSingle();if(r.error||!r.data)throw Error("stale review");
 setNotice(approved?"已批准公開。":"已拒絕投稿。");await load();
 }catch{setError("審批未完成，請重新載入後重試。");}finally{setBusy(false);}}
 return <main className="min-h-screen bg-slate-50 px-4 py-8"><div className="mx-auto max-w-5xl space-y-5"><Link href="/admin" className="text-sm font-bold text-violet-700">← Admin</Link><h1 className="text-3xl font-black">Community 內容審批</h1><p className="text-sm text-slate-600">核對來源、私人資料、兒童安全及內容權利。此版本只公開已批准文字；相片仍保留私人審核。</p>{error&&<p role="alert" className="bg-rose-50 p-3">{error}</p>}{notice&&<p role="status" className="bg-green-50 p-3">{notice}</p>}
 {([[ "community_tips","活動分享",posts],["community_tip_replies","回覆",replies]] as const).map(([table,label,rows])=><section key={table} className="space-y-3"><h2 className="text-xl font-bold">{label} · {rows.length}</h2>{rows.map(x=><article data-community-review={x.id} key={x.id} className="rounded-xl border bg-white p-4"><h3 className="break-words font-bold">{x.title||"會員回覆"}</h3><p className="text-xs text-slate-600">{x.display_name} · {x.created_at}</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{x.body}</p>{x.source_url&&<p className="break-all text-xs">{x.source_url}</p>}<div className="mt-3 flex gap-2"><button data-testid="community-approve" className="rounded-xl bg-emerald-700 px-4 py-2 font-bold text-white" disabled={busy} onClick={()=>void review(table,x.id,true)}>批准</button><button className="rounded-xl border border-rose-300 px-4 py-2 text-rose-700" disabled={busy} onClick={()=>void review(table,x.id,false)}>拒絕</button></div></article>)}</section>)}</div></main>;
}
