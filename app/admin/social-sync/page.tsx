"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase/client";

type SyncResult = {
  ok?: boolean;
  already_exists?: boolean;
  match_type?: string;
  matches?: Array<{ id: string; title_tc: string; status: string }>;
  event_id?: string;
  error?: string;
};

export default function SocialEventSyncPage() {
  const [fields, setFields] = useState({
    social_url: "", title_tc: "", start_date: "", end_date: "",
    organizer_name: "", district: "", venue_name: "", short_description_tc: "",
    price_label: "", official_url: "", registration_url: "", cover_image_url: "",
  });
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);
  const set = (key: keyof typeof fields, value: string) =>
    setFields((previous) => ({ ...previous, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    if (!supabase) { setResult({ error: "Supabase 尚未設定。" }); return; }
    const session = await supabase.auth.getSession();
    const token = session.data.session?.access_token;
    if (!token) { setResult({ error: "請先登入 Admin。" }); return; }
    setWorking(true);
    try {
      const response = await fetch("/api/admin/social-event-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify(fields),
      });
      const data = await response.json() as SyncResult;
      setResult(response.ok ? data : { error: data.error || "未能建立草稿。" });
    } catch {
      setResult({ error: "網絡錯誤，請重試。" });
    } finally { setWorking(false); }
  }

  const inputs: Array<{ key: keyof typeof fields; label: string; required?: boolean; type?: string }> = [
    { key: "social_url", label: "已發佈 FB / IG / Threads Post URL", required: true, type: "url" },
    { key: "title_tc", label: "活動原有名稱（不改標題）", required: true },
    { key: "start_date", label: "開始日期", required: true, type: "date" },
    { key: "end_date", label: "結束日期（留空等於開始日期）", type: "date" },
    { key: "organizer_name", label: "主辦方" },
    { key: "district", label: "地區" },
    { key: "venue_name", label: "場地" },
    { key: "price_label", label: "官方價格說明" },
    { key: "official_url", label: "主辦方官方活動網址", type: "url" },
    { key: "registration_url", label: "官方報名網址（繁中版本優先）", type: "url" },
    { key: "cover_image_url", label: "已授權活動圖片 HTTPS 網址", type: "url" },
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/admin/social" className="text-sm font-bold text-purple-700">← Social Content Factory</Link>
        <h1 className="mt-5 text-3xl font-black text-slate-950">社交媒體活動同步官網</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">
          發佈新活動 Post 後，在此貼上公開帖文網址，並核對官方活動資料。
          系統先查重，再建立未公開 Draft；現有活動會提供編輯連結，絕不因社交帖文而自動覆蓋或公開。
          同名跨區活動請在既有 Event 的場次管理加入新地點，避免重複活動卡。
        </p>
        <form onSubmit={(event) => void submit(event)} className="mt-7 space-y-5 rounded-3xl bg-white p-6 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            {inputs.map((input) => (
              <label key={input.key} className={input.key === "social_url" || input.key === "title_tc" ? "sm:col-span-2" : ""}>
                <span className="block text-sm font-bold text-slate-700">{input.label}</span>
                <input type={input.type || "text"} value={fields[input.key]}
                  onChange={(event) => set(input.key, event.target.value)}
                  required={input.required} maxLength={input.key === "title_tc" ? 300 : 1000}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm text-slate-950" />
              </label>
            ))}
          </div>
          <label className="block">
            <span className="text-sm font-bold text-slate-700">活動簡介（以官方資料為準）</span>
            <textarea value={fields.short_description_tc} onChange={(event) => set("short_description_tc", event.target.value)}
              className="mt-2 min-h-28 w-full rounded-xl border border-slate-300 p-3 text-sm" maxLength={1000} />
          </label>
          <button type="submit" disabled={working} className="rounded-xl bg-purple-700 px-6 py-3 font-bold text-white disabled:opacity-50">
            {working ? "查重／建立中…" : "查重並建立官網活動 Draft"}
          </button>
          {result?.error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{result.error}</p>}
          {result?.already_exists && <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-bold">官網可能已經收錄，未新增重覆活動：</p>
            {(result.matches || []).map((item) => (
              <p key={item.id} className="mt-2">
                <Link className="underline" href={"/admin/events/" + item.id}>{item.title_tc}（{item.status}）— 前往核對／更新</Link>
              </p>
            ))}
          </div>}
          {result?.event_id && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
            已建立私人活動 Draft，尚未公開。請
            <Link className="ml-1 font-bold underline" href={"/admin/events/" + result.event_id}>前往活動管理檢查及審批</Link>。
          </p>}
        </form>
        <p className="mt-5 text-xs leading-6 text-slate-500">
          注意：此功能需 Admin 主動提交帖文，不會自行讀取私人社交平台內容。
          發佈前請核實日期、地點、報名連結、圖片授權及同名不同區活動。
        </p>
      </div>
    </main>
  );
}
