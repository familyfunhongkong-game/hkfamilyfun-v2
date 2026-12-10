import Link from "next/link";
import { CalendarDays, MapPin, ArrowUpRight } from "lucide-react";
import type { Event } from "@/lib/types";
import { uiText, type AppLocale } from "@/lib/i18n/config";
import type { PublicPromotionBanner } from "@/lib/content/public";
import ResilientEventImage from "@/components/resilient-event-image";
import PublicCoverGate from "@/components/events/PublicCoverGate";
import { isCoverCandidate } from "@/lib/events/cover-gate";

const seasonalIds = [
  "540b9ed3-427a-42e7-8153-5e44cd63f7f7",
  "697e3aba-a507-4c2a-bd8f-5d7dd8feba41",
  "e6a7ad2a-0920-4048-bc42-397749ff8956",
  "ef678194-4882-419f-be81-bd1ffee5d438",
];
function hasCover(event: Event) {
  return isCoverCandidate(event.image);
}
export default function PublicEditorialPromotion({events,banners,locale,placement}:{
  events:Event[]; banners:PublicPromotionBanner[]; locale:AppLocale;
  placement:"home_top"|"home_middle";
}) {
  const tr=(tc:string,sc:string,en:string)=>uiText(locale,tc,sc,en);
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const eligible=events.filter(e=>hasCover(e)&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&(e.endDate||e.date)>=today);
  const byId=new Map(eligible.map(e=>[e.id,e]));
  // Only active, unpaid house placements pointing at an already visible event.
  // Use the event's verified title and cover, never unreviewed advertiser copy.
  const approved=banners.filter(b=>!b.isPaid&&b.sponsorName==="HK Family Fun").flatMap(b=>{
    const id=/^\/events\/([0-9a-f-]{36})$/i.exec(b.targetUrl)?.[1];
    const event=id?byId.get(id):undefined;
    return event?[event]:[];
  });
  const seasonal=today.slice(5,7)==="12"?seasonalIds.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]):[];
  const covers=new Set<string>();
  const chosen=[...new Map([...approved,...seasonal,...eligible.filter(e=>e.featured),...eligible].map(e=>[e.id,e])).values()].filter(e=>{const cover=String(e.image||"").trim();if(covers.has(cover))return false;covers.add(cover);return true;});
  const picks=placement==="home_top"?chosen.slice(0,3):approved.length?[...new Map(approved.map(e=>[e.id,e])).values()].slice(0,2):chosen.slice(3,5);
  if(!picks.length)return null;
  return <section data-editorial-placement={placement} className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8" aria-label={tr("首頁推廣位置","首页推广位置","Homepage promotion placement")}>
    <div className="overflow-hidden rounded-[1.75rem] border border-emerald-900/15 bg-emerald-950 p-4 text-white shadow-sm sm:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold tracking-wide text-emerald-200">{tr("HK Family Fun 編輯推介 · 非付費廣告","HK Family Fun 编辑推介 · 非付费广告","HK Family Fun editorial picks · not paid advertising")}</p>
        <h2 className="mt-1 text-xl font-black sm:text-3xl">{placement==="home_top"&&seasonal.length?tr("聖誕親子好去處","圣诞亲子好去处","Christmas family outings"):tr("親子活動精選","亲子活动精选","Family event picks")}</h2></div>
        <Link href="/events" className="rounded-full border border-white/40 px-4 py-2 text-xs font-bold hover:bg-white/10">{tr("查看全部活動","查看全部活动","Explore all events")}</Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {picks.map((e,i)=><PublicCoverGate key={e.id} src={e.image} locale={locale}><Link href={`/events/${e.id}`} className="group min-w-0 overflow-hidden rounded-2xl bg-white text-slate-900 shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <div className="relative aspect-[16/9] overflow-hidden bg-slate-100"><ResilientEventImage src={e.image} alt={e.title} className="h-full w-full object-cover" loading={i===0?"eager":"lazy"}/></div>
          <div className="p-4"><h3 className="line-clamp-2 text-base font-black">{e.title}</h3><p className="mt-2 flex items-center gap-1 text-xs text-slate-600"><CalendarDays size={13}/>{e.date}{e.endDate&&e.endDate!==e.date?" – "+e.endDate:""}</p><p className="mt-1 flex items-center gap-1 text-xs text-slate-600"><MapPin size={13}/>{e.venue||e.district}</p><p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600">{e.shortDescription}</p><span className="mt-3 inline-flex items-center gap-1 text-xs font-black text-emerald-800 group-hover:underline">{tr("活動詳情","活动详情","Event details")}<ArrowUpRight size={13}/></span></div>
        </Link></PublicCoverGate>)}
      </div>
      <p className="mt-3 text-xs leading-5 text-white/75">{tr("活動安排以主辦方最新公布為準；推介不代表實時人氣排名。","活动安排以主办方最新公布为准；推荐不代表实时人气排名。","Check the organizer for current arrangements. Editorial picks are not a live popularity ranking.")}</p>
    </div>
  </section>;
}
