import Link from "next/link";
import { Search, MapPin, CalendarDays, Clock3, Gift, Palette, Trees, ChevronRight, ArrowUpRight, Sparkles, Heart } from "lucide-react";
import type { Event } from "@/lib/types";
import { uiText, type AppLocale } from "@/lib/i18n/config";
import type { PublicPromotionBanner } from "@/lib/content/public";
import ResilientEventImage from "@/components/resilient-event-image";
import PublicCoverGate from "@/components/events/PublicCoverGate";
import DiscoveryHeroCarousel from "@/components/home/DiscoveryHeroCarousel";
import {isCoverCandidate} from "@/lib/events/cover-gate";
import {formatEventCardDate} from "@/lib/events/card-date";
import {groupProgrammeCards,multiDistrictLabel,programmeScheduleLabel} from "@/lib/events/programme-groups";

const SEASONAL=["540b9ed3-427a-42e7-8153-5e44cd63f7f7","697e3aba-a507-4c2a-bd8f-5d7dd8feba41","e6a7ad2a-0920-4048-bc42-397749ff8956","ef678194-4882-419f-be81-bd1ffee5d438"];
function usableCover(e:Event){return isCoverCandidate(e.image);}
export function HomeCard({event,locale}:{event:Event;locale:AppLocale}){
 const tr=(tc:string,sc:string,en:string)=>uiText(locale,tc,sc,en);
 const href="/events/"+event.id;
 const dates=formatEventCardDate(event.date,event.endDate,locale,true);
 const districts=event.programmeDistricts??[];
 const multi=districts.length>1;
 const multiSession=(event.programmeSessionCount??0)>1;
 return <PublicCoverGate src={event.image} locale={locale}><article data-discovery-card data-programme-card={event.programmeKey} className="group h-full min-w-0 overflow-hidden rounded-[var(--hkff-card-radius)] border border-slate-200 bg-white shadow-sm transition hover:border-violet-200 hover:shadow-md">
  <Link href={href} className="flex h-full flex-col focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-violet-600">
   <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
    <ResilientEventImage src={event.image} alt={event.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" compactFallback/>
   </div>
   <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
    <div className="flex flex-wrap items-center gap-1">
     <p className="inline-block rounded-md bg-violet-50 px-2 py-1 text-xs font-bold text-[var(--hkff-primary)]">{event.category}</p>
     {event.senFriendly&&<span className="rounded-md bg-fuchsia-50 px-2 py-1 text-xs font-semibold text-fuchsia-800">{tr("SEN 友善","SEN 友善","SEN friendly")}</span>}
     {event.indoor&&<span className="rounded-md bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-800">{tr("室內","室内","Indoor")}</span>}
    </div>
    <h3 className="mt-1 line-clamp-2 break-words text-sm font-bold leading-5 text-slate-950 sm:text-base">{event.title}</h3>
    <p className="mt-2 flex items-start gap-1 text-xs leading-5 text-slate-600"><CalendarDays size={13} className="mt-1 shrink-0"/><span className="min-w-0">{multi?tr("各區展期不同，查看詳情","各区展期不同，查看详情","Dates vary by venue · see details"):multiSession?programmeScheduleLabel(event.programmeSessionCount??0,locale):dates}</span></p>
    <p className="flex items-center gap-1 text-xs leading-5 text-slate-600"><MapPin size={13} className="shrink-0"/><span className="min-w-0 break-words">{multi?multiDistrictLabel(districts,locale):event.district}</span></p>
    {multi&&<p data-programme-districts className="mt-1 break-words text-xs leading-5 text-slate-600">{districts.join(" · ")}</p>}
    {event.ageRange&&!/待定|\bTBC\b/i.test(event.ageRange)&&<p className="mt-1 text-xs leading-5 text-slate-600">{tr("年齡","年龄","Age")}：{event.ageRange}</p>}
    <div className="mt-auto pt-3"><p className={"line-clamp-2 break-words text-sm font-extrabold "+(event.priceType==="free"?"text-emerald-700":"text-slate-900")}>{event.price||(event.priceType==="free"?tr("免費","免费","Free"):tr("收費詳情見官網","收费详情见官网","See official pricing"))}</p></div>
   </div>
  </Link>
 </article></PublicCoverGate>
}
export default function DiscoveryHome({events,top,middle,locale}:{events:Event[];top:PublicPromotionBanner[];middle:PublicPromotionBanner[];locale:AppLocale}){
 const tr=(tc:string,sc:string,en:string)=>uiText(locale,tc,sc,en);
 const dateParts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const part=(type:string)=>dateParts.find(p=>p.type===type)?.value||"";
 const today=part("year")+"-"+part("month")+"-"+part("day");
 const christmasSeason=part("month")==="12";
 const eligibleRows=events.filter(e=>usableCover(e)&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&(e.endDate||e.date)>=today);
 const grouped=groupProgrammeCards(eligibleRows,eligibleRows,e=>e.programmeKey);
 const eligible=grouped.map(({event,sessions})=>({...event,programmeDistricts:[...new Set(sessions.map(s=>s.district))],programmeSessionCount:sessions.length}));
 const byId=new Map(grouped.flatMap(({sessions},i)=>sessions.map(s=>[s.id,eligible[i]] as const)));
 const approved=(banners:PublicPromotionBanner[])=>banners.filter(b=>!b.isPaid&&b.sponsorName==="HK Family Fun").flatMap(b=>{const id=/^\/events\/([0-9a-f-]{36})$/i.exec(b.targetUrl)?.[1];const e=id?byId.get(id):undefined;return e?[e]:[]});
 const seasonal=christmasSeason?SEASONAL.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]):[];
 // A repeated programme or shared cover should not dominate the landing page.
 // This is presentation-only; all eligible records remain discoverable in search.
 const displayedIds=new Set<string>();
 const displayedProgrammes=new Set<string>();
 const chooseDistinct=(items:Event[],limit:number)=>{
  const selected:Event[]=[];
  for(const e of items){
   const key=e.programmeKey||e.id;
   if(displayedIds.has(e.id)||displayedProgrammes.has(key))continue;
   displayedIds.add(e.id);displayedProgrammes.add(key);selected.push(e);
   if(selected.length===limit)break;
  }
  return selected;
 };
 const curated=chooseDistinct([...approved(top),...seasonal,...eligible.filter(e=>e.featured),...eligible],5);
 const lead=curated[0];
 const heroEvents=curated.slice(0,3);
 const mid=chooseDistinct([...approved(middle),...seasonal,...eligible.filter(e=>e.featured),...eligible],2);
 const latest=chooseDistinct([...eligible].sort((a,b)=>(b.updatedAt||b.date).localeCompare(a.updatedAt||a.date)),8);
 const links=[
 {href:"/today",label:tr("今日","今日","Today"),icon:Clock3,tone:"bg-amber-50 text-amber-700"},
 {href:"/events?date=weekend",label:tr("週末","周末","Weekend"),icon:CalendarDays,tone:"bg-violet-50 text-[var(--hkff-primary)]"},
 {href:"/events?price=free",label:tr("免費","免费","Free"),icon:Gift,tone:"bg-emerald-50 text-emerald-700"},
 {href:"/events?category=workshop",label:tr("工作坊","工作坊","Workshops"),icon:Palette,tone:"bg-rose-50 text-rose-700"},
 {href:"/calendar",label:tr("活動日曆","活动日历","Calendar"),icon:CalendarDays,tone:"bg-indigo-50 text-indigo-700"},
 {href:"/events/map",label:tr("地點探索","地点探索","Explore map"),icon:MapPin,tone:"bg-sky-50 text-sky-700"},
 {href:"/events?indoor=true",label:tr("室內活動","室内活动","Indoor"),icon:Trees,tone:"bg-lime-50 text-lime-800"},
 {href:"/events?sen=true",label:tr("SEN 友善","SEN 友善","SEN friendly"),icon:Heart,tone:"bg-pink-50 text-pink-700"}
 ];
 return <main data-discovery-home className="w-full min-w-0 bg-[#faf9fc] text-slate-950">
  <section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-4 pt-6 sm:px-6 sm:pt-9 lg:px-8">
   <p className="flex items-center gap-1 text-xs font-semibold text-[var(--hkff-primary)]"><MapPin size={14}/>{tr("香港 · 親子好去處","香港 · 亲子好去处","Hong Kong · Family outings")}</p>
   <h1 className="mt-2 text-[30px] font-extrabold leading-tight tracking-tight sm:text-5xl">{tr("今日同小朋友去邊度？","今天和孩子去哪里？","Find your next family adventure")}</h1>
   <p className="mt-1.5 text-sm leading-6 text-slate-600">{tr("由免費好去處到週末工作坊，按興趣、日期及地區探索香港親子活動。","从免费好去处到周末工作坊，按兴趣、日期及地区探索香港亲子活动。","Find free outings, weekend workshops and family events by interest, date and district.")}</p>
   <form action="/events" method="get" className="mt-5 flex min-w-0 items-center gap-2 rounded-2xl border border-violet-200 bg-white p-2 shadow-md focus-within:border-violet-600">
    <Search className="ml-2 shrink-0 text-slate-500" size={20}/>
    <input name="q" aria-label={tr("搜尋活動","搜索活动","Search events")} placeholder={tr("搜尋活動、地點或興趣","搜索活动、地点或兴趣","Search events, places or interests")} className="min-w-0 flex-1 bg-transparent px-1 text-base outline-none"/>
    <button type="submit" className="min-h-11 shrink-0 rounded-lg bg-[var(--hkff-primary)] px-4 text-sm font-bold text-white sm:px-8">{tr("搜尋","搜索","Search")}</button>
   </form>

  </section>
  {!eligible.length&&<section role="status" className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-5 sm:px-6 lg:px-8"><p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">{tr("暫未有符合首頁展示條件的活動，請查看活動搜尋頁。","暂未有符合首页展示条件的活动，请查看活动搜索页。","No events currently meet homepage display criteria. Please check the event search page.")}</p></section>}
  {lead&&<section data-editorial-placement="home_top" aria-label={tr("編輯推介 · 非付費廣告","编辑推荐 · 非付费广告","Editorial pick · not a paid ad")} className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-5 sm:px-6 lg:px-8">
   <DiscoveryHeroCarousel label={tr("精選推廣，可左右捲動","精选推广，可左右滚动","Featured promotions, scroll horizontally")} previous={tr("上一張","上一张","Previous promotion")} next={tr("下一張","下一张","Next promotion")} slideLabel={tr("推介","推荐","Promotion")}>
   {heroEvents.map((lead,index)=><div key={lead.id} data-programme-card={lead.programmeKey} className="w-[92%] min-w-0 shrink-0 snap-start sm:w-full"><PublicCoverGate src={lead.image} locale={locale}><Link href={"/events/"+lead.id} className="group relative grid min-w-0 overflow-hidden rounded-[var(--hkff-hero-radius)] bg-[var(--hkff-deep)] text-white shadow-sm sm:grid-cols-[1.4fr_1fr]">
    <div className="relative aspect-[16/9] overflow-hidden sm:aspect-auto sm:min-h-[300px] lg:min-h-[350px]"><ResilientEventImage src={lead.image} alt={lead.title} loading={index===0?"eager":"lazy"} fetchPriority={index===0?"high":"auto"} className="h-full w-full object-cover"/></div>
    <div className="flex min-w-0 flex-col justify-center p-5 sm:p-8 lg:p-10">
     <p className="text-xs font-bold text-amber-200">{seasonal.some(e=>e.id===lead.id)?tr("聖誕親子推介","圣诞亲子推荐","Christmas spotlight"):tr("本週編輯推介","本周编辑推荐","Editor's pick")} · {tr("非付費廣告","非付费广告","Not a paid ad")}</p>
     <h2 className="mt-2 text-xl font-extrabold leading-snug sm:text-3xl lg:text-4xl">{lead.title}</h2>
     <p className="mt-3 line-clamp-2 text-sm leading-6 text-white/90">{lead.shortDescription}</p>
     {(lead.programmeSessionCount??0)>1&&<p className="mt-2 text-sm text-white/90">{(lead.programmeDistricts?.length??0)>1?`${multiDistrictLabel(lead.programmeDistricts??[],locale)} · ${lead.programmeDistricts?.join(" · ")}`:programmeScheduleLabel(lead.programmeSessionCount??0,locale)}</p>}
     <span className="mt-4 inline-flex min-h-11 self-start items-center gap-2 rounded-full bg-white px-5 py-2 text-sm font-bold text-violet-950">{tr("查看詳情","查看详情","View event")}<ArrowUpRight size={16}/></span>
    </div>
   </Link></PublicCoverGate></div>)}
   </DiscoveryHeroCarousel>
  </section>}
  <section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-7 sm:px-6 lg:px-8">
   <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
    <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">{tr("按興趣探索","按兴趣探索","Explore by interest")}</h2>
    {christmasSeason&&<Link href={"/events?q="+encodeURIComponent(tr("聖誕","圣诞","Christmas"))} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-rose-50 px-4 text-sm font-bold text-rose-800">{tr("聖誕專區","圣诞专区","Christmas")}<ChevronRight size={16}/></Link>}
   </div>
   <nav aria-label={tr("快速探索","快速探索","Quick discovery")} className="grid grid-cols-4 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-8">
    {links.map(({href,label,icon:Icon,tone})=><Link key={href} href={href} className="flex min-h-[82px] min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border border-slate-100 bg-white px-1 py-2 text-center text-[11px] font-bold text-slate-700 transition hover:border-violet-200 hover:shadow-sm sm:text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"><span className={"grid h-11 w-11 place-items-center rounded-xl sm:h-14 sm:w-14 "+tone}><Icon size={23}/></span><span>{label}</span></Link>)}
   </nav>
  </section>
  {curated.length>heroEvents.length&&<section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-6 sm:px-6 lg:px-8">
    <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold">{tr("精選活動","精选活动","Handpicked events")}</h2><Link href="/events" className="flex shrink-0 items-center gap-1 text-sm font-bold text-[var(--hkff-primary)]">{tr("查看全部","查看全部","View all")}<ChevronRight size={16}/></Link></div>
    <div className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2">
    {curated.slice(heroEvents.length).map(e=><div key={e.id} className="w-[76%] min-w-0 max-w-[290px] shrink-0 snap-start sm:w-auto sm:max-w-none"><HomeCard event={e} locale={locale}/></div>)}
    </div>
  </section>}
  {mid.length>0&&<section data-editorial-placement="home_middle" className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-6 sm:px-6 lg:px-8"><p className="mb-3 flex gap-2 text-sm font-semibold text-[var(--hkff-primary)]"><Sparkles size={18}/>{tr("編輯推介・非付費廣告","编辑推荐・非付费广告","Editorial picks · not paid ads")}</p><div className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2">{mid.map(e=><HomeCard key={e.id} event={e} locale={locale}/>)}</div></section>}
  {latest.length>0&&<section className="mx-auto max-w-[var(--hkff-content-width)] border-t border-slate-100 px-4 py-6 sm:px-6 lg:px-8"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold">{tr("探索更多活動","探索更多活动","Explore more events")}</h2><Link href="/events" className="flex shrink-0 items-center text-sm font-bold text-[var(--hkff-primary)]">{tr("查看全部","查看全部","View all")}<ChevronRight size={16}/></Link></div><div className="grid min-w-0 grid-cols-1 gap-3 min-[375px]:grid-cols-2 lg:grid-cols-4">{latest.map(e=><HomeCard key={e.id} event={e} locale={locale}/>)}</div></section>}
  <section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-8 sm:px-6 lg:px-8"><Link href="/events" className="block rounded-xl border border-violet-200 py-3 text-center text-sm font-bold text-[var(--hkff-primary)]">{tr("搜尋所有已公開活動","搜索所有已公开活动","Browse all published events")}</Link><p className="mt-3 text-center text-xs leading-5 text-slate-500">{tr("活動安排以主辦方最新公布為準。","活动安排以主办方最新公布为准。","Check the organizer for current arrangements.")}</p></section>
 </main>;
}
