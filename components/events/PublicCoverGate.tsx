"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { isCoverCandidate } from "@/lib/events/cover-gate";
import type { AppLocale } from "@/lib/i18n/config";

type CoverContextValue={src:string;fail:()=>void;locale:AppLocale};
const CoverContext=createContext<CoverContextValue|null>(null);
export function usePublicCoverContext(){return useContext(CoverContext);}
export function verifyCoverImage(src:unknown):Promise<boolean>{
  if(!isCoverCandidate(src))return Promise.resolve(false);
  return new Promise(resolve=>{
    const img=new Image();
    let done=false;
    const finish=(ok:boolean)=>{if(done)return;done=true;window.clearTimeout(timer);img.onload=null;img.onerror=null;resolve(ok);};
    const timer=window.setTimeout(()=>finish(false),12000);
    img.onload=()=>{void img.decode().then(()=>finish(img.naturalWidth>0&&img.naturalHeight>0)).catch(()=>finish(false));};
    img.onerror=()=>finish(false);
    img.src=src;
  });
}
export default function PublicCoverGate({src,locale,children,detail=false}:{src?:string|null;locale:AppLocale;children:ReactNode;detail?:boolean}) {
  const [result,setResult]=useState<{src:string;ok:boolean}|null>(null);
  useEffect(()=>{
    if(!isCoverCandidate(src))return;
    let active=true;
    void verifyCoverImage(src).then(ok=>{if(active)setResult({src,ok});});
    return ()=>{active=false;};
  },[src]);
  // An approved event's text and organizer link must remain readable even when
  // the visitor's browser cannot decode its reviewed cover. Keep list cards
  // subject to the existing image gate; never relax publication or RLS checks.
  if (detail && isCoverCandidate(src)) {
    const failed = result?.src === src && !result.ok;
    return (
      <CoverContext.Provider value={{src,locale,fail:()=>setResult({src,ok:false})}}>
        <div className="relative h-full min-w-0">
          {failed && <p role="status" className="mx-auto max-w-7xl px-4 py-3 text-sm text-slate-600">{locale==="en"?"The event image could not be loaded. Event details and the official organizer link remain available below.":locale==="zh-Hans"?"活动图片暂时未能载入，仍可查看下方活动详情及主办单位链接。":"活動圖片暫時未能載入，仍可查看下方活動詳情及主辦單位連結。"}</p>}
          {children}
        </div>
      </CoverContext.Provider>
    );
  }
  if(!isCoverCandidate(src)||result?.src!==src||!result.ok){
    const failed=!isCoverCandidate(src)||(result?.src===src&&!result.ok);
    if(!detail)return failed ? null : <div role="status" aria-label={locale==="en"?"Loading event image":locale==="zh-Hans"?"正在载入活动图片":"正在載入活動圖片"} className="min-w-0 overflow-hidden rounded-[var(--hkff-card-radius)] border border-slate-200 bg-white"><div className="aspect-[16/10] bg-slate-100 motion-safe:animate-pulse"/><div className="space-y-2 p-3"><div className="h-3 w-1/3 rounded bg-slate-100"/><div className="h-4 w-4/5 rounded bg-slate-100"/><div className="h-3 w-1/2 rounded bg-slate-100"/></div></div>;
    return <section className="mx-auto max-w-xl p-8" role="status"><p>{failed?(locale==="en"?"Event temporarily unavailable":locale==="zh-Hans"?"活动暂时未能显示":"活動暫時未能顯示"):(locale==="en"?"Loading event image…":locale==="zh-Hans"?"正在载入活动图片…":"正在載入活動圖片…")}</p>{failed&&<Link href="/events" className="mt-4 inline-block text-purple-700 underline">{locale==="en"?"Back to events":locale==="zh-Hans"?"返回活动列表":"返回活動列表"}</Link>}</section>;
  }
  return <CoverContext.Provider value={{src,locale,fail:()=>setResult({src,ok:false})}}><div className="relative h-full min-w-0">{children}</div></CoverContext.Provider>;
}
