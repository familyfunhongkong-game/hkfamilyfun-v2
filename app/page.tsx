import type { Metadata } from "next";
import {publicFirstRelease} from "@/lib/public-first-release";
import Link from "next/link";
import { Search, MapPin, CalendarDays, Clock3, Gift, Palette, Trees, Heart, Building2 } from "lucide-react";
import { uiText } from "@/lib/i18n/config";
import type { Event } from "@/lib/types";
import { getPublishedEvents } from "@/lib/supabase/events";
import { getServerLocale } from "@/lib/i18n/server";
import { getPublicMessages } from "@/lib/i18n/public-messages";
import PromotionSlot from "@/components/promotion-slot";
import PublicEditorialPromotion from "@/components/home/PublicEditorialPromotion";
import DiscoveryHome, {HomeCard} from "@/components/home/DiscoveryHome";
import {groupProgrammeCards} from "@/lib/events/programme-groups";
import PublicEventCard from "@/components/events/PublicEventCard";
import FeaturedEditorialCard from "@/components/events/FeaturedEditorialCard";
import {
  getActivePromotionBanners,
} from "@/lib/content/public";

export const metadata: Metadata = {
  title: "香港親子活動、週末好去處及免費活動",
  description: "香港親子活動一站搜尋：今日活動、週末好去處、免費兒童工作坊、SEN 友善活動，按日期、地區、年齡及收費搵活動。",
  alternates: { canonical: "/" },
};

export const dynamic = "force-dynamic";

function eventTimestamp(event: Event) {
  const value = event.updatedAt || event.publishedAt || event.date;
  const time = new Date(value || 0).getTime();
  return Number.isFinite(time) ? time : 0;
}

export default async function HomePage() {
  const locale = await getServerLocale();
  const p = getPublicMessages(locale);

  const [events, homeTopBanners, homeMiddleBanners] = await Promise.all([
    getPublishedEvents(locale),
    getActivePromotionBanners("home_top", locale, publicFirstRelease ? 12 : 1, publicFirstRelease),
    getActivePromotionBanners("home_middle", locale, publicFirstRelease ? 12 : 2, publicFirstRelease),
  ]);

  if (publicFirstRelease) return <DiscoveryHome events={events} top={homeTopBanners} middle={homeMiddleBanners} locale={locale}/>;

  const groupedEvents=groupProgrammeCards(events,events,e=>e.programmeKey).map(({event,sessions})=>({...event,programmeDistricts:[...new Set(sessions.map(s=>s.district))],programmeSessionCount:sessions.length}));
  const latestSorted = [...groupedEvents].sort(
    (a, b) => eventTimestamp(b) - eventTimestamp(a),
  );

  const featuredEvents = latestSorted
    .filter((event) => event.featured)
    .slice(0, 4);

  const featuredGridClass =
    featuredEvents.length <= 1
      ? "grid max-w-[540px] gap-5"
      : featuredEvents.length === 2
        ? "grid gap-5 md:grid-cols-2"
        : featuredEvents.length === 3
          ? "grid gap-5 md:grid-cols-2 xl:grid-cols-3"
          : "grid gap-5 md:grid-cols-2 xl:grid-cols-3";

  const featuredIds = new Set(featuredEvents.map((event) => event.id));
  const latestUpdated = latestSorted
    .filter((event) => !featuredIds.has(event.id))
    .slice(0, 12);

  const quickActions = [
    {
      title: p.quickTodayTitle,
      subtitle: p.quickTodaySubtitle,
      href: "/today",
      tone: "bg-pink-50 border-pink-100 text-pink-700",
      icon: "⏰",
    },
    {
      title: p.quickCalendarTitle,
      subtitle: p.quickCalendarSubtitle,
      href: "/calendar",
      tone: "bg-blue-50 border-blue-100 text-blue-700",
      icon: "🗓️",
    },
    {
      title: p.quickMapTitle,
      subtitle: p.quickMapSubtitle,
      href: "/events/map",
      tone: "bg-teal-50 border-teal-100 text-teal-700",
      icon: "📍",
    },
  ];

  const categories = [
    { label: uiText(locale,"今日","今日","Today"), href:"/today", icon:Clock3, tone:"bg-amber-50 text-amber-700" },
    { label: p.weekend, href:"/events?date=weekend", icon:CalendarDays, tone:"bg-violet-50 text-violet-700" },
    { label: p.freeEvents, href:"/events?price=free", icon:Gift, tone:"bg-emerald-50 text-emerald-700" },
    { label: p.workshops, href:"/events?category=workshop", icon:Palette, tone:"bg-rose-50 text-rose-700" },
    { label: uiText(locale,"活動日曆","活动日历","Calendar"), href:"/calendar", icon:CalendarDays, tone:"bg-indigo-50 text-indigo-700" },
    { label: uiText(locale,"地點探索","地点探索","Explore map"), href:"/events/map", icon:MapPin, tone:"bg-sky-50 text-sky-700" },
    { label: p.indoorEvents, href:"/events?indoor=true", icon:Trees, tone:"bg-lime-50 text-lime-800" },
    { label: p.senFriendly, href:"/events?sen=true", icon:Heart, tone:"bg-pink-50 text-pink-700" },
    { label: p.mallEvents, href:"/events?category=mall", icon:Building2, tone:"bg-orange-50 text-orange-800" },
  ];

  // Keep active Admin-managed inventory separate from editorial fallback.
  const topBanners = homeTopBanners;

  const labels =
    locale === "en"
      ? {
          featuredKicker: "HK Family Fun Picks",
          featuredTitle: "Featured family events",
          featuredEmpty: "More featured events are coming soon.",
          latestKicker: "Freshly updated",
          latestTitle: "Latest event updates",
          latestDesc:
            "Recently updated published events are shown first, so families can spot new information quickly.",
          latestEmpty: "No additional published events are available yet.",
        }
      : locale === "zh-Hans"
        ? {
            featuredKicker: "HK Family Fun 精选",
            featuredTitle: "精选推介活动",
            featuredEmpty: "更多精选亲子活动即将推出。",
            latestKicker: "最新更新",
            latestTitle: "最新活动",
            latestDesc: "按最近更新时间由新至旧排列，方便最快看到新活动及资料更新。",
            latestEmpty: "暂时没有其他已发布活动。",
          }
        : {
            featuredKicker: "HK Family Fun 精選",
            featuredTitle: "精選推介活動",
            featuredEmpty: "更多精選親子活動即將推出。",
            latestKicker: "最新更新",
            latestTitle: "最新活動",
            latestDesc: "按最近更新時間由新至舊排列，方便最快看到新活動及資料更新。",
            latestEmpty: "暫時沒有其他已發布活動。",
          };

  return (
    <main data-commercial-discovery className="min-h-screen bg-[#faf9fc] text-slate-950">
      <section className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-4 pt-6 sm:px-6 sm:pt-9 lg:px-8">
        <p className="flex items-center gap-1 text-xs font-semibold text-[var(--hkff-primary)]"><MapPin size={14}/>{uiText(locale,"香港 · 親子好去處","香港 · 亲子好去处","Hong Kong · Family outings")}</p>
        <h1 className="mt-2 text-[30px] font-extrabold leading-tight tracking-tight sm:text-5xl">{uiText(locale,"今日同小朋友去邊度？","今天和孩子去哪里？","Find your next family adventure")}</h1>
        <p className="mt-1.5 text-sm leading-6 text-slate-600">{uiText(locale,"由免費好去處到週末工作坊，按興趣、日期及地區探索香港親子活動。","从免费好去处到周末工作坊，按兴趣、日期及地区探索香港亲子活动。","Find free outings, weekend workshops and family events by interest, date and district.")}</p>
        <form action="/events" method="get" className="mt-5 flex min-w-0 items-center gap-2 rounded-2xl border border-violet-200 bg-white p-2 shadow-md focus-within:border-violet-600">
          <Search className="ml-2 shrink-0 text-slate-500" size={20}/>
          <input name="q" aria-label={uiText(locale,"搜尋活動","搜索活动","Search events")} placeholder={uiText(locale,"搜尋活動、地點或興趣","搜索活动、地点或兴趣","Search events, places or interests")} className="min-w-0 flex-1 bg-transparent px-1 text-base outline-none"/>
          <button type="submit" className="min-h-11 shrink-0 rounded-lg bg-[var(--hkff-primary)] px-4 text-sm font-bold text-white sm:px-8">{uiText(locale,"搜尋","搜索","Search")}</button>
        </form>
      </section>
      {/* Preserve approved live advertising and tracking. Empty inventory promotes real events, not a merchant sales pitch. */}
      {topBanners.length>0
        ? <div data-commercial-placement="home_top"><PromotionSlot banners={topBanners} variant="horizontal" locale={locale} /></div>
        : <PublicEditorialPromotion events={events} banners={[]} locale={locale} placement="home_top" />}
      <nav aria-label={uiText(locale,"快速探索","快速探索","Quick discovery")} className="mx-auto grid max-w-[var(--hkff-content-width)] grid-cols-3 gap-2 px-4 pb-4 sm:grid-cols-5 sm:px-6 lg:grid-cols-9 lg:px-8">
        {categories.map(({href,label,icon:Icon,tone})=><Link key={href} href={href} className="flex min-h-[82px] min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border border-slate-100 bg-white px-1 py-2 text-center text-xs font-bold text-slate-700 transition hover:border-violet-200 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 sm:text-sm"><span aria-hidden="true" className={"grid h-11 w-11 place-items-center rounded-xl "+tone}><Icon size={23}/></span>{label}</Link>)}
      </nav>
      {(featuredEvents.length > 0 || !publicFirstRelease) && <section className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-black text-purple-700">
              {labels.featuredKicker}
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
              {labels.featuredTitle}
            </h2>
          </div>

          <Link
            href="/events"
            className="rounded-full border border-purple-200 bg-white px-5 py-3 text-sm font-black text-purple-700 hover:bg-purple-50"
          >
            {p.viewAll}
          </Link>
        </div>

        {featuredEvents.length ? (
          <div className={featuredGridClass}>
            {featuredEvents.map((event) => (
              (event.programmeSessionCount??0)>1?<HomeCard key={event.id} event={event} locale={locale}/>:<FeaturedEditorialCard key={event.id} event={event} locale={locale} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-semibold text-slate-500">
            {labels.featuredEmpty}
          </div>
        )}
      </section>}

      <section className="border-y border-slate-100 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-black text-emerald-700">
                {labels.latestKicker}
              </p>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
                {labels.latestTitle}
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                {labels.latestDesc}
              </p>
            </div>

            <Link
              href="/events"
              className="rounded-full bg-slate-950 px-5 py-3 text-sm font-black text-white hover:bg-slate-800"
            >
              {p.viewAll}
            </Link>
          </div>

          {latestUpdated.length ? (
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {latestUpdated.map((event) => (
                (event.programmeSessionCount??0)>1?<HomeCard key={event.id} event={event} locale={locale}/>:<PublicEventCard key={event.id} event={event} locale={locale} />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm font-semibold text-slate-500">
              {labels.latestEmpty}
            </div>
          )}
        </div>
      </section>

      {!publicFirstRelease && <PromotionSlot banners={homeMiddleBanners} locale={locale} />}
      {publicFirstRelease && <PublicEditorialPromotion events={events} banners={homeMiddleBanners} locale={locale} placement="home_middle" />}

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-3 sm:grid-cols-3">
          {quickActions.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className={`rounded-3xl border p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${item.tone}`}
            >
              <div className="text-2xl">{item.icon}</div>
              <h2 className="mt-2 text-base font-black text-slate-950">
                {item.title}
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                {item.subtitle}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[2rem] border border-teal-100 bg-white p-6 shadow-sm">
            <p className="text-sm font-black text-teal-700">{p.locationExplore}</p>
            <h2 className="mt-2 text-2xl font-black text-slate-950">
              {p.locationTitle}
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              {p.locationDesc}
            </p>
            <Link
              href="/events/map"
              className="mt-5 inline-flex rounded-full bg-teal-600 px-5 py-3 text-sm font-black text-white"
            >
              {p.openLocationExplore}
            </Link>
          </div>

          {!publicFirstRelease && <div className="rounded-[2rem] border border-purple-100 bg-slate-950 p-6 text-white shadow-sm">
            <p className="text-sm font-black text-purple-200">
              {p.merchantPortalKicker}
            </p>
            <h2 className="mt-2 text-2xl font-black">{p.merchantPortalTitle}</h2>
            <p className="mt-3 text-sm leading-7 text-white/75">
              {p.merchantPortalDesc}
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                ["1", p.merchantStepDraft],
                ["2", p.merchantStepSubmit],
                ["3", p.merchantStepPublish],
              ].map(([step, label]) => (
                <div
                  key={step}
                  className="rounded-2xl bg-white/10 px-4 py-4 text-center"
                >
                  <p className="text-xl font-black">{step}</p>
                  <p className="mt-1 text-xs font-bold text-white/80">{label}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/merchant/account?mode=register"
                className="rounded-full bg-white px-5 py-3 text-sm font-black text-purple-700"
              >
                {p.merchantRegisterFree}
              </Link>
              <Link
                href="/merchant/account?mode=login"
                className="rounded-full border border-white/30 px-5 py-3 text-sm font-black text-white"
              >
                {p.merchantLogin}
              </Link>
            </div>
          </div>}
        </div>
      </section>
    </main>
  );
}
