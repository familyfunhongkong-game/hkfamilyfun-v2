"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { isAiEventCover, isCoverCandidate } from "@/lib/events/cover-gate";
import type { AppLocale } from "@/lib/i18n/config";

export default function PublicCoverGate({src,locale,children,detail=false}:{src?:string|null;locale:AppLocale;children:ReactNode;detail?:boolean}) {
  const [verifiedSrc,setVerifiedSrc]=useState<string|null>(null);
  const [failedSrc,setFailedSrc]=useState<string|null>(null);
  useEffect(()=>{
    if (!isCoverCandidate(src)) return;
    let active=true;
    const image=new Image();
    const timer=window.setTimeout(()=>{ active=false; setFailedSrc(src); },12000);
    image.onload=()=>{
      void image.decode().then(()=>{
        if(active && image.naturalWidth>0 && image.naturalHeight>0) setVerifiedSrc(src);
      }).catch(()=>{if(active) setFailedSrc(src);}).finally(()=>window.clearTimeout(timer));
    };
    image.onerror=()=>{if(active) setFailedSrc(src);active=false;window.clearTimeout(timer);};
    image.src=src;
    return ()=>{active=false;window.clearTimeout(timer);image.onload=null;image.onerror=null;};
  },[src]);
  if (!isCoverCandidate(src) || verifiedSrc!==src) {
    if (!detail) return null;
    const failed=!isCoverCandidate(src)||failedSrc===src;
    return <section className="mx-auto max-w-xl p-8" role="status"><p>{failed ? (locale==="en"?"Event temporarily unavailable":locale==="zh-Hans"?"活动暂时未能显示":"活動暫時未能顯示") : (locale==="en"?"Loading event image…":locale==="zh-Hans"?"正在载入活动图片…":"正在載入活動圖片…")}</p>{failed && <Link className="mt-4 inline-block text-purple-700 underline" href="/events">{locale==="en"?"Back to events":locale==="zh-Hans"?"返回活动列表":"返回活動列表"}</Link>}</section>;
  }
  return <div className="relative h-full min-w-0">
    {children}
    {isAiEventCover(src) && <span className="pointer-events-none absolute right-2 top-2 z-20 max-w-[75%] rounded bg-slate-950/85 px-2 py-1 text-[10px] font-bold text-white">{locale==="en"?"AI illustration · Not an event photo":locale==="zh-Hans"?"AI示意图 · 非活动实景":"AI示意圖 · 非活動實景"}</span>}
  </div>;
}
