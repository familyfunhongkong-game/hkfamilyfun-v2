"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Share2, MapPin, ArrowUpRight } from "lucide-react";
import type { Event } from "@/lib/types";
import { uiText, type AppLocale } from "@/lib/i18n/config";

const KEY = "hkff_favorite_event_ids";
const CHANGE = "hkff:favorites-changed";

function readIds(): string[] {
  try {
    const values: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(values) ? values.filter((v): v is string => typeof v === "string") : [];
  } catch { return []; }
}

function safeOfficial(value?: string) {
  try {
    const url = new URL(value || "");
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

export default function EventQuickActions({ event, locale, multiple = false }: {
  event: Pick<Event, "id" | "title" | "venue" | "district" | "address" | "officialLink" | "officialWebsite">;
  locale: AppLocale;
  multiple?: boolean;
}) {
  const t = (tc: string, sc: string, en: string) => uiText(locale, tc, sc, en);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const [manualShare, setManualShare] = useState(false);
  const href = "/events/" + encodeURIComponent(event.id);
  const shareUrl = "https://www.hkfamilyfun.com" + href + (multiple ? "#event-sessions" : "");
  const website = safeOfficial(event.officialWebsite);
  const official = website || safeOfficial(event.officialLink);
  const location = [event.venue, event.address].map(v => v?.trim()).filter(v => v && !/待定|待公布|tbc|unknown|to be confirmed/i.test(v)).join(", ");
  const mapUrl = location ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(location + ", " + (event.district || "") + ", Hong Kong") : "";
  useEffect(() => {
    const sync = () => setSaved(readIds().includes(event.id));
    sync();
    window.addEventListener(CHANGE, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(CHANGE, sync); window.removeEventListener("storage", sync); };
  }, [event.id]);
  function toggle() {
    try {
      const ids = readIds();
      const next = ids.includes(event.id) ? ids.filter(id => id !== event.id) : [...ids, event.id];
      localStorage.setItem(KEY, JSON.stringify([...new Set(next)]));
      window.dispatchEvent(new CustomEvent(CHANGE));
      setNotice(next.includes(event.id) ? t("已加入收藏","已加入收藏","Saved to favorites") : t("已移除收藏","已移除收藏","Removed from favorites"));
    } catch { setNotice(t("未能儲存收藏","未能保存收藏","Could not save favorite")); }
  }
  async function share() {
    try {
      if (navigator.share) { await navigator.share({ title: event.title, url: shareUrl }); return; }
      if (navigator.clipboard) { await navigator.clipboard.writeText(shareUrl); setNotice(t("已複製連結","已复制链接","Link copied")); return; }
      setManualShare(true);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setManualShare(true);
    }
  }
  const button = "inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-bold leading-tight text-slate-700 transition hover:border-violet-300 hover:text-violet-800";
  return <div data-event-quick-actions className="min-w-0">
    <div className="grid grid-cols-2 gap-1.5">
      <button type="button" aria-pressed={saved} aria-label={saved ? t("取消收藏","取消收藏","Remove favorite") : t("收藏活動","收藏活动","Save event")} onClick={toggle} className={button + (saved ? " !border-rose-200 !bg-rose-50 !text-rose-700" : "")}><Heart size={15} className="shrink-0" fill={saved ? "currentColor" : "none"}/>{saved ? t("已收藏","已收藏","Saved") : t("收藏","收藏","Save")}</button>
      <button type="button" onClick={() => void share()} className={button}><Share2 size={15} className="shrink-0"/>{t("分享","分享","Share")}</button>
      {multiple ? <Link href={href+"#event-sessions"} className={button}><MapPin size={15}/>{t("選擇場地","选择场地","Venues")}</Link> : mapUrl ? <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={button}><MapPin size={15} className="shrink-0"/>{t("地圖","地图","Map")}</a> : <Link href={href} className={button}><MapPin size={15}/>{t("地點資料","地点资料","Location")}</Link>}
      {multiple ? <Link href={href+"#event-sessions"} className={button+" !bg-violet-50 !text-violet-800"}>{t("選擇場次","选择场次","Sessions")}<ArrowUpRight size={14}/></Link> : official ? <a href={official} target="_blank" rel="noopener noreferrer" className={button+" !bg-violet-50 !text-violet-800"}>{website ? t("活動官網","活动官网","Website") : t("官方資料","官方资料","Official")}<ArrowUpRight size={14}/></a> : <Link href={href} className={button+" !bg-violet-50 !text-violet-800"}>{t("詳情","详情","Details")}<ArrowUpRight size={14}/></Link>}
    </div>
    <span role="status" className="sr-only">{notice}</span>
    {notice && !manualShare && <p className="mt-1 text-xs text-slate-600">{notice}</p>}
    {manualShare && <label className="mt-2 block text-xs text-slate-600">{t("複製活動連結","复制活动链接","Copy event link")}<input readOnly value={shareUrl} onFocus={e=>e.currentTarget.select()} className="mt-1 w-full rounded-lg border p-2"/></label>}
  </div>;
}
