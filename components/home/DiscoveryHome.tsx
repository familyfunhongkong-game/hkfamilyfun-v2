"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, MapPin, CalendarDays, Clock3, Gift, Palette, Trees, ChevronRight, ArrowUpRight, Sparkles, Heart } from "lucide-react";
import type { Event } from "@/lib/types";
import { uiText, type AppLocale } from "@/lib/i18n/config";
import type { PublicPromotionBanner } from "@/lib/content/public";
import ResilientEventImage from "@/components/resilient-event-image";
import PublicCoverGate from "@/components/events/PublicCoverGate";
import {isCoverCandidate} from "@/lib/events/cover-gate";

const SEASONAL=["697e3aba-a507-4c2a-bd8f-5d7dd8feba41","e6a7ad2a-0920-4048-bc42-397749ff8956","ef678194-4882-419f-be81-bd1ffee5d438"];
function usableCover(e:Event){return isCoverCandidate(e.image);}
function HomeCard({event,locale,sessions=[]}:{event:Event;locale:AppLocale;sessions?:Event[]}){
 const tr=(tc:string,sc:string,en:string)=>uiText(locale,tc,sc,en);
 const href="/events/"+event.id;
 const dates=event.date===event.endDate||!event.endDate?event.date:event.date+" – "+event.endDate;
 return <PublicCoverGate src={event.image} locale={locale}><article data-discovery-card className="min-w-0 overflow-hidden rounded-[var(--hkff-card-radius)] border border-slate-200 bg-white">
  <Link href={href} className="block">
   <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
    <ResilientEventImage src={event.image} alt={event.title} className="h-full w-full object-cover" compactFallback/>
   </div>
   <div className="min-w-0 p-3 sm:p-4">
    <p className="text-xs font-semibold text-[var(--hkff-primary)]">{event.category}</p>
    <h3 className="mt-1 line-clamp-2 break-words text-sm font-bold leading-5 text-slate-950 sm:text-base">{event.title}</h3>
    <p className="mt-2 flex items-start gap-1 text-xs leading-5 text-slate-600"><CalendarDays size={13} className="mt-1 shrink-0"/><span className="min-w-0">{dates}</span></p>
    <p className="flex items-center gap-1 text-xs leading-5 text-slate-600"><MapPin size={13} className="shrink-0"/><span className="truncate">{event.district}</span></p>
    <p className="mt-2 line-clamp-2 text-sm font-bold text-slate-900">{event.price||(event.priceType==="free"?tr("免費","免费","Free"):tr("收費詳情見官網","收费详情见官网","See official pricing"))}</p>
   </div>
  </Link>
  {sessions.length>1&&<details className="border-t border-slate-100 px-3 py-2 text-xs text-slate-700"><summary className="cursor-pointer py-2 font-semibold text-violet-700">{tr("查看全部場次","查看全部场次","View all sessions")} ({sessions.length})</summary><ul className="space-y-2 pb-2">{sessions.map(session=><li key={session.id}><Link className="block rounded border border-slate-200 px-2 py-2 hover:bg-violet-50" href={"/events/"+session.id}>{session.date}{session.time?" · "+session.time:""}</Link></li>)}</ul></details>}
 </article></PublicCoverGate>
}
export default function DiscoveryHome({events,top,middle,locale}:{events:Event[];top:PublicPromotionBanner[];middle:PublicPromotionBanner[];locale:AppLocale}){
 const tr=(tc:string,sc:string,en:string)=>uiText(locale,tc,sc,en);
 const dateParts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const part=(type:string)=>dateParts.find(p=>p.type===type)?.value||"";
 const today=part("year")+"-"+part("month")+"-"+part("day");
 const christmasSeason=part("month")==="12";
 const eligible=events.filter(e=>usableCover(e)&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&(e.endDate||e.date)>=today);
 const byId=new Map(eligible.map(e=>[e.id,e]));
 const approved=(banners:PublicPromotionBanner[])=>banners.filter(b=>!b.isPaid&&b.sponsorName==="HK Family Fun").flatMap(b=>{const id=/^\/events\/([0-9a-f-]{36})$/i.exec(b.targetUrl)?.[1];const e=id?byId.get(id):undefined;return e?[e]:[]});
 const seasonal=christmasSeason?SEASONAL.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]):[];
 const normalize=(value:string|undefined)=>(value||"").normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
 // Group only identical programme, venue and official source. Keep distinct venues and sources.
 const seriesKey=(e:Event)=>e.officialLink&&e.venue&&e.organizer
   ? JSON.stringify([normalize(e.title),normalize(e.venue),normalize(e.organizer),e.officialLink.trim().replace(/\/$/,"")])
   : e.id;
 const sessions=new Map<string,Event[]>();
 for(const e of eligible){const key=seriesKey(e);const group=sessions.get(key)||[];if(!group.some(x=>x.id===e.id))group.push(e);sessions.set(key,group);}
 for(const group of sessions.values())group.sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.id.localeCompare(b.id));
 const unique=(items:Event[])=>{const seen=new Set<string>();return items.filter(e=>{const key=seriesKey(e);if(seen.has(key))return false;seen.add(key);return true;});};
 const sessionsFor=(e:Event)=>sessions.get(seriesKey(e))||[e];
 const curated=unique([...approved(top),...seasonal,...eligible.filter(e=>e.featured),...eligible]).slice(0,5);
 const lead=curated[0];
 const heroEvents=curated.slice(0,3);
 const mid=unique(approved(middle)).filter(e=>!curated.some(c=>seriesKey(c)===seriesKey(e))).slice(0,2);
 const displayedIds=new Set([...curated,...mid].map(seriesKey));
 const latest=unique([...eligible].sort((a,b)=>(b.updatedAt||b.date).localeCompare(a.updatedAt||a.date)||a.id.localeCompare(b.id))).filter(e=>!displayedIds.has(seriesKey(e)));
 const [visibleCount,setVisibleCount]=useState(8);
 const sentinel=useRef<HTMLDivElement>(null);
 const [autoScroll,setAutoScroll]=useState(true);
 const hasMore=visibleCount<latest.length;
 useEffect(()=>{
  const target=sentinel.current;
  if(!target||!hasMore||!autoScroll||typeof IntersectionObserver==="undefined")return;
  let triggered=false;
  const observer=new IntersectionObserver(entries=>{
   if(triggered||!entries.some(entry=>entry.isIntersecting))return;
   triggered=true;observer.disconnect();
   setVisibleCount(count=>Math.min(count+8,latest.length));
  },{rootMargin:"240px 0px"});
  observer.observe(target);
  return ()=>observer.disconnect();
 },[visibleCount,latest.length,hasMore,autoScroll]);
 const links=[
 {href:"/today",label:tr("今日","今日","Today"),icon:Clock3,tone:"bg-amber-50 text-amber-700"},
 {href:"/events?date=weekend",label:tr("週末","周末","Weekend"),icon:CalendarDays,tone:"bg-violet-50 text-[var(--hkff-primary)]"},
 {href:"/events?price=free",label:tr("免費","免费","Free"),icon:Gift,tone:"bg-emerald-50 text-emerald-700"},
 {href:"/events?category=workshop",label:tr("工作坊","工作坊","Workshops"),icon:Palette,tone:"bg-rose-50 text-rose-700"},
 {href:"/events/map",label:tr("地點探索","地点探索","Explore map"),icon:MapPin,tone:"bg-sky-50 text-sky-700"},
 {href:"/events?indoor=true",label:tr("室內活動","室内活动","Indoor"),icon:Trees,tone:"bg-lime-50 text-lime-800"},
 {href:"/events?sen=true",label:tr("SEN 友善","SEN 友善","SEN friendly"),icon:Heart,tone:"bg-pink-50 text-pink-700"}
 ];
 return <main data-discovery-home className="w-full min-w-0 bg-white text-slate-950">
  <section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-5 pt-5 sm:px-6 lg:px-8">
   <p className="flex items-center gap-1 text-xs font-semibold text-[var(--hkff-primary)]"><MapPin size={14}/>{tr("香港 · 親子好去處","香港 · 亲子好去处","Hong Kong · Family outings")}</p>
   <h1 className="mt-2 text-[28px] font-extrabold leading-tight tracking-tight sm:text-4xl">{tr("今日同小朋友去邊度？","今天和孩子去哪里？","Find your next family adventure")}</h1>
   <p className="mt-1.5 text-sm leading-6 text-slate-600">{tr("發掘適合一家大細的精彩活動。","发现适合全家的精彩活动。","Discover things to do together.")}</p>
   <form action="/events" method="get" className="mt-4 flex min-w-0 items-center gap-2 rounded-xl border border-slate-300 bg-white p-2 shadow-sm focus-within:border-violet-600">
    <Search className="ml-2 shrink-0 text-slate-500" size={20}/>
    <input name="q" aria-label={tr("搜尋活動","搜索活动","Search events")} placeholder={tr("搜尋活動、地點或興趣","搜索活动、地点或兴趣","Search events, places or interests")} className="min-w-0 flex-1 bg-transparent px-1 text-base outline-none"/>
    <button type="submit" className="min-h-11 shrink-0 rounded-lg bg-[var(--hkff-primary)] px-4 text-sm font-bold text-white">{tr("搜尋","搜索","Search")}</button>
   </form>
   <nav aria-label={tr("快速探索","快速探索","Quick discovery")} className="mt-5 grid grid-cols-4 gap-x-1 gap-y-3 sm:grid-cols-7">
    {links.map(({href,label,icon:Icon,tone})=><Link key={href} href={href} className="flex min-w-0 flex-col items-center gap-1.5 text-center text-[10px] font-semibold sm:text-xs text-slate-700"><span className={"grid h-10 w-10 place-items-center rounded-xl sm:h-12 sm:w-12 "+tone}><Icon size={23}/></span><span>{label}</span></Link>)}
   </nav>
  </section>
  {christmasSeason&&<section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-5 sm:px-6 lg:px-8"><div className="relative overflow-hidden rounded-[var(--hkff-hero-radius)] bg-gradient-to-br from-[#24163D] via-[#6D28D9] to-[#BE185D] p-5 text-white sm:p-8"><span aria-hidden="true" className="pointer-events-none absolute right-5 top-4 text-5xl opacity-20 sm:text-8xl">❄</span><p className="text-sm font-bold text-amber-200">{tr("節日探索","节日探索","Seasonal discovery")}</p><h2 className="relative mt-2 text-2xl font-extrabold sm:text-4xl">{tr("聖誕親子好去處","圣诞亲子好去处","Christmas family outings")}</h2><p className="relative mt-2 text-sm text-white/90">{tr("發掘已公開的節日活動，計劃家庭時光。","发现已公开的节日活动，计划家庭时光。","Explore published seasonal events and plan family time.")}</p><Link href={"/events?q="+encodeURIComponent(tr("聖誕","圣诞","Christmas"))} className="relative mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[var(--hkff-deep)]">{tr("搜尋聖誕活動","搜索圣诞活动","Find Christmas events")}<ArrowUpRight size={16}/></Link></div></section>}
  {!eligible.length&&<section role="status" className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-5 sm:px-6 lg:px-8"><p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">{tr("暫未有符合首頁展示條件的活動，請查看活動搜尋頁。","暂未有符合首页展示条件的活动，请查看活动搜索页。","No events currently meet homepage display criteria. Please check the event search page.")}</p></section>}
  {lead&&<section data-editorial-placement="home_top" aria-label={tr("編輯推介 · 非付費廣告","编辑推荐 · 非付费广告","Editorial pick · not a paid ad")} className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-5 sm:px-6 lg:px-8">
   <div tabIndex={0} aria-label={tr("精選推廣，可左右捲動","精选推广，可左右滚动","Featured promotions, scroll horizontally")} className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto pb-2">
   {heroEvents.map((lead)=><div key={lead.id} className="w-full min-w-0 shrink-0 snap-start"><PublicCoverGate src={lead.image} locale={locale}><Link href={"/events/"+lead.id} className="group relative grid min-w-0 grid-cols-2 overflow-hidden rounded-[var(--hkff-hero-radius)] bg-[var(--hkff-deep)] text-white">
    <div className="relative min-h-[180px] overflow-hidden sm:min-h-64"><ResilientEventImage src={lead.image} alt={lead.title} loading="eager" fetchPriority="high" className="h-full w-full object-cover"/></div>
    <div className="flex min-w-0 flex-col justify-center p-3 sm:p-8">
     <p className="text-xs font-bold text-amber-200">{seasonal.some(e=>e.id===lead.id)?tr("聖誕親子推介","圣诞亲子推荐","Christmas spotlight"):tr("本週編輯推介","本周编辑推荐","Editor's pick")} · {tr("非付費廣告","非付费广告","Not a paid ad")}</p>
     <h2 className="mt-2 text-base font-extrabold leading-snug sm:text-3xl">{lead.title}</h2>
     <p className="mt-2 line-clamp-2 text-xs leading-5 text-white/80 sm:text-sm">{lead.shortDescription}</p>
     <span className="mt-3 inline-flex self-start items-center gap-1 rounded-full bg-white px-3 py-2 text-xs sm:text-sm font-bold text-violet-950">{tr("查看詳情","查看详情","View event")}<ArrowUpRight size={16}/></span>
    </div>
   </Link>{sessionsFor(lead).length>1&&<details className="mt-2 rounded border border-slate-200 p-2 text-sm"><summary className="cursor-pointer font-semibold">{tr("查看全部場次","查看全部场次","View all sessions")} ({sessionsFor(lead).length})</summary>{sessionsFor(lead).map(session=><Link key={session.id} className="block py-2 text-violet-700" href={"/events/"+session.id}>{session.date} {session.time}</Link>)}</details>}</PublicCoverGate></div>)}
   </div>
   {heroEvents.length>1&&<p className="mt-1 text-center text-xs text-slate-500">{tr("左右滑動查看更多精選推廣","左右滑动查看更多精选推广","Swipe or scroll for more featured promotions")}</p>}
  </section>}
  {curated.length>heroEvents.length&&<section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-6 sm:px-6 lg:px-8">
    <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold">{tr("精選活動","精选活动","Handpicked events")}</h2><Link href="/events" className="flex shrink-0 items-center gap-1 text-sm font-bold text-[var(--hkff-primary)]">{tr("查看全部","查看全部","View all")}<ChevronRight size={16}/></Link></div>
    <div className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-4">
    {curated.slice(heroEvents.length).map(e=><div key={e.id} className="w-[76%] min-w-0 max-w-[290px] shrink-0 snap-start sm:w-auto sm:max-w-none"><HomeCard event={e} locale={locale} sessions={sessionsFor(e)}/></div>)}
    </div>
  </section>}
  {mid.length>0&&<section data-editorial-placement="home_middle" className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-6 sm:px-6 lg:px-8"><p className="mb-3 flex gap-2 text-sm font-semibold text-[var(--hkff-primary)]"><Sparkles size={18}/>{tr("編輯推介・非付費廣告","编辑推荐・非付费广告","Editorial picks · not paid ads")}</p><div className="grid grid-cols-2 gap-3">{mid.map(e=><HomeCard key={e.id} event={e} locale={locale} sessions={sessionsFor(e)}/>)}</div></section>}
  {latest.length>0&&<section className="mx-auto max-w-[var(--hkff-content-width)] border-t border-slate-100 px-4 py-6 sm:px-6 lg:px-8"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold">{tr("探索更多活動","探索更多活动","Explore more events")}</h2><Link href="/events" className="flex shrink-0 items-center text-sm font-bold text-[var(--hkff-primary)]">{tr("查看全部","查看全部","View all")}<ChevronRight size={16}/></Link></div><div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">{latest.slice(0,visibleCount).map(e=><HomeCard key={e.id} event={e} locale={locale} sessions={sessionsFor(e)}/>)}</div><div ref={sentinel} className="mt-5 min-h-12 text-center text-xs text-slate-500" aria-live="polite"><p>{hasMore?tr("向下滑動，自動顯示更多活動","向下滑动，自动显示更多活动","Scroll down for more events"):tr("已顯示所有符合首頁展示條件的活動","已显示所有符合首页展示条件的活动","All eligible homepage events displayed")}</p>{hasMore&&<div className="mt-2 flex flex-wrap justify-center gap-3"><button type="button" onClick={()=>setAutoScroll(v=>!v)} className="min-h-11 px-2 underline">{autoScroll?tr("暫停自動載入","暂停自动加载","Pause automatic loading"):tr("恢復自動載入","恢复自动加载","Resume automatic loading")}</button><button type="button" onClick={()=>setVisibleCount(n=>Math.min(n+8,latest.length))} className="min-h-11 px-2 font-semibold text-violet-700 underline">{tr("載入下一批","加载下一批","Load next batch")}</button></div>}</div></section>}
  <section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-8 sm:px-6 lg:px-8"><Link href="/events" className="block rounded-xl border border-violet-200 py-3 text-center text-sm font-bold text-[var(--hkff-primary)]">{tr("搜尋所有已公開活動","搜索所有已公开活动","Browse all published events")}</Link><p className="mt-3 text-center text-xs leading-5 text-slate-500">{tr("活動安排以主辦方最新公布為準。","活动安排以主办方最新公布为准。","Check the organizer for current arrangements.")}</p></section>
 </main>;
}
