"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type Notice = { key: string; label: string; href: string };
type Props = {
  userId: string;
  upcoming: {id:string; title_tc:string|null; start_date:string|null}[];
  unavailable: string[];
};

export default function MemberInbox({userId,upcoming,unavailable}:Props) {
  const [community,setCommunity]=useState<Notice[]>([]);
  const [state,setState]=useState<"loading"|"ready"|"error">("loading");
  const [refresh,setRefresh]=useState(0);
  const [unreadOnly,setUnreadOnly]=useState(false);
  const [read,setRead]=useState<string[]>([]);
  const [storageIssue,setStorageIssue]=useState(false);
  const storageKey="hkff:member:read:v1:"+userId;

  useEffect(()=>{
    const sync=()=>{
      try{
        const values:unknown=JSON.parse(localStorage.getItem(storageKey)||"[]");
        setRead(Array.isArray(values)?values.filter(v=>typeof v==="string").slice(-500):[]);
      }catch{setStorageIssue(true);}
    };
    sync();
    const listen=(e:StorageEvent)=>{if(e.key===storageKey||e.key===null)sync();};
    window.addEventListener("storage",listen);
    return ()=>window.removeEventListener("storage",listen);
  },[storageKey]);

  useEffect(()=>{
    let active=true;
    async function fetchUpdates(){
      const client=supabase;
      if(!client)throw Error("offline");
      const posts=await client.from("community_tips").select("id,title,status")
        .eq("author_id",userId).order("created_at",{ascending:false}).limit(50);
      if(posts.error)throw posts.error;
      const items:Notice[]=[];
      const titles=new Map<string,string>();
      for(const post of posts.data){
        const title=String(post.title||"我的投稿");
        const status=post.status==="approved"?"已發布":post.status==="rejected"?"未獲批准":post.status==="pending"?"等候審批":"狀態已更新";
        items.push({key:"post:"+post.id+":"+post.status,label:"投稿"+status+" · "+title,href:"/community"});
        if(post.status==="approved")titles.set(post.id,title);
      }
      if(titles.size){
        const replies=await client.from("community_tip_replies").select("id,post_id")
          .in("post_id",Array.from(titles.keys())).eq("status","approved").neq("author_id",userId)
          .order("created_at",{ascending:false}).limit(50);
        if(replies.error)throw replies.error;
        items.unshift(...replies.data.map(row=>({key:"reply:"+row.id,label:"收到回覆 · "+titles.get(row.post_id),href:"/community"})));
      }
      if(active){setCommunity(items);setState("ready");}
    }
    void fetchUpdates().catch(()=>{if(active)setState("error");});
    return ()=>{active=false;};
  },[userId,refresh]);

  const items:Notice[]=[
    ...upcoming.map(e=>({key:"start:"+e.id+":"+e.start_date,label:"七日內開始 · "+e.start_date+" · "+(e.title_tc||"活動"),href:"/events/"+e.id})),
    ...(unavailable.length?[{key:"unavailable:"+[...unavailable].sort().join(","),label:unavailable.length+" 項收藏已下架或暫未公開",href:"#member-saved"}]:[]),
    ...community
  ];
  const unread=items.filter(item=>!read.includes(item.key));
  function mark(keys:string[],value:boolean){
    const next=value?Array.from(new Set([...read,...keys])).slice(-500):read.filter(k=>!keys.includes(k));
    setRead(next);
    try{localStorage.setItem(storageKey,JSON.stringify(next));setStorageIssue(false);}
    catch{setStorageIssue(true);}
  }
  const visible=unreadOnly?unread:items;
  return <section aria-label="會員通知中心" className="space-y-3 rounded-2xl bg-violet-50 p-4">
    <h2 className="text-lg font-bold">通知中心 <span data-testid="member-unread" aria-live="polite" className="text-sm text-purple-800">{unread.length} 則未讀</span></h2>
    <div className="flex flex-wrap gap-2 text-sm">
      <button type="button" aria-pressed={unreadOnly} className="rounded-lg border bg-white p-2" onClick={()=>setUnreadOnly(!unreadOnly)}>{unreadOnly?"顯示全部":"只看未讀"}</button>
      <button type="button" data-testid="member-read-all" disabled={!unread.length} className="p-2 underline disabled:opacity-50" onClick={()=>mark(unread.map(x=>x.key),true)}>全部已讀</button>
    </div>
    {state==="loading"&&<p role="status">正在載入社群通知…</p>}
    {state==="error"&&<p role="alert">未能載入社群通知。<button type="button" className="underline" onClick={()=>{setState("loading");setRefresh(n=>n+1);}}>重試</button></p>}
    {!visible.length&&state==="ready"&&<p>{unreadOnly?"所有通知已讀。":"暫時沒有通知。"}</p>}
    <ul className="max-h-80 overflow-auto">{visible.map(item=>{
      const seen=read.includes(item.key);
      return <li key={item.key} data-testid="member-notification" className="flex flex-wrap items-center justify-between gap-2 border-t border-purple-100 py-2">
        <Link className={"min-w-0 break-words py-2 text-sm "+(seen?"text-slate-600":"font-bold text-purple-900")} href={item.href} onClick={()=>mark([item.key],true)}>{item.label}</Link>
        <button type="button" className="py-2 text-sm underline" onClick={()=>mark([item.key],!seen)}>{seen?"標為未讀":"標為已讀"}</button>
      </li>;
    })}</ul>
    <p className="text-xs text-slate-600">按香港日期顯示收藏提醒，另顯示最近 50 篇投稿及最多 50 則已公開回覆。{storageIssue?"瀏覽器未能儲存已讀狀態。":"已讀狀態只儲存在此瀏覽器。"}</p>
  </section>;
}
