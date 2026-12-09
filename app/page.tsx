import type { Metadata } from "next";
import {publicFirstRelease} from "@/lib/public-first-release";
import Link from "next/link";
import type { Event } from "@/lib/types";
import { getPublishedEvents } from "@/lib/supabase/events";
import { getServerLocale } from "@/lib/i18n/server";
import { getPublicMessages } from "@/lib/i18n/public-messages";
import PromotionSlot from "@/components/promotion-slot";
import PublicEditorialPromotion from "@/components/home/PublicEditorialPromotion";
import DiscoveryHome from "@/components/home/DiscoveryHome";
import PublicEventCard from "@/components/events/PublicEventCard";
import { DISCOVERY_GROUPS, discoveryGroup, discoveryGroupLabel } from "@/lib/events/display-normalization";
import {
  getActivePromotionBanners,
  type PublicPromotionBanner,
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

  const latestSorted = [...events].sort((a,b)=>eventTimestamp(b)-eventTimestamp(a));
  const groupOf = (e: Event) => e.discoveryGroup ?? discoveryGroup(e.category,e.title);
  // Only suppress repeated artwork in homepage discovery. The complete search catalogue
  // remains available, including separate verified sessions of the same programme.
  const usedIds = new Set<string>();
  const usedImages = new Set<string>();
  function takeDiverse(items: Event[], limit: number) {
    const result: Event[]=[];
    for (const event of items) {
      if (result.length>=limit) break;
      if (!event.image || usedIds.has(event.id) || usedImages.has(event.image)) continue;
      result.push(event); usedIds.add(event.id); usedImages.add(event.image);
    }
    return result;
  }
  const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const upcoming = [...events].sort((a,b)=> (a.date<today?today:a.date).localeCompare(b.date<today?today:b.date) || eventTimestamp(b)-eventTimestamp(a));
  const groupPools = DISCOVERY_GROUPS.map(group=>({ ...group, events:upcoming.filter(e=>groupOf(e)===group.id) })).filter(group=>group.events.length);
  const featuredEvents = takeDiverse([...upcoming.filter(e=>e.featured),...groupPools.flatMap(g=>g.events.slice(0,1))],4);
  const sections = groupPools.map(group=>({...group, cards:takeDiverse(group.events,4)}));
  const latestUpdated = takeDiverse(latestSorted,4);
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
    { label: p.freeEvents, href: "/events?price=free", icon: "🎁" },
    { label: p.mallEvents, href: "/events?category=mall", icon: "🏬" },
    { label: p.workshops, href: "/events?category=workshop", icon: "🎨" },
    { label: p.senFriendly, href: "/events?sen=true", icon: "💛" },
    { label: p.indoorEvents, href: "/events?indoor=true", icon: "🏠" },
    { label: p.weekend, href: "/events?date=weekend", icon: "🌈" },
  ];

  const fallbackBanner: PublicPromotionBanner =
    locale === "en"
      ? {
          id: "home-house-fallback",
          placement: "home_top",
          headline: "Put your family event in front of Hong Kong parents",
          subheadline:
            "Merchant event submission, featured placement and campaign promotion are managed from one place.",
          imageUrl: "",
          mobileImageUrl: "",
          targetUrl: "/merchant-join",
          ctaLabel: "Merchant sign-up",
          badgeText: "HK Family Fun",
          sponsorName: "HK Family Fun",
          isPaid: false,
        }
      : locale === "zh-Hans"
        ? {
            id: "home-house-fallback",
            placement: "home_top",
            headline: "让更多香港家长看到你的亲子活动",
            subheadline: "商户投稿、精选曝光及推广活动都可以由 HK Family Fun 统一管理。",
            imageUrl: "",
            mobileImageUrl: "",
            targetUrl: "/merchant-join",
            ctaLabel: "商户免费登记",
            badgeText: "HK Family Fun",
            sponsorName: "HK Family Fun",
            isPaid: false,
          }
        : {
            id: "home-house-fallback",
            placement: "home_top",
            headline: "讓更多香港家長看到你的親子活動",
            subheadline: "商戶投稿、精選曝光及推廣活動都可以由 HK Family Fun 統一管理。",
            imageUrl: "",
            mobileImageUrl: "",
            targetUrl: "/merchant-join",
            ctaLabel: "商戶免費登記",
            badgeText: "HK Family Fun",
            sponsorName: "HK Family Fun",
            isPaid: false,
          };

  const topBanners = homeTopBanners.length
    ? homeTopBanners
    : [fallbackBanner];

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
    <main className="min-h-screen bg-slate-50 text-slate-950">
      {/* Highest-priority homepage inventory: Admin-managed horizontal ad banner. */}
      {!publicFirstRelease && <div className="border-b border-slate-100 bg-white">
        <PromotionSlot banners={topBanners} variant="horizontal" />
      </div>}
      {publicFirstRelease && <div className="border-b bg-purple-50 px-4 py-3 text-center text-sm font-semibold text-purple-900">{locale==="en"?"Event discovery is open. More features will follow after testing.":locale==="zh-Hans"?"活动查询现已开放，其他功能将在验收后推出。":"活動查詢現已開放，其他功能將於驗收後推出。"}</div>}

      {publicFirstRelease && <PublicEditorialPromotion events={events} banners={homeTopBanners} locale={locale} placement="home_top" />}
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{locale==="en"?"Find your next family adventure":locale==="zh-Hans"?"发现香港亲子好去处":"發掘香港親子好去處"}</h1>
        <form action="/events" method="get" className="mt-4 flex gap-2 rounded-2xl border border-slate-200 bg-white p-2">
          <input name="q" aria-label={locale==="en"?"Search events":"搜尋活動"} placeholder={locale==="en"?"Search events, places or interests":locale==="zh-Hans"?"搜索活动、地点或兴趣":"搜尋活動、地點或興趣"} className="min-w-0 flex-1 rounded-xl px-3 text-sm outline-none"/>
          <button type="submit" className="rounded-xl bg-[var(--hkff-primary)] px-5 py-3 text-sm font-bold text-white">{locale==="en"?"Search":locale==="zh-Hans"?"搜索":"搜尋"}</button>
        </form>
        <nav aria-label={locale==="en"?"Quick filters":"快速篩選"} className="mt-4 flex flex-wrap gap-2">
          {quickActions.map(item=><Link key={item.href} href={item.href} className="rounded-full border bg-white px-4 py-2 text-sm font-bold text-slate-800">{item.title}</Link>)}
          {categories.filter(item=>!item.href.includes("category=")).map(item=><Link key={item.href} href={item.href} className="rounded-full border bg-white px-4 py-2 text-sm font-bold text-slate-800">{item.label}</Link>)}
        </nav>
        <nav aria-label={locale==="en"?"Activity categories":"活動分類"} className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {groupPools.map(group=><Link key={group.id} href={"/events?category=group%3A"+group.id} className="rounded-xl border border-violet-100 bg-white p-3 text-sm font-bold text-slate-800 hover:border-violet-400 hover:text-violet-800"><span className="block">{discoveryGroupLabel(group.id,locale)}</span><span className="mt-1 block text-xs font-medium text-slate-500">{group.events.length} {locale==="en"?"events":locale==="zh-Hans"?"项活动":"項活動"}</span></Link>)}
        </nav>
      </section>
      {featuredEvents.length>0&&<section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-black sm:text-2xl">{labels.featuredTitle}</h2><Link href="/events" className="text-sm font-bold text-violet-700">{p.viewAll}</Link></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{featuredEvents.map(event=><PublicEventCard key={event.id} event={event} locale={locale} discovery/>)}</div>
      </section>}
      {sections.filter(group=>group.cards.length).map(group=><section key={group.id} className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-black sm:text-2xl">{discoveryGroupLabel(group.id,locale)}</h2><Link href={"/events?category=group%3A"+group.id} className="shrink-0 text-sm font-bold text-violet-700">{p.viewAll} ({group.events.length})</Link></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{group.cards.map(event=><PublicEventCard key={event.id} event={event} locale={locale} discovery/>)}</div>
      </section>)}
      {latestUpdated.length>0&&<section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8"><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-black">{labels.latestTitle}</h2><Link href="/events" className="text-sm font-bold text-violet-700">{p.viewAll}</Link></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{latestUpdated.map(event=><PublicEventCard key={event.id} event={event} locale={locale} discovery/>)}</div></section>}

      {!publicFirstRelease && <PromotionSlot banners={homeMiddleBanners} />}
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

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-black text-purple-700">{p.quickExplore}</p>
            <h2 className="mt-2 text-2xl font-black text-slate-950">
              {p.exploreTitle}
            </h2>
          </div>

          <Link
            href="/events"
            className="rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700"
          >
            {p.viewAll}
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {categories.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-3xl border border-slate-200 bg-white p-5 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-purple-200 hover:shadow-md"
            >
              <div className="text-3xl">{item.icon}</div>
              <p className="mt-3 text-sm font-black text-slate-900">
                {item.label}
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
