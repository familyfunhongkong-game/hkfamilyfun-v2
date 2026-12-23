import { groupMatched } from "@/lib/events/verified-series";
import Link from "next/link";
import { Search, MapPin, CalendarDays, Clock3, Gift, Palette, Trees, ChevronRight, ArrowUpRight, Sparkles, Heart } from "lucide-react";
import type { Event } from "@/lib/types";
import { uiText, type AppLocale } from "@/lib/i18n/config";
import type { PublicPromotionBanner } from "@/lib/content/public";
import ResilientEventImage from "@/components/resilient-event-image";
import PublicCoverGate from "@/components/events/PublicCoverGate";
import EventQuickActions from "@/components/events/EventQuickActions";
import HomeSponsoredPlacement from "@/components/home/HomeSponsoredPlacement";
import {isCoverCandidate} from "@/lib/events/cover-gate";

const SEASONAL=["697e3aba-a507-4c2a-bd8f-5d7dd8feba41","e6a7ad2a-0920-4048-bc42-397749ff8956","ef678194-4882-419f-be81-bd1ffee5d438"];
function usableCover(e:Event){return isCoverCandidate(e.image);}
type HomeEvent = Event & { seriesCount: number; seriesDistricts: string[]; seriesVenues: string[] };
function HomeCard({event,locale}:{event:HomeEvent;locale:AppLocale}){
 const tr=(tc:string,sc:string,en:string)=>uiText(locale,tc,sc,en);
 const href="/events/"+event.id+(event.seriesCount>1?"#event-sessions":"");
 const dates=event.seriesCount>1?tr("多個場次 · 查看日期","多个场次 · 查看日期","Multiple sessions · view dates"):event.date===event.endDate||!event.endDate?event.date:event.date+" – "+event.endDate;
 return <PublicCoverGate src={event.image} locale={locale}><article data-discovery-card className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm transition hover:border-violet-300 hover:shadow-md">
  <Link href={href} className="block">
   <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
    <ResilientEventImage src={event.image} alt={event.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" loading="lazy" compactFallback/>
   </div>
   <div className="min-w-0 p-3 sm:p-4">
    <p className="text-xs font-semibold text-[var(--hkff-primary)]">{event.category}</p>
    <h3 className="hkff-display mt-1 line-clamp-2 break-words text-base font-extrabold leading-snug text-slate-950 sm:text-lg">{event.title}</h3>
    <p className="mt-2 flex items-start gap-1 text-xs leading-5 text-slate-600"><CalendarDays size={13} className="mt-1 shrink-0"/><span className="min-w-0">{dates}</span></p>
    <p className="flex items-center gap-1 text-xs leading-5 text-slate-600"><MapPin size={13} className="shrink-0"/><span className="min-w-0 break-words">{event.seriesCount>1?event.seriesDistricts.join(" · ")||event.seriesVenues.join(" · "):event.venue||event.district}</span></p>
    {event.seriesCount>1&&<p data-home-series-count={event.seriesCount} className="mt-2 inline-flex rounded-lg bg-violet-50 px-2 py-1 text-xs font-bold text-violet-800">{tr(`${event.seriesDistricts.length} 個地區 · ${event.seriesCount} 個場地／場次`,`${event.seriesDistricts.length} 个地区 · ${event.seriesCount} 个场地／场次`,`${event.seriesDistricts.length} districts · ${event.seriesCount} venues / sessions`)}</p>}
    <p className="mt-2 line-clamp-2 text-sm font-bold text-slate-900">{event.price||(event.priceType==="free"?tr("免費","免费","Free"):tr("收費詳情見官網","收费详情见官网","See official pricing"))}</p>
   </div>
  </Link>
  <div className="mt-auto px-3 pb-3 sm:px-4 sm:pb-4"><EventQuickActions event={event} locale={locale} multiple={event.seriesCount>1}/></div>
 </article></PublicCoverGate>
}
export default function DiscoveryHome({events,top,middle,locale}:{events:Event[];top:PublicPromotionBanner[];middle:PublicPromotionBanner[];locale:AppLocale}){
 const tr=(tc:string,sc:string,en:string)=>uiText(locale,tc,sc,en);
 const dateParts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const part=(type:string)=>dateParts.find(p=>p.type===type)?.value||"";
 const today=part("year")+"-"+part("month")+"-"+part("day");
 const christmasSeason=part("month")==="12";
 const rawEligible=events.filter(e=>usableCover(e)&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&(e.endDate||e.date)>=today);
 const members=events.every(e=>e.seriesMembershipLoaded)?events.flatMap(e=>e.seriesId?[{event_id:e.id,series_id:e.seriesId,sort_order:e.seriesOrder||0}]:[]):null;
 const grouped=groupMatched(rawEligible,rawEligible,members);
 const eligible:HomeEvent[]=grouped.map(({event,sessions})=>({
  ...event,seriesCount:sessions.length,
  seriesDistricts:[...new Set(sessions.map(s=>s.district).filter(Boolean))],
  seriesVenues:[...new Set(sessions.map(s=>s.venue||s.district).filter(Boolean))],
  price:sessions.every(s=>s.price===event.price&&s.priceType===event.priceType)?event.price:tr("按場次收費","按场次收费","Pricing varies by session")
 }));
 const byId=new Map<string,HomeEvent>();
 grouped.forEach(({sessions},i)=>sessions.forEach(s=>byId.set(s.id,eligible[i])));
 const approved=(banners:PublicPromotionBanner[])=>banners.filter(b=>!b.isPaid&&b.sponsorName==="HK Family Fun").flatMap(b=>{const id=/^\/events\/([0-9a-f-]{36})$/i.exec(b.targetUrl)?.[1];const e=id?byId.get(id):undefined;return e?[e]:[]});
 const seasonal=christmasSeason?SEASONAL.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]):[];
 const unique=(items:HomeEvent[])=>[...new Map(items.map(e=>[e.id,e])).values()];
 const monthPrefix=today.slice(0,7);
 const monthEligible=eligible.filter(e=>e.date.slice(0,7)<=monthPrefix&&(e.endDate||e.date)>=today);
 const curated=unique([...approved(top),...seasonal,...monthEligible.filter(e=>e.featured),...monthEligible,...eligible.filter(e=>e.featured),...eligible]).slice(0,5);
 const lead=curated[0];
 const heroEvents=curated.slice(0,3);
 const mid=unique([...approved(middle),...seasonal,...eligible.filter(e=>e.featured),...eligible]).filter(e=>!curated.some(c=>c.id===e.id)).slice(0,2);
 const displayedIds=new Set([...curated,...mid].map(e=>e.id));
 const monthExtra=monthEligible.filter(e=>!displayedIds.has(e.id)).slice(0,3);
 monthExtra.forEach(e=>displayedIds.add(e.id));
 const latest=[...eligible].sort((a,b)=>(b.updatedAt||b.date).localeCompare(a.updatedAt||a.date)).filter(e=>!displayedIds.has(e.id)).slice(0,8);
 const links=[
 {href:"/today",label:tr("今日","今日","Today"),icon:Clock3,tone:"bg-amber-50 text-amber-700"},
 {href:"/events?date=weekend",label:tr("週末","周末","Weekend"),icon:CalendarDays,tone:"bg-violet-50 text-[var(--hkff-primary)]"},
 {href:"/events?price=free",label:tr("免費","免费","Free"),icon:Gift,tone:"bg-emerald-50 text-emerald-700"},
 {href:"/events?category=workshop",label:tr("工作坊","工作坊","Workshops"),icon:Palette,tone:"bg-rose-50 text-rose-700"},
 {href:"/events/map",label:tr("地點探索","地点探索","Explore map"),icon:MapPin,tone:"bg-sky-50 text-sky-700"},
 {href:"/events?indoor=true",label:tr("室內活動","室内活动","Indoor"),icon:Trees,tone:"bg-lime-50 text-lime-800"},
 {href:"/events?sen=true",label:tr("SEN 友善","SEN 友善","SEN friendly"),icon:Heart,tone:"bg-pink-50 text-pink-700"}
 ];
 return <main data-discovery-home className="w-full min-w-0 bg-[#faf8f6] text-slate-950">
  <section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-7 pt-8 sm:px-6 lg:px-8 lg:pt-12">
   <p className="flex items-center gap-1 text-xs font-semibold text-[var(--hkff-primary)]"><MapPin size={14}/>{tr("香港 · 親子好去處","香港 · 亲子好去处","Hong Kong · Family outings")}</p>
   <h1 className="hkff-display mt-2 max-w-4xl text-[32px] font-extrabold leading-tight tracking-tight text-[var(--hkff-deep)] sm:text-5xl">{tr("今日同小朋友去邊度？","今天和孩子去哪里？","Find your next family adventure")}</h1>
   <p className="mt-2 text-base leading-7 text-slate-600">{tr("發掘適合一家大細的精彩活動。","发现适合全家的精彩活动。","Discover things to do together.")}</p>
   <form action="/events" method="get" className="mt-4 flex min-w-0 items-center gap-2 rounded-2xl border border-violet-200 bg-white p-2 shadow-sm focus-within:border-violet-600">
    <Search className="ml-2 shrink-0 text-slate-500" size={20}/>
    <input name="q" aria-label={tr("搜尋活動","搜索活动","Search events")} placeholder={tr("搜尋活動、地點或興趣","搜索活动、地点或兴趣","Search events, places or interests")} className="min-w-0 flex-1 bg-transparent px-1 text-base outline-none"/>
    <button type="submit" className="min-h-11 shrink-0 rounded-lg bg-[var(--hkff-primary)] px-4 text-sm font-bold text-white">{tr("搜尋","搜索","Search")}</button>
   </form>
   <nav aria-label={tr("快速探索","快速探索","Quick discovery")} className="mt-6 grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-7">
    {links.map(({href,label,icon:Icon,tone})=><Link key={href} href={href} className="flex min-h-11 min-w-0 flex-col items-center gap-1.5 rounded-xl bg-white p-2 text-center text-xs font-semibold sm:text-sm text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"><span className={"grid h-10 w-10 place-items-center rounded-xl sm:h-12 sm:w-12 "+tone}><Icon size={23}/></span><span>{label}</span></Link>)}
   </nav>
  </section>
  {christmasSeason&&<section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-5 sm:px-6 lg:px-8"><div className="relative overflow-hidden rounded-[var(--hkff-hero-radius)] bg-gradient-to-br from-[#24163D] via-[#6D28D9] to-[#BE185D] p-5 text-white sm:p-8"><span aria-hidden="true" className="pointer-events-none absolute right-5 top-4 text-5xl opacity-20 sm:text-8xl">❄</span><p className="text-sm font-bold text-amber-200">{tr("節日探索","节日探索","Seasonal discovery")}</p><h2 className="relative mt-2 text-2xl font-extrabold sm:text-4xl">{tr("聖誕親子好去處","圣诞亲子好去处","Christmas family outings")}</h2><p className="relative mt-2 text-sm text-white/90">{tr("發掘已公開的節日活動，計劃家庭時光。","发现已公开的节日活动，计划家庭时光。","Explore published seasonal events and plan family time.")}</p><Link href={"/events?q="+encodeURIComponent(tr("聖誕","圣诞","Christmas"))} className="relative mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[var(--hkff-deep)]">{tr("搜尋聖誕活動","搜索圣诞活动","Find Christmas events")}<ArrowUpRight size={16}/></Link></div></section>}
  {!eligible.length&&<section role="status" className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-5 sm:px-6 lg:px-8"><p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">{tr("暫未有符合首頁展示條件的活動，請查看活動搜尋頁。","暂未有符合首页展示条件的活动，请查看活动搜索页。","No events currently meet homepage display criteria. Please check the event search page.")}</p></section>}
  {lead&&<section data-editorial-placement="home_top" aria-label={tr("編輯推介 · 非付費廣告","编辑推荐 · 非付费广告","Editorial pick · not a paid ad")} className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-5 sm:px-6 lg:px-8">
   <div tabIndex={0} aria-label={tr("精選推廣，可左右捲動","精选推广，可左右滚动","Featured promotions, scroll horizontally")} className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto pb-2">
   {heroEvents.map((lead)=><div key={lead.id} className="w-full min-w-0 shrink-0 snap-start"><PublicCoverGate src={lead.image} locale={locale}><Link href={"/events/"+lead.id+(lead.seriesCount>1?"#event-sessions":"")} className="group relative grid min-w-0 grid-cols-1 overflow-hidden sm:grid-cols-2 rounded-[var(--hkff-hero-radius)] bg-[var(--hkff-deep)] text-white">
    <div className="relative aspect-[16/10] overflow-hidden sm:aspect-auto sm:min-h-72"><ResilientEventImage src={lead.image} alt={lead.title} loading={lead.id===heroEvents[0]?.id?"eager":"lazy"} fetchPriority={lead.id===heroEvents[0]?.id?"high":"auto"} className="h-full w-full object-cover"/></div>
    <div className="flex min-w-0 flex-col justify-center p-5 sm:p-8">
     <p className="text-xs font-bold text-amber-200">{seasonal.some(e=>e.id===lead.id)?tr("聖誕親子推介","圣诞亲子推荐","Christmas spotlight"):tr("本週編輯推介","本周编辑推荐","Editor's pick")} · {tr("非付費廣告","非付费广告","Not a paid ad")}</p>
     <h2 className="hkff-display mt-2 text-xl font-extrabold leading-snug sm:text-3xl">{lead.title}</h2>
     <p className="mt-2 line-clamp-2 text-xs leading-5 text-white/80 sm:text-sm">{lead.shortDescription}</p>
     <span className="mt-3 inline-flex self-start items-center gap-1 rounded-full bg-white px-3 py-2 text-xs sm:text-sm font-bold text-violet-950">{tr("查看詳情","查看详情","View event")}<ArrowUpRight size={16}/></span>
    </div>
   </Link><div className="mt-2 rounded-xl bg-white p-2"><EventQuickActions event={lead} locale={locale} multiple={lead.seriesCount>1}/></div></PublicCoverGate></div>)}
   </div>
   {heroEvents.length>1&&<p className="mt-1 text-center text-xs text-slate-500">{tr("左右滑動查看更多精選推廣","左右滑动查看更多精选推广","Swipe or scroll for more featured promotions")}</p>}
  </section>}
  <HomeSponsoredPlacement banners={top} locale={locale} placement="home_top"/>
  {curated.length>heroEvents.length&&<section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-6 sm:px-6 lg:px-8">
    <div className="mb-3 flex items-center justify-between gap-3"><h2 className="hkff-display text-2xl font-extrabold text-[var(--hkff-deep)]">{tr("精選活動","精选活动","Handpicked events")}</h2><Link href="/events" className="flex shrink-0 items-center gap-1 text-sm font-bold text-[var(--hkff-primary)]">{tr("查看全部","查看全部","View all")}<ChevronRight size={16}/></Link></div>
    <div className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2">
    {curated.slice(heroEvents.length).map(e=><div key={e.id} className="w-[85%] min-w-0 max-w-[340px] shrink-0 snap-start sm:w-auto sm:max-w-none"><HomeCard event={e} locale={locale}/></div>)}
    </div>
  </section>}
  {monthExtra.length>0&&<section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-8 sm:px-6 lg:px-8"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="hkff-display text-2xl font-extrabold text-[var(--hkff-deep)]">{tr("今個月親子好去處","本月亲子好去处","This month’s family outings")}</h2><Link href="/events" className="shrink-0 text-sm font-bold text-violet-800">{tr("更多活動","更多活动","More events")} ›</Link></div><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{monthExtra.map(e=><HomeCard key={e.id} event={e} locale={locale}/>)}</div></section>}
  <HomeSponsoredPlacement banners={middle} locale={locale} placement="home_middle"/>
  {mid.length>0&&<section data-editorial-placement="home_middle" className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-6 sm:px-6 lg:px-8"><p className="mb-3 flex gap-2 text-sm font-semibold text-[var(--hkff-primary)]"><Sparkles size={18}/>{tr("編輯推介・非付費廣告","编辑推荐・非付费广告","Editorial picks · not paid ads")}</p><div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{mid.map(e=><HomeCard key={e.id} event={e} locale={locale}/>)}</div></section>}
  {latest.length>0&&<section className="mx-auto max-w-[var(--hkff-content-width)] border-t border-slate-100 px-4 py-6 sm:px-6 lg:px-8"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold">{tr("探索更多活動","探索更多活动","Explore more events")}</h2><Link href="/events" className="flex shrink-0 items-center text-sm font-bold text-[var(--hkff-primary)]">{tr("查看全部","查看全部","View all")}<ChevronRight size={16}/></Link></div><div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{latest.map(e=><HomeCard key={e.id} event={e} locale={locale}/>)}</div></section>}
  <section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-8 sm:px-6 lg:px-8"><div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-100 bg-violet-50 p-5 sm:p-6"><div><h2 className="hkff-display text-lg font-extrabold text-violet-950">{tr("親子品牌合作","亲子品牌合作","Partner with HK Family Fun")}</h2><p className="mt-1 text-sm text-slate-700">{tr("活動推廣、節日企劃及品牌優惠合作。","活动推广、节日企划及品牌优惠合作。","Event promotion, seasonal campaigns and brand offers.")}</p></div><a href="mailto:info@hkfamilyfun.com" className="inline-flex min-h-11 items-center rounded-xl bg-violet-800 px-5 py-2 text-sm font-bold text-white">{tr("查詢廣告合作","查询广告合作","Advertising enquiries")}</a></div></section>
  <section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-8 sm:px-6 lg:px-8"><Link href="/events" className="block rounded-xl border border-violet-200 py-3 text-center text-sm font-bold text-[var(--hkff-primary)]">{tr("搜尋所有已公開活動","搜索所有已公开活动","Browse all published events")}</Link><p className="mt-3 text-center text-xs leading-5 text-slate-500">{tr("活動安排以主辦方最新公布為準。","活动安排以主办方最新公布为准。","Check the organizer for current arrangements.")}</p></section>
 </main>;
}
