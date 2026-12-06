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
  if(!isCoverCandidate(src)||result?.src!==src||!result.ok){
    if(!detail)return null;
    const failed=!isCoverCandidate(src)||(result?.src===src&&!result.ok);
    return <section className="mx-auto max-w-xl p-8" role="status"><p>{failed?(locale==="en"?"Event temporarily unavailable":locale==="zh-Hans"?"活动暂时未能显示":"活動暫時未能顯示"):(locale==="en"?"Loading event image…":locale==="zh-Hans"?"正在载入活动图片…":"正在載入活動圖片…")}</p>{failed&&<Link href="/events" className="mt-4 inline-block text-purple-700 underline">{locale==="en"?"Back to events":locale==="zh-Hans"?"返回活动列表":"返回活動列表"}</Link>}</section>;
  }
  return <CoverContext.Provider value={{src,locale,fail:()=>setResult({src,ok:false})}}><div className="relative h-full min-w-0">{children}</div></CoverContext.Provider>;
}
