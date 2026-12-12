import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import LanguageSwitcher from "@/components/language-switcher";
import MobileBottomNav from "@/components/mobile-bottom-nav";
import SiteAnalyticsTracker from "@/components/site-analytics-tracker";
import CookiePreferences, { CookieSettingsButton } from "@/components/cookie-preferences";
import MemberSessionSync from "@/components/auth/member-session-sync";
import { getMessages } from "@/lib/i18n/messages";
import { getServerLocale } from "@/lib/i18n/server";
import { localeHtmlLang } from "@/lib/i18n/config";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host")?.toLowerCase() || "";
  const isCanonicalHost =
    host === "hkfamilyfun.com" || host === "www.hkfamilyfun.com";

  // Maintenance pages must not be indexed even on the canonical host.
  const shouldIndex = isCanonicalHost && process.env.MAINTENANCE_MODE !== "true";

  return {
    metadataBase: new URL("https://www.hkfamilyfun.com"),
    title: {
      default: "HK Family Fun｜香港親子活動平台",
      template: "%s｜HK Family Fun",
    },
    description:
      "HK Family Fun 是香港親子活動平台，幫助家長搜尋今日、週末、免費、室內、戶外、SEN 友善及不同地區的親子活動。",
    keywords: [
      "香港親子活動",
      "親子好去處",
      "香港週末活動",
      "免費親子活動",
      "兒童活動",
      "SEN活動",
      "親子工作坊",
      "HK Family Fun",
    ],
    openGraph: {
      type: "website",
      locale: "zh_HK",
      siteName: "HK Family Fun",
      url: isCanonicalHost ? "/" : undefined,
      title: "HK Family Fun｜香港親子活動平台",
      description:
        "按日期、地區、港鐵站、價錢及活動類型搜尋香港親子活動。",
      images: [
        {
          url: "/api/brand/family-fun-logo",
          width: 100,
          height: 100,
          alt: "HK Family Fun",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "HK Family Fun｜香港親子活動平台",
      description:
        "按日期、地區、港鐵站、價錢及活動類型搜尋香港親子活動。",
      images: ["/api/brand/family-fun-logo"],
    },
    robots: {
      index: shouldIndex,
      follow: shouldIndex,
      googleBot: {
        index: shouldIndex,
        follow: shouldIndex,
      },
    },
  };
}

const parentLinks = [
  { href: "/", key: "navHome", icon: "🏠", hoverClass: "hover:bg-blue-50 hover:text-blue-700" },
  { href: "/calendar", key: "navCalendar", icon: "🗓️", hoverClass: "hover:bg-blue-50 hover:text-blue-700" },
  { href: "/today", key: "navToday", icon: "⏰", hoverClass: "hover:bg-pink-50 hover:text-pink-700" },
  { href: "/events", key: "navSearch", icon: "🔎", hoverClass: "hover:bg-purple-50 hover:text-purple-700" },
  { href: "/events/map", key: "navMap", icon: "🗺️", hoverClass: "hover:bg-teal-50 hover:text-teal-700" },
  { href: "/planner", key: "navPlanner", icon: "✨", hoverClass: "hover:bg-violet-50 hover:text-violet-700" },
  { href: "/tips", key: "navTips", icon: "💬", hoverClass: "hover:bg-violet-50 hover:text-violet-700" },
  { href: "/favorites", key: "navFavorites", icon: "💖", hoverClass: "hover:bg-rose-50 hover:text-rose-700" },
] as const;

function SiteHeader({ locale, m }: { locale: Awaited<ReturnType<typeof getServerLocale>>; m: ReturnType<typeof getMessages> }) {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-2 gap-y-2 px-3 py-2 sm:px-6 lg:px-7 lg:py-3">
        <Link href="/" className="flex min-w-0 items-center gap-2 overflow-visible">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-visible sm:h-14 sm:w-14">
            <Image
              src="/api/brand/family-fun-logo"
              alt="HK Family Fun"
              width={56}
              height={56}
              priority
              unoptimized
              sizes="56px"
              className="h-10 w-10 shrink-0 object-contain object-center sm:h-14 sm:w-14"
            />
          </span>
          <span className="hidden min-w-0 sm:block">
            <span className="block whitespace-nowrap text-base font-black leading-tight text-slate-950 sm:text-lg">
              HK Family Fun
            </span>
            <span className="block text-xs text-slate-500">
              {m.platformSubtitle}
            </span>
          </span>
        </Link>

        <nav aria-label={m.parentArea} className="order-last hidden w-full flex-wrap items-center justify-center gap-1 border-t border-slate-100 pt-1 text-sm font-bold text-slate-600 lg:flex">
          {parentLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-2xl px-2.5 py-2 transition ${item.hoverClass}`}
            >
              {m[item.key]}
            </Link>
          ))}
        </nav>

        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <details className="group lg:hidden">
            <summary className="flex min-h-11 min-w-10 cursor-pointer list-none items-center justify-center rounded-xl border border-slate-200 px-2 text-xs font-bold text-slate-700 [&::-webkit-details-marker]:hidden" aria-label={locale === "en" ? "Explore menu" : locale === "zh-Hans" ? "探索菜单" : "探索選單"}>
              {locale === "en" ? "Menu" : locale === "zh-Hans" ? "菜单" : "選單"}
            </summary>
            <nav aria-label={m.parentArea} className="absolute inset-x-3 top-full z-[80] grid grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
              {parentLinks.map((item) => (
                <Link key={item.href} href={item.href} className={`min-w-0 rounded-xl px-3 py-3 text-sm font-bold ${item.hoverClass}`}>
                  {m[item.key]}
                </Link>
              ))}
            </nav>
          </details>
          <Link
            href="/merchant-join"
            className="hidden whitespace-nowrap text-[13px] font-bold text-slate-600 hover:text-purple-700 2xl:inline"
          >
            {m.merchantJoin}
          </Link>

          <Link
            href="/merchant/account?mode=register"
            className="hidden whitespace-nowrap rounded-full bg-purple-700 px-3.5 py-2 text-[13px] font-bold text-white shadow-sm hover:bg-purple-800 md:inline-flex"
          >
            {m.merchantRegister}
          </Link>
          <details className="group relative">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-purple-300 hover:text-purple-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-700 [&::-webkit-details-marker]:hidden">
              {locale === "en" ? "Sign in" : locale === "zh-Hans" ? "登录" : "登入"}
              <span aria-hidden="true" className="text-slate-400">⌄</span>
            </summary>
            <div className="absolute right-0 top-full z-[80] mt-2 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
              <Link href="/login" className="block rounded-xl px-3 py-3 text-sm font-black text-purple-700 hover:bg-purple-50">
                {locale === "en" ? "Parent sign in / free account" : locale === "zh-Hans" ? "家长登录／免费注册" : "家長登入／免費註冊"}
              </Link>
              <Link href="/account" className="block rounded-xl px-3 py-3 text-sm font-semibold text-slate-800 hover:bg-purple-50">
                {locale === "en" ? "My account & preferences" : locale === "zh-Hans" ? "会员中心／偏好" : "會員中心／偏好"}
              </Link>
              <div className="my-1 border-t border-slate-100" />
              <Link href="/merchant/account?mode=login" className="block rounded-xl px-3 py-3 text-sm font-semibold text-slate-800 hover:bg-purple-50 hover:text-purple-700">
                {locale === "en" ? "Merchant sign in" : locale === "zh-Hans" ? "商户登录" : "商戶登入"}
              </Link>
              <Link href="/merchant/account?mode=register" className="block rounded-xl px-3 py-3 text-sm font-semibold text-slate-800 hover:bg-purple-50 hover:text-purple-700">
                {locale === "en" ? "Free merchant registration" : locale === "zh-Hans" ? "商户免费登记" : "商戶免費登記"}
              </Link>
              <div className="my-1 border-t border-slate-100" />
              <Link href="/admin/login" className="block rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-purple-50 hover:text-purple-700">
                {locale === "en" ? "Admin sign in" : locale === "zh-Hans" ? "管理员登录" : "管理員登入"}
              </Link>
            </div>
          </details>
          <LanguageSwitcher locale={locale} label={m.language} />
        </div>
      </div>
    </header>
  );
}

function SiteFooter({ m, locale }: { m: ReturnType<typeof getMessages>; locale: "zh-Hant" | "zh-Hans" | "en" }) {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <Link href="/" className="flex items-center gap-3 overflow-visible">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-visible">
              <Image
                src="/api/brand/family-fun-logo"
                alt="HK Family Fun"
                width={56}
                height={56}
                unoptimized
                sizes="56px"
                className="h-14 w-14 object-contain object-center"
              />
            </span>
            <span>
              <span className="block text-base font-black text-slate-950">
                HK Family Fun
              </span>
              <span className="block text-xs text-slate-500">
                {m.platformSubtitle}
              </span>
            </span>
          </Link>

          <p className="mt-4 max-w-sm text-sm leading-7 text-slate-500">
            {m.footerIntro}
          </p>
        </div>

        <div>
          <h2 className="text-sm font-black text-slate-950">{m.parentArea}</h2>
          <div className="mt-4 grid gap-3 text-sm font-semibold text-slate-600">
            <Link href="/today" className="hover:text-purple-700">
              {m.navToday}
            </Link>
            <Link href="/calendar" className="hover:text-purple-700">
              {m.navCalendar}
            </Link>
            <Link href="/events" className="hover:text-purple-700">
              {m.navSearch}
            </Link>
            <Link href="/events/map" className="hover:text-purple-700">
              {m.navMap}
            </Link>
            <Link href="/tips" className="hover:text-purple-700">
              {m.navTips}
            </Link>
            <Link href="/favorites" className="hover:text-purple-700">
              {m.navFavorites}
            </Link>
            <Link href="/login" className="hover:text-purple-700">
              {locale === "en" ? "Parent sign in / free account" : locale === "zh-Hans" ? "家长登录／免费注册" : "家長登入／免費註冊"}
            </Link>
            <Link href="/account" className="hover:text-purple-700">
              {locale === "en" ? "My account" : locale === "zh-Hans" ? "会员中心" : "會員中心"}
            </Link>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-black text-slate-950">{m.merchantArea}</h2>
          <div className="mt-4 grid gap-3 text-sm font-semibold text-slate-600">
            <Link href="/merchant-join" className="hover:text-purple-700">
              {m.merchantJoin}
            </Link>
            <Link href="/merchant-pricing" className="hover:text-purple-700">
              {m.merchantPlans}
            </Link>
            <Link href="/merchant/account?mode=register" className="hover:text-purple-700">
              {m.merchantRegister}
            </Link>
            <Link href="/merchant/account?mode=login" className="hover:text-purple-700">
              {m.merchantLogin}
            </Link>
            <Link href="/admin/login" className="hover:text-purple-700">
              {locale === "en" ? "Admin sign in" : locale === "zh-Hans" ? "管理员登录" : "管理員登入"}
            </Link>
            <Link href="/merchant/events/import" className="hover:text-purple-700">
              {m.smartImport}
            </Link>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-black text-slate-950">{m.contactUs}</h2>
          <div className="mt-4 space-y-2 text-sm leading-7 text-slate-600">
            <p>
              WhatsApp:{" "}
              <a
                href="https://wa.me/85257018297"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-purple-700 hover:text-purple-900"
              >
                5701 8297
              </a>
            </p>
            <p>
              Email:{" "}
              <a
                href="mailto:info@hkfamilyfun.com"
                className="font-bold text-purple-700 hover:text-purple-900"
              >
                info@hkfamilyfun.com
              </a>
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a
              href="https://www.instagram.com/hk.familyfun"
              target="_blank"
              rel="noreferrer"
              aria-label="HK Family Fun Instagram"
              title="Instagram"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-600 via-pink-500 to-amber-400 text-white shadow-sm transition hover:scale-105"
            >
              <img
                src="/icons/instagram.svg"
                alt=""
                aria-hidden="true"
                width="20"
                height="20"
                className="h-5 w-5"
              />
            </a>
            <a
              href="https://www.facebook.com/hk.familyfun1112"
              target="_blank"
              rel="noreferrer"
              aria-label="HK Family Fun Facebook"
              title="Facebook"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-sm transition hover:scale-105"
            >
              <img
                src="/icons/facebook.svg"
                alt=""
                aria-hidden="true"
                width="20"
                height="20"
                className="h-5 w-5"
              />
            </a>
            <a
              href="https://www.threads.com/@hk.familyfun"
              target="_blank"
              rel="noreferrer"
              aria-label="HK Family Fun Threads"
              title="Threads"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black text-white shadow-sm transition hover:scale-105"
            >
              <img
                src="/icons/threads.svg"
                alt=""
                aria-hidden="true"
                width="20"
                height="20"
                className="h-5 w-5"
              />
            </a>
          </div>

          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
            {m.paymentNotice}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 px-4 py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-xs text-slate-500 md:flex-row">
          <div className="space-y-1 text-center md:text-left">
            <p>{m.rights}</p>
            <p className="font-semibold text-slate-600">
              {locale === "en"
                ? "Platform operator: Peyto Dev Hub Limited"
                : locale === "zh-Hans"
                ? "平台营运方：Peyto Dev Hub Limited"
                : "平台營運方：Peyto Dev Hub Limited"}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/about" className="hover:text-purple-700">{m.about}</Link>
            <Link href="/contact" className="hover:text-purple-700">{m.contact}</Link>
            <Link href="/report" className="hover:text-purple-700">{m.report}</Link>
            <Link href="/terms" className="hover:text-purple-700">{m.terms}</Link>
            <Link href="/privacy" className="hover:text-purple-700">{m.privacy}</Link>
            <Link href="/cookies" className="hover:text-purple-700">{locale === "en" ? "Cookies Policy" : locale === "zh-Hans" ? "Cookies 政策" : "Cookies 政策"}</Link>
            <CookieSettingsButton locale={locale} />
            <Link href="/disclaimer" className="hover:text-purple-700">{m.disclaimer}</Link>
            <Link href="/merchant-terms" className="hover:text-purple-700">{m.merchantTerms}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getServerLocale();
  const m = getMessages(locale);

  return (
    <html lang={localeHtmlLang(locale)}>
      <body className="bg-slate-50 pb-[calc(5rem+env(safe-area-inset-bottom))] text-slate-950 antialiased lg:pb-0">
        <a
          href="#main-content"
          className="fixed left-4 top-4 z-[100] -translate-y-24 rounded-full bg-slate-950 px-4 py-2 text-sm font-black text-white shadow-lg transition focus:translate-y-0"
        >
          {m.skipToContent}
        </a>
        <SiteHeader locale={locale} m={m} />
        <div
          id="main-content"
          tabIndex={-1}
          className="min-w-0"
        >
          {children}
        </div>
        <SiteFooter m={m} locale={locale} />
        <MemberSessionSync />
        <CookiePreferences locale={locale} />
        <Suspense fallback={null}>
          <SiteAnalyticsTracker />
        </Suspense>
        <MobileBottomNav
          ariaLabel={m.parentArea}
          items={[
            { href: "/", label: m.navHome, icon: "🏠" },
            { href: "/today", label: m.navToday, icon: "⏰" },
            { href: "/events", label: m.navSearch, icon: "🔎" },
            { href: "/events/map", label: m.navMap, icon: "🗺️" },
            { href: "/calendar", label: m.navCalendar, icon: "🗓️" },
          ]}
        />
      </body>
    </html>
  );
}