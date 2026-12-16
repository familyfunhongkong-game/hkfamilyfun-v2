"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { isCoverCandidate } from "@/lib/events/cover-gate";
import { normalizeProgrammeIdentity } from "@/lib/events/normalize-programme-identity";

type EventRow = {
  id: string;
  title_tc: string | null;
  organizer_name: string | null;
  start_date: string | null;
  end_date: string | null;
  district: string | null;
  venue_name: string | null;
  cover_image_url: string | null;
  source_url: string | null;
  official_url: string | null;
  registration_url: string | null;
  booking_url: string | null;
  status: string | null;
  hidden_pending_confirmation: boolean | null;
  is_full: boolean | null;
};

const EXPECTED_CARDS = 100;
function safeSourceLink(row: EventRow): string | null {
  for (const raw of [row.source_url, row.official_url, row.registration_url, row.booking_url]) {
    if (!raw) continue;
    try {
      const url = new URL(raw);
      if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch { continue; }
  }
  return null;
}
function hongKongToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const value = (key: string) => parts.find((item) => item.type === key)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

// Keep Admin launch counts aligned with the public cover publication gate.
const isSuitableCover = (value: string | null) => isCoverCandidate(value);

export default function AdminLaunchReadinessPage() {
  const [rows, setRows] = useState<EventRow[]>([]);
  const [checkedAt, setCheckedAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"missing" | "duplicate" | "drafts" | "all">("drafts");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase 未連接。"); setLoading(false); return; }
    setLoading(true);
    setError("");
    // Read only. The Admin layout checks is_platform_admin; row-level policies
    // still apply to the authenticated Supabase client.
    const response = await supabase.from("events")
      .select("id,title_tc,organizer_name,start_date,end_date,district,venue_name,cover_image_url,source_url,official_url,registration_url,booking_url,status,hidden_pending_confirmation,is_full")
      .in("status", ["published", "draft", "submitted", "approved"]).order("start_date", { ascending: true }).order("id", { ascending: true }).limit(1000);
    if (response.error) {
      setError("讀取活動失敗：" + response.error.message);
    } else {
      setRows((response.data || []) as EventRow[]);
      setCheckedAt(new Date().toISOString());
      if ((response.data || []).length === 1000) {
        setError("活動超過1000筆，本頁數字可能未包含全部資料；請使用分頁版資料審核。");
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const data = useMemo(() => {
    const today = hongKongToday();
    const published = rows.filter(row => row.status === "published");
    const pending = rows.filter(row => row.status !== "published" && row.is_full !== true && (row.end_date || row.start_date || "") >= today);
    const draftQueue = pending.filter(row => !isSuitableCover(row.cover_image_url)).map(row => [row]);
    const current = published.filter((row) =>
      (row.end_date || row.start_date || "") >= today && !row.hidden_pending_confirmation
    );
    // Full events are excluded from the 100 usable programme threshold.
    const openEvents = current.filter((row) => row.is_full !== true);
    const byProgramme = new Map<string, EventRow[]>();
    for (const row of openEvents) {
      const title = normalizeProgrammeIdentity(row.title_tc);
      const organizer = normalizeProgrammeIdentity(row.organizer_name);
      const key = title && organizer ? JSON.stringify([title, organizer]) : row.id;
      byProgramme.set(key, [...(byProgramme.get(key) || []), row]);
    }
    const withCover = [...byProgramme.values()].filter((group) => group.some((row) => isSuitableCover(row.cover_image_url)));
    const withoutCover = [...byProgramme.values()].filter((group) => group.every((row) => !isSuitableCover(row.cover_image_url)));
    const duplicateGroups = [...byProgramme.values()].filter((group) => group.length > 1);
    return {
      today, current, fullEvents: current.length - openEvents.length,
      groups: byProgramme.size, withCover, withoutCover, duplicateGroups,
      eligibleEstimate: withCover.length,
      gap: Math.max(0, EXPECTED_CARDS - withCover.length),
      totalPublished: published.length,
      hiddenOrExpired: published.length - current.length,
      draftQueue,
    };
  }, [rows]);

  const selectedGroups = filter === "drafts" ? data.draftQueue : filter === "missing"
    ? data.withoutCover
    : filter === "duplicate" ? data.duplicateGroups : [...data.withCover, ...data.withoutCover];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-9">
      <div className="mx-auto max-w-[1400px]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/admin" className="text-sm font-bold text-purple-700">← Admin 營運中心</Link>
            <h1 className="mt-3 text-3xl font-black text-slate-950">Relaunch 活動卡驗收中心</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              以正式 Supabase 資料分別計算香港今日之後、非隱藏嘅 Published 活動，以及待發布缺封面清單。
              同名及同主辦方只計一個系列，缺乏合格圖片嘅系列唔會算入100張目標。
            </p>
          </div>
          <button type="button" onClick={() => void load()} disabled={loading}
            className="rounded-xl border border-purple-300 bg-white px-5 py-3 text-sm font-bold text-purple-800 disabled:opacity-50">
            {loading ? "更新中…" : "重新讀取資料庫"}
          </button>
        </div>

        {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
        <p className="mt-4 text-xs text-slate-500">
          香港日期：{data.today} · 最後讀取：{checkedAt ? new Date(checkedAt).toLocaleString("zh-HK", { timeZone: "Asia/Hong_Kong" }) : "尚未讀取"}
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Published 總紀錄", value: data.totalPublished, note: "包含已完結／隱藏" },
            { label: "未過期、非隱藏紀錄", value: data.current.length, note: "同活動不同場次可能重覆" },
            { label: "未滿額且非佔位圖活動系列", value: data.eligibleEstimate, note: "僅結構預檢，未代表人工驗收" },
            { label: "距離100張尚欠", value: data.gap, note: "需獨立系列及合格封面" },
          ].map((metric) => (
            <article key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold text-slate-500">{metric.label}</p>
              <p className="mt-2 text-3xl font-black tabular-nums text-slate-950">{loading ? "—" : metric.value}</p>
              <p className="mt-2 text-xs text-slate-500">{metric.note}</p>
            </article>
          ))}
        </div>

        <section className="mt-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black text-slate-950">活動資料修復清單</h2>
              <p className="mt-1 text-sm text-slate-500">
                待發布缺封面 {data.draftQueue.length} · 已發布缺封面系列 {data.withoutCover.length} · 多場次系列 {data.duplicateGroups.length} · 已滿額紀錄 {data.fullEvents} · 可選系列 {data.groups}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {([
                ["drafts", "待發布缺封面"],
                ["missing", "已發布缺封面"],
                ["duplicate", "多場次"],
                ["all", "全部"],
              ] as const).map(([value, label]) => (
                <button key={value} onClick={() => setFilter(value)} type="button"
                  aria-pressed={filter === value}
                  className={filter === value
                    ? "rounded-full bg-purple-700 px-4 py-2 text-xs font-bold text-white"
                    : "rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {selectedGroups.length === 0 && <p className="py-10 text-center text-sm text-slate-500">暫時沒有資料。</p>}
            {selectedGroups.map((group) => (
              <div key={group.map((row) => row.id).join(":")} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-900">{group[0].title_tc || "未命名"}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {group[0].status || "未知狀態"} · {group[0].organizer_name || "未知主辦方"} · {group.length} 場次 · {group.map((row) => row.district).filter(Boolean).filter((value, index, all) => all.indexOf(value) === index).join("、")}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    {group.some((row) => isSuitableCover(row.cover_image_url)) ? "有圖片網址（仍須人工核實）" : "沒有合格封面"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.map((row) => (
                    <div key={row.id} className="flex items-center gap-2">
                      {safeSourceLink(row) && (
                        <a href={safeSourceLink(row)!} target="_blank" rel="noopener noreferrer"
                          className="rounded-full border border-sky-200 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-50">
                          核對來源
                        </a>
                      )}
                      <Link href={"/admin/events/" + row.id + "/edit"}
                        className="rounded-full border border-purple-200 px-3 py-2 text-xs font-bold text-purple-800 hover:bg-purple-50">
                        編輯 {row.start_date || "活動"}
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
        <p className="mt-6 text-xs leading-6 text-slate-500">
          此頁只係結構預檢：圖片網址存在不代表有效授權、HTTP 可載入或活動尚有名額。
          正式 Relaunch 仍須通過完整公開頁面、審批、會員及商戶 E2E 測試。
          不會從此頁直接發布活動。
        </p>
      </div>
    </main>
  );
}
