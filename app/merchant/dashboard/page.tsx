"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import {
  CURRENT_MERCHANT_TERMS_VERSION,
  CURRENT_PRIVACY_VERSION,
  hasCurrentMerchantTerms,
  hasCurrentPrivacyAcceptance,
} from "@/lib/merchant-legal";

type EventRecord = {
  id: string;
  merchant_id?: string | null;
  title_tc?: string | null;
  title?: string | null;
  short_description_tc?: string | null;
  description_tc?: string | null;
  venue_name?: string | null;
  address?: string | null;
  district?: string | null;
  area?: string | null;
  mtr_station?: string | null;
  category?: string | null;
  activity_category?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  status?: string | null;
  cover_image_url?: string | null;
  gallery_image_urls?: unknown;
  price?: string | number | null;
  fee?: string | number | null;
  min_price?: string | number | null;
  max_price?: string | number | null;
  original_price?: string | number | null;
  offer_price?: string | number | null;
  price_display_mode?: string | null;
  price_label?: string | null;
  quota_label?: string | null;
  registration_url?: string | null;
  source_url?: string | null;
  official_url?: string | null;
  booking_url?: string | null;
  booking_method?: string | null;
  cta_type?: string | null;
  cta_label?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  whatsapp?: string | null;
  google_map_url?: string | null;
  google_map_embed_url?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type MerchantRecord = {
  id: string;
  owner_user_id?: string | null;
  business_name?: string | null;
  contact_email?: string | null;
  status?: string | null;
  rejection_reason?: string | null;
  created_at?: string | null;
  terms_version?: string | null;
  terms_accepted_at?: string | null;
  privacy_version?: string | null;
  privacy_accepted_at?: string | null;
};

type FilterKey =
  | "all"
  | "draft"
  | "review"
  | "approved"
  | "published"
  | "rejected"
  | "archived"
  | "cancelled"
  | "postponed";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "draft", label: "草稿" },
  { key: "review", label: "審批中" },
  { key: "approved", label: "已批准・待發布" },
  { key: "published", label: "已發布" },
  { key: "rejected", label: "已拒絕" },
  { key: "archived", label: "已封存" },
  { key: "cancelled", label: "已取消" },
  { key: "postponed", label: "已延期" },
];

function safeText(value: unknown, fallback = "未填寫") {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text.length ? text : fallback;
}

function hasValue(value: unknown) {
  return safeText(value, "") !== "";
}

function normalizedStatus(status?: string | null) {
  return safeText(status, "").toLowerCase();
}

function statusGroup(status?: string | null): FilterKey {
  const s = normalizedStatus(status);

  if (["submitted", "pending", "review", "pending_review"].includes(s)) {
    return "review";
  }

  if (s === "approved") return "approved";
  if (s === "cancelled" || s === "postponed") return s;

  if (["published", "online", "live"].includes(s)) {
    return "published";
  }

  if (["rejected", "declined"].includes(s)) {
    return "rejected";
  }

  if (["archived", "archive", "offline", "hidden"].includes(s)) {
    return "archived";
  }

  return "draft";
}

function statusLabel(status?: string | null) {
  const group = statusGroup(status);

  if (group === "review") return "審批中";
  if (group === "approved") return "已批准・待發布";
  if (group === "published") return "已發布";
  if (group === "rejected") return "已拒絕";
  if (group === "archived") return "已封存";
  if (group === "cancelled") return "已取消";
  if (group === "postponed") return "已延期";
  return "草稿";
}

function statusBadgeClass(status?: string | null) {
  const group = statusGroup(status);

  if (group === "review" || group === "postponed") return "border-amber-200 bg-amber-50 text-amber-700";
  if (group === "approved") return "border-blue-200 bg-blue-50 text-blue-700";
  if (group === "published") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (group === "rejected" || group === "cancelled") return "border-rose-200 bg-rose-50 text-rose-700";
  if (group === "archived") return "border-slate-200 bg-slate-100 text-slate-600";
  return "border-purple-200 bg-purple-50 text-purple-700";
}

function titleOf(event: EventRecord) {
  return safeText(event.title_tc || event.title, "未命名活動");
}

function categoryOf(event: EventRecord) {
  return safeText(event.activity_category || event.category, "未分類");
}

function dateOf(event: EventRecord) {
  const start = safeText(event.start_date, "");
  const end = safeText(event.end_date, "");

  if (start && end && start !== end) return `${start} 至 ${end}`;
  if (start) return start;
  if (end) return end;
  return "日期未填";
}

function timeOf(event: EventRecord) {
  const start = safeText(event.start_time, "");
  const end = safeText(event.end_time, "");

  if (start && end) return `${start} - ${end}`;
  if (start) return start;
  if (end) return end;
  return "時間待確認";
}

function locationOf(event: EventRecord) {
  const parts = [event.venue_name, event.district, event.mtr_station]
    .map((item) => safeText(item, ""))
    .filter(Boolean);

  return parts.length ? parts.join("・") : "地點未填";
}

function getGalleryArray(value: unknown) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item || "").trim()).filter(Boolean);
      }
    } catch {
      return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  return [];
}

function imageCount(event: EventRecord) {
  return (event.cover_image_url ? 1 : 0) + getGalleryArray(event.gallery_image_urls).length;
}

function ownedEventStoragePath(url: string, eventId: string) {
  const marker = "/storage/v1/object/public/event-images/";
  const index = url.indexOf(marker);
  if (index < 0) return "";

  let path = url.slice(index + marker.length);

  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep the raw path if URL decoding fails.
  }

  return path.startsWith(`${eventId}/`) ? path : "";
}

function ownedEventStoragePaths(event: EventRecord) {
  const urls = [
    safeText(event.cover_image_url, ""),
    ...getGalleryArray(event.gallery_image_urls),
  ].filter(Boolean);

  return Array.from(
    new Set(
      urls
        .map((url) => ownedEventStoragePath(url, event.id))
        .filter(Boolean),
    ),
  );
}

function numberText(value: unknown) {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  return n.toLocaleString("zh-HK");
}

function priceOf(event: EventRecord) {
  const mode = safeText(event.price_display_mode, "").toLowerCase();
  const label = safeText(event.price_label, "");
  const quota = safeText(event.quota_label, "");

  if (mode.includes("quota") || mode.includes("name")) {
    return quota || label || "只顯示名額";
  }

  if (mode.includes("hidden")) return "不顯示價錢";
  if (mode.includes("free")) return "免費";

  const offer = numberText(event.offer_price);
  const original = numberText(event.original_price);
  const min = numberText(event.min_price);
  const max = numberText(event.max_price);
  const fixed = numberText(event.price || event.fee);

  if (label) return label;
  if (offer && original) return `優惠 HK$${offer}（原價 HK$${original}）`;
  if (offer) return `優惠 HK$${offer}`;
  if (min && max && min !== max) return `HK$${min}–HK$${max}`;
  if (min && max && min === max) return `HK$${min}`;
  if (min) return `HK$${min} 起`;
  if (fixed) return `HK$${fixed}`;

  return "收費未填";
}

function primaryActionUrl(event: EventRecord) {
  return (
    safeText(event.registration_url, "") ||
    safeText(event.booking_url, "") ||
    safeText(event.official_url, "") ||
    safeText(event.source_url, "") ||
    safeText(event.whatsapp, "") ||
    safeText(event.contact_phone, "") ||
    safeText(event.contact_email, "")
  );
}

function ctaOf(event: EventRecord) {
  const label = safeText(event.cta_label, "");
  const type = safeText(event.cta_type || event.booking_method, "").toLowerCase();
  const url = primaryActionUrl(event);

  if (label) return label;
  if (type.includes("whatsapp")) return "WhatsApp 報名";
  if (type.includes("google")) return "Google Form 報名";
  if (type.includes("external")) return "外部連結報名";
  if (type.includes("official")) return "查看官方活動頁";
  if (type.includes("none")) return "無需報名";
  if (url) return "可點擊";

  return "未設定";
}

function readyScore(event: EventRecord) {
  const checks = [
    hasValue(event.title_tc || event.title),
    hasValue(event.start_date),
    hasValue(event.venue_name) || hasValue(event.address),
    priceOf(event) !== "收費未填",
    ctaOf(event) !== "未設定",
    imageCount(event) > 0,
    hasValue(event.google_map_url) || hasValue(event.google_map_embed_url),
  ];

  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

function missingItems(event: EventRecord) {
  const items: string[] = [];

  if (!hasValue(event.title_tc || event.title)) items.push("活動名稱");
  if (!hasValue(event.start_date)) items.push("活動日期");
  if (!hasValue(event.venue_name) && !hasValue(event.address)) items.push("地點");
  if (priceOf(event) === "收費未填") items.push("收費資料");
  if (ctaOf(event) === "未設定") items.push("報名 / CTA");
  if (imageCount(event) === 0) items.push("圖片");
  if (!hasValue(event.google_map_url) && !hasValue(event.google_map_embed_url)) {
    items.push("Google Map");
  }

  return items;
}

function canSubmit(event: EventRecord) {
  const group = statusGroup(event.status);
  if (group !== "draft" && group !== "rejected") return false;

  const hasTitle = hasValue(event.title_tc || event.title);
  const hasDate = hasValue(event.start_date);
  const hasLocation = hasValue(event.venue_name) || hasValue(event.address) || hasValue(event.district);
  const hasImage = imageCount(event) > 0;
  const hasPrice = priceOf(event) !== "收費未填";
  const hasCta =
    ctaOf(event) !== "未設定" ||
    safeText(event.cta_type, "").toLowerCase() === "none" ||
    safeText(event.cta_type, "").toLowerCase() === "contact";

  return hasTitle && hasDate && hasLocation && hasImage && hasPrice && hasCta;
}

export default function MerchantDashboardPage() {
  const router = useRouter();
  const [merchant, setMerchant] = useState<MerchantRecord | null>(null);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [acceptedUpdatedTerms, setAcceptedUpdatedTerms] = useState(false);
  const [acceptingTerms, setAcceptingTerms] = useState(false);

  async function loadDashboard() {
    setLoading(true);
    setMessage("");

    const client = supabase;

    if (!client) {
      setMerchant(null);
      setEvents([]);
      setMessage("Supabase client 未能初始化，請檢查 .env.local 設定。");
      setLoading(false);
      return;
    }

    const {
      data: { user },
      error: userError,
    } = await client.auth.getUser();

    if (userError || !user) {
      setMerchant(null);
      setEvents([]);
      setMessage("請先登入商戶帳戶。");
      setLoading(false);
      return;
    }

    const { data: merchantData, error: merchantError } = await client
      .from("merchants")
      .select("*")
      .eq("owner_user_id", user.id)
      .maybeSingle();

    if (merchantError) {
      setMerchant(null);
      setEvents([]);
      setMessage(`讀取商戶資料失敗：${merchantError.message}`);
      setLoading(false);
      return;
    }

    if (!merchantData) {
      setMerchant(null);
      setEvents([]);
      setMessage("此帳戶未連接商戶資料，請先完成商戶登記。");
      setLoading(false);
      return;
    }

    const currentMerchant = merchantData as MerchantRecord;
    setMerchant(currentMerchant);

    if (safeText(currentMerchant.status, "pending") === "pending") {
      try {
        const { data: sessionData } = await client.auth.getSession();
        const accessToken = sessionData.session?.access_token;

        if (accessToken) {
          void fetch("/api/merchant-notifications", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              action: "merchant_registered",
              merchant_id: currentMerchant.id,
            }),
          });
        }
      } catch {
        // Notification failure must never block dashboard access.
      }
    }

    const { data: eventData, error: eventError } = await client
      .from("events")
      .select("*")
      .eq("merchant_id", currentMerchant.id)
      .order("updated_at", { ascending: false });

    if (eventError) {
      setEvents([]);
      setMessage(`讀取活動資料失敗：${eventError.message}`);
    } else {
      setEvents((eventData || []) as EventRecord[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const counts = useMemo(() => {
    const base: Record<FilterKey, number> = {
      all: events.length,
      draft: 0,
      review: 0,
      approved: 0,
      published: 0,
      rejected: 0,
      archived: 0,
      cancelled: 0,
      postponed: 0,
    };

    events.forEach((event) => {
      const group = statusGroup(event.status);
      base[group] += 1;
    });

    return base;
  }, [events]);

  const filteredEvents = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return events.filter((event) => {
      const group = statusGroup(event.status);
      const matchesFilter =
        activeFilter === "all" ? true : group === activeFilter;

      const matchesKeyword = keyword
        ? [
            titleOf(event),
            categoryOf(event),
            dateOf(event),
            timeOf(event),
            locationOf(event),
            priceOf(event),
            ctaOf(event),
            statusLabel(event.status),
            safeText(event.status, ""),
          ]
            .join(" ")
            .toLowerCase()
            .includes(keyword)
        : true;

      return matchesFilter && matchesKeyword;
    });
  }, [events, activeFilter, search]);

  const averageScore = useMemo(() => {
    if (!events.length) return 0;
    const total = events.reduce((sum, event) => sum + readyScore(event), 0);
    return Math.round(total / events.length);
  }, [events]);

  const needsCurrentTerms = merchant
    ? !hasCurrentMerchantTerms(merchant) ||
      !hasCurrentPrivacyAcceptance(merchant)
    : false;

  async function acceptCurrentTerms() {
    const client = supabase;

    if (!client || !merchant || !acceptedUpdatedTerms) {
      setMessage("請先閱讀並勾選同意最新 Merchant Terms 及 Privacy Policy。");
      return;
    }

    setAcceptingTerms(true);
    setMessage("");

    try {
      const { data: sessionData, error: sessionError } =
        await client.auth.getSession();
      const token = sessionData.session?.access_token;

      if (sessionError || !token) {
        throw new Error("登入狀態已失效，請重新登入 Merchant Portal。");
      }

      const response = await fetch("/api/merchant/legal-acceptance", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          accepted: true,
          terms_version: CURRENT_MERCHANT_TERMS_VERSION,
          privacy_version: CURRENT_PRIVACY_VERSION,
        }),
      });

      const result = (await response.json()) as {
        accepted?: boolean;
        error?: string;
      };

      if (!response.ok || !result.accepted) {
        throw new Error(result.error || "未能儲存新版 Merchant Terms 及 Privacy Policy 接受記錄。");
      }

      setAcceptedUpdatedTerms(false);
      setMessage("新版 Merchant Terms 及 Privacy Policy 已接受並保存。付費廣告查詢功能已可使用。");
      await loadDashboard();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "未能儲存新版 Merchant Terms 及 Privacy Policy 接受記錄。",
      );
    } finally {
      setAcceptingTerms(false);
    }
  }

  async function createBlankEvent() {
    const client = supabase;

    if (!client) {
      setMessage("Supabase client 未能初始化，暫時不能建立活動。");
      return;
    }

    if (!merchant || safeText(merchant.status, "pending") !== "approved") {
      setMessage("商戶帳戶尚未獲批准，暫時不能建立活動。");
      return;
    }

    setBusyId("new");
    setMessage("");

    const { data, error } = await client
      .from("events")
      .insert({
        merchant_id: merchant.id,
        title_tc: "未命名活動",
        status: "draft",
      })
      .select("id")
      .single();

    if (error || !data?.id) {
      setMessage(`建立活動失敗：${error?.message || "未能取得活動 ID"}`);
      setBusyId(null);
      return;
    }

    router.push(`/merchant/events/${data.id}/edit`);
  }

  async function deleteEditableEvent(event: EventRecord) {
    const group = statusGroup(event.status);

    if (!["draft", "rejected"].includes(group)) {
      setMessage("只有草稿或已拒絕活動可以由商戶刪除。");
      return;
    }

    if (!window.confirm(`確定永久刪除「${titleOf(event)}」？此操作不能復原。`)) {
      return;
    }

    const client = supabase;
    if (!client) {
      setMessage("Supabase client 未能初始化，暫時不能刪除活動。");
      return;
    }

    setBusyId(event.id);
    setMessage("");

    const storagePaths = ownedEventStoragePaths(event);

    const { error } = await client.from("events").delete().eq("id", event.id);

    if (error) {
      setMessage(`刪除失敗：${error.message}`);
      setBusyId(null);
      return;
    }

    let cleanupWarning = "";

    if (storagePaths.length) {
      const { error: storageError } = await client.storage
        .from("event-images")
        .remove(storagePaths);

      if (storageError) {
        cleanupWarning = " 活動已刪除，但部分Storage圖片未能即時清理，請通知Admin。";
      }
    }

    setEvents((current) => current.filter((item) => item.id !== event.id));
    setMessage(`活動草稿已永久刪除。${cleanupWarning}`);
    setBusyId(null);
  }

  async function updateStatus(id: string, nextStatus: string) {
    const client = supabase;

    if (!client) {
      setMessage("Supabase client 未能初始化，暫時不能更新活動狀態。");
      return;
    }

    const originalEvents = events;
    const now = new Date().toISOString();

    setBusyId(id);
    setMessage("");

    setEvents((prev) =>
      prev.map((event) =>
        event.id === id
          ? { ...event, status: nextStatus, updated_at: now }
          : event
      )
    );

    const { error } = await client
      .from("events")
      .update({
        status: nextStatus,
        updated_at: now,
      })
      .eq("id", id);

    if (error) {
      setEvents(originalEvents);
      setMessage(`更新失敗：${error.message}`);
    } else {
      setActiveFilter(statusGroup(nextStatus));
      setMessage(`活動已更新為「${statusLabel(nextStatus)}」。`);
      await loadDashboard();
    }

    setBusyId(null);
  }

  async function duplicateEvent(event: EventRecord) {
    const client = supabase;

    if (!client) {
      setMessage("Supabase client 未能初始化，暫時不能複製活動。");
      return;
    }

    if (!merchant || safeText(merchant.status, "pending") !== "approved") {
      setMessage("只有已批准商戶可以複製活動。");
      return;
    }

    setBusyId(event.id);
    setMessage("");

    const { data, error } = await client.rpc("duplicate_merchant_event", {
      source_event_id: event.id,
    });

    if (error || !data) {
      setMessage(`複製失敗：${error?.message || "未能建立活動副本"}`);
      setBusyId(null);
      return;
    }

    const newEventId = String(data);
    const sourceImages = Array.from(
      new Set(
        [
          safeText(event.cover_image_url, ""),
          ...getGalleryArray(event.gallery_image_urls),
        ].filter(Boolean),
      ),
    ).slice(0, 6);

    const duplicatedImages: string[] = [];
    let copyWarning = false;

    for (const [index, imageUrl] of sourceImages.entries()) {
      const sourcePath = ownedEventStoragePath(imageUrl, event.id);

      if (!sourcePath) {
        duplicatedImages.push(imageUrl);
        continue;
      }

      const sourceName = sourcePath.split("/").pop() || `image-${index}.jpg`;
      const destinationPath = `${newEventId}/${index}-${sourceName}`;

      const { error: copyError } = await client.storage
        .from("event-images")
        .copy(sourcePath, destinationPath);

      if (copyError) {
        copyWarning = true;
        continue;
      }

      const { data: publicUrlData } = client.storage
        .from("event-images")
        .getPublicUrl(destinationPath);

      if (publicUrlData.publicUrl) {
        duplicatedImages.push(publicUrlData.publicUrl);
      }
    }

    if (duplicatedImages.length) {
      const { error: imageUpdateError } = await client
        .from("events")
        .update({
          cover_image_url: duplicatedImages[0],
          gallery_image_urls: duplicatedImages.slice(1),
          updated_at: new Date().toISOString(),
        })
        .eq("id", newEventId);

      if (imageUpdateError) {
        copyWarning = true;
      }
    }

    if (copyWarning) {
      window.alert(
        "活動副本已建立，但部分圖片未能複製。請進入副本重新檢查或上載圖片。",
      );
    }

    router.push(`/merchant/events/${newEventId}/edit`);
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-[1500px] px-4 py-16">
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-2xl">
              親
            </div>
            <p className="font-bold text-slate-700">正在讀取商戶 Dashboard...</p>
          </div>
        </div>
      </main>
    );
  }

  if (!merchant) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-4xl px-4 py-16">
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 shadow-sm">
            <p className="text-sm font-black text-amber-700">
              Merchant Dashboard
            </p>
            <h1 className="mt-2 text-2xl font-black text-slate-950">
              尚未連接商戶帳戶
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-700">
              {message || "請先登入或完成商戶免費登記。"}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/merchant/login"
                className="rounded-full bg-slate-950 px-5 py-3 text-sm font-black text-white"
              >
                商戶登入
              </Link>
              <Link
                href="/merchant/complete-registration"
                className="rounded-full bg-purple-700 px-5 py-3 text-sm font-black text-white"
              >
                完成商戶登記
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (safeText(merchant.status, "pending") !== "approved") {
    const status = safeText(merchant.status, "pending");
    const statusCopy =
      status === "rejected"
        ? "商戶申請暫未獲批。請按平台通知修改資料後再聯絡 HK Family Fun。"
        : status === "suspended"
          ? "商戶帳戶目前已暫停，活動建立及修改功能暫時停用。"
          : "商戶申請正在審批中。獲批後即可建立、修改及提交活動。";

    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-4xl px-4 py-16">
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 shadow-sm">
            <p className="text-sm font-black text-amber-700">
              HK Family Fun Merchant Portal
            </p>
            <h1 className="mt-2 text-2xl font-black text-slate-950">
              商戶帳戶尚未啟用
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-700">
              {statusCopy}
            </p>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              商戶：{safeText(merchant.business_name, "未命名商戶")} · 狀態：
              {status}
            </p>
            {status === "rejected" && merchant.rejection_reason ? (
              <div className="mt-4 rounded-2xl border border-rose-200 bg-white px-4 py-3 text-sm font-bold text-rose-800">
                平台備註：{merchant.rejection_reason}
              </div>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/merchant/profile"
                className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                商戶資料
              </Link>
              <button
                type="button"
                onClick={loadDashboard}
                className="rounded-full bg-purple-700 px-5 py-3 text-sm font-black text-white"
              >
                重新整理狀態
              </button>
              <Link
                href="/events"
                className="rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700"
              >
                查看公開活動
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-[1500px] px-4 py-7">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="text-sm font-bold text-purple-700">
                Merchant Portal · 活動管理中心
              </p>
              <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
                商戶 Dashboard
              </h1>
              <p className="mt-3 max-w-5xl text-sm leading-6 text-slate-600">
                一般活動資料上載、提交審批及正常公開 Listing 不收費。你亦可在同一 Portal 管理草稿、審批狀態、圖片、地點及報名 CTA；只有額外 Banner / Featured / Sponsored 曝光服務才收費。
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link href="/merchant/claim-photos" className="rounded-full border border-fuchsia-200 bg-fuchsia-50 px-5 py-2 text-sm font-bold text-fuchsia-800 hover:bg-fuchsia-100">認領活動・上載圖片</Link>
              <button
                type="button"
                onClick={loadDashboard}
                className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                重新整理
              </button>
              <button
                type="button"
                onClick={createBlankEvent}
                disabled={busyId === "new"}
                className="rounded-full bg-slate-950 px-5 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                手動新增活動
              </button>
              <Link
                href="/merchant/notifications"
                className="rounded-full border border-purple-200 bg-purple-50 px-5 py-2 text-sm font-bold text-purple-800 hover:bg-purple-100"
              >
                🔔 商戶通知
              </Link>
              {needsCurrentTerms ? (
                <a
                  href="#merchant-terms-update"
                  className="rounded-full border border-amber-200 bg-amber-50 px-5 py-2 text-sm font-bold text-amber-900 hover:bg-amber-100"
                >
                  先接受新版條款再用付費推廣
                </a>
              ) : (
                <Link
                  href="/merchant/advertising"
                  className="rounded-full border border-amber-200 bg-amber-50 px-5 py-2 text-sm font-bold text-amber-900 hover:bg-amber-100"
                >
                  付費廣告 / Featured
                </Link>
              )}
              <Link
                href="/merchant/events/import"
                className="rounded-full bg-purple-700 px-5 py-2 text-sm font-bold text-white hover:bg-purple-800"
              >
                智能網址匯入
              </Link>
            </div>
          </div>

          <div className="mt-5 grid gap-4 xl:grid-cols-[1fr_420px]">
            <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-xs font-black text-emerald-700">
                    商戶帳戶已連接
                  </p>
                  <h2 className="mt-1 text-xl font-black text-slate-950">
                    {safeText(merchant.business_name, "未命名商戶")}
                  </h2>
                  <p className="mt-1 text-sm text-emerald-800">
                    狀態：{safeText(merchant.status, "未確認")} · Email：
                    {safeText(merchant.contact_email, "未填寫")}
                  </p>
                </div>

                <div className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-700">
                  平均完整度：{averageScore}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-4">
              <MiniStat label="全部" value={counts.all} />
              <MiniStat label="草稿" value={counts.draft} />
              <MiniStat label="審批中" value={counts.review} />
              <MiniStat label="已批准" value={counts.approved} />
              <MiniStat label="已發布" value={counts.published} />
              <MiniStat label="已拒絕" value={counts.rejected} />
              <MiniStat label="已封存" value={counts.archived} />
            </div>
          </div>
        </div>
      </section>

      {needsCurrentTerms ? (
        <section
          id="merchant-terms-update"
          className="mx-auto max-w-[1500px] px-4 pt-6"
        >
          <div className="rounded-3xl border border-amber-300 bg-amber-50 p-5 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-4xl">
                <p className="text-xs font-black uppercase tracking-[0.14em] text-amber-800">
                  Merchant Terms Update
                </p>
                <h2 className="mt-2 text-xl font-black text-slate-950">
                  付費推廣前，請接受最新 Merchant Terms 及 Privacy Policy
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  一般活動 Listing 仍然免費，你可以繼續管理及提交活動。由於 HK Family Fun
                  已將正常活動刊登同 Banner / Featured / Sponsored 付費推廣正式分開，
                  使用任何付費推廣前需要確認目前 Merchant Terms（{CURRENT_MERCHANT_TERMS_VERSION}）
                  及 Privacy Policy（{CURRENT_PRIVACY_VERSION}）。
                </p>
                <label className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-white p-4 text-sm font-semibold leading-6 text-slate-800">
                  <input
                    type="checkbox"
                    checked={acceptedUpdatedTerms}
                    onChange={(event) => setAcceptedUpdatedTerms(event.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    我已閱讀並同意
                    <Link
                      href="/merchant-terms"
                      target="_blank"
                      className="mx-1 font-black text-purple-700 underline underline-offset-2"
                    >
                      HK Family Fun Merchant Terms
                    </Link>
                    及
                    <Link
                      href="/privacy"
                      target="_blank"
                      className="mx-1 font-black text-purple-700 underline underline-offset-2"
                    >
                      Privacy Policy
                    </Link>
                    目前版本。
                  </span>
                </label>
              </div>

              <button
                type="button"
                disabled={!acceptedUpdatedTerms || acceptingTerms}
                onClick={() => void acceptCurrentTerms()}
                className="rounded-full bg-slate-950 px-5 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {acceptingTerms ? "保存中…" : "接受最新條款及私隱政策"}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <section className="mx-auto grid max-w-[1500px] gap-6 px-4 py-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜尋活動名稱、地區、收費、CTA..."
                className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 xl:max-w-xl"
              />

              <div className="flex flex-wrap gap-2">
                {FILTERS.map((filter) => (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => setActiveFilter(filter.key)}
                    className={[
                      "rounded-full border px-4 py-2 text-xs font-bold transition",
                      activeFilter === filter.key
                        ? "border-purple-700 bg-purple-700 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                    ].join(" ")}
                  >
                    {filter.label}
                    <span className="ml-1 opacity-80">
                      {counts[filter.key]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {message ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
              {message}
            </div>
          ) : null}

          <div className="rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-black text-slate-950">
                  我的活動
                  <span className="ml-2 text-sm font-semibold text-slate-500">
                    {filteredEvents.length} / {events.length}
                  </span>
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  圖片、日期、地點、收費、CTA 及 Google Map 會影響完整度。
                </p>
              </div>

              <button
                type="button"
                onClick={createBlankEvent}
                disabled={busyId === "new"}
                className="rounded-full bg-slate-950 px-4 py-2 text-center text-xs font-black text-white hover:bg-slate-800 disabled:opacity-50"
              >
                手動新增活動
              </button>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="p-10 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-purple-50 text-2xl">
                  📅
                </div>
                <h3 className="mt-4 text-xl font-black text-slate-950">
                  暫時未有活動
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  你可以手動建立空白草稿，或使用官方活動網址智能匯入後再補充圖片及資料。
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={createBlankEvent}
                    disabled={busyId === "new"}
                    className="rounded-full bg-slate-950 px-5 py-3 text-sm font-black text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    手動新增活動
                  </button>
                  <Link
                    href="/merchant/events/import"
                    className="rounded-full bg-purple-700 px-5 py-3 text-sm font-black text-white hover:bg-purple-800"
                  >
                    智能網址匯入
                  </Link>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    busy={busyId === event.id}
                    onSubmit={() => updateStatus(event.id, "submitted")}
                    onDelete={() => deleteEditableEvent(event)}
                    onDuplicate={() => duplicateEvent(event)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-3xl border border-purple-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-black text-purple-700">快捷操作</p>
            <div className="mt-4 grid gap-2">
              <button
                type="button"
                onClick={createBlankEvent}
                disabled={busyId === "new"}
                className="rounded-2xl bg-slate-950 px-4 py-3 text-center text-sm font-black text-white hover:bg-slate-800 disabled:opacity-50"
              >
                手動新增活動
              </button>
              <Link
                href="/merchant/events/import"
                className="rounded-2xl bg-purple-700 px-4 py-3 text-center text-sm font-black text-white hover:bg-purple-800"
              >
                智能網址匯入
              </Link>
              <Link
                href="/merchant/advertising"
                className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm font-black text-amber-900 hover:bg-amber-100"
              >
                付費廣告 / Featured
              </Link>
              <button
                type="button"
                onClick={loadDashboard}
                className="rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-700 hover:bg-slate-50"
              >
                重新整理列表
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
            <p className="text-sm font-black text-emerald-800">收費規則</p>
            <p className="mt-3 text-sm font-bold leading-6 text-slate-800">
              一般活動 Listing：免費
            </p>
            <p className="mt-1 text-sm leading-6 text-slate-700">
              Banner / Featured / Sponsored：付費
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              Sell with Family Fun 票務會在平台有足夠流量及商戶後才啟用；現階段報名付款仍由主辦方處理。
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-black text-purple-700">商戶流程</p>
            <div className="mt-4 space-y-2">
              <GuideStep number="1" title="建立草稿" text="手動新增，或用官方活動網址智能匯入。" />
              <GuideStep number="2" title="補齊資料" text="日期、地點、收費、CTA。" />
              <GuideStep number="3" title="Preview" text="檢查家長見到的效果。" />
              <GuideStep number="4" title="提交審批" text="通過後才會公開。" />
            </div>
          </div>

          <div className="rounded-3xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-900">
            <p className="font-black">提示</p>
            <ul className="mt-3 list-disc space-y-2 pl-5 leading-6">
              <li>活動圖建議使用橫圖，家長 card 會更清楚。</li>
              <li>只放 quota 時，不應混入價錢欄。</li>
              <li>CTA 要清楚分辨官方網站、Google Form、WhatsApp 或無需報名。</li>
            </ul>
          </div>
        </aside>
      </section>
    </main>
  );
}

function EventCard({
  event,
  busy,
  onSubmit,
  onDelete,
  onDuplicate,
}: {
  event: EventRecord;
  busy: boolean;
  onSubmit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const group = statusGroup(event.status);
  const score = readyScore(event);
  const missing = missingItems(event);
  const published = group === "published";
  const canSubmitForReview = canSubmit(event);

  return (
    <div className="grid gap-5 p-5 transition hover:bg-slate-50 2xl:grid-cols-[360px_1fr_210px]">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="aspect-video w-full bg-slate-50">
          {event.cover_image_url ? (
            <div className="flex h-full w-full items-center justify-center p-2">
              <img
                src={event.cover_image_url}
                alt={titleOf(event)}
                className="max-h-full max-w-full rounded-2xl object-contain"
              />
            </div>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-purple-50 to-pink-50 text-5xl">
              親
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-white px-3 py-2 text-xs font-bold text-slate-500">
          <span>圖片 {imageCount(event)} 張</span>
          <span>{categoryOf(event)}</span>
        </div>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={event.status} />
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-black text-blue-700">
            完整度 {score}%
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
            {categoryOf(event)}
          </span>
        </div>

        <h3 className="mt-3 text-xl font-black leading-snug text-slate-950">
          {titleOf(event)}
        </h3>

        <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
          {safeText(
            event.short_description_tc || event.description_tc,
            "未有活動簡介"
          )}
        </p>

        <div className="mt-4 grid gap-2 text-xs text-slate-600 sm:grid-cols-2 xl:grid-cols-4">
          <MiniInfo label="日期" value={dateOf(event)} />
          <MiniInfo label="時間" value={timeOf(event)} />
          <MiniInfo label="地點" value={locationOf(event)} />
          <MiniInfo label="收費" value={priceOf(event)} />
        </div>

        <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
          <MiniInfo label="CTA" value={ctaOf(event)} />
          <MiniInfo
            label="Google Map"
            value={
              hasValue(event.google_map_url) || hasValue(event.google_map_embed_url)
                ? "已準備"
                : "未填寫"
            }
          />
        </div>

        {missing.length ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
            <span className="font-black">建議補充：</span>
            {missing.join("、")}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
            資料完整，可提交或已適合公開展示。
          </div>
        )}
      </div>

      <div className="flex flex-col justify-between gap-3">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-500">完整度</span>
            <span className="font-black text-slate-950">{score}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white">
            <div
              className={[
                "h-full rounded-full",
                score >= 80
                  ? "bg-emerald-500"
                  : score >= 60
                  ? "bg-amber-500"
                  : "bg-rose-500",
              ].join(" ")}
              style={{ width: `${score}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link
            href={`/merchant/events/${event.id}/preview`}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-center text-xs font-black text-slate-700 hover:bg-slate-50"
          >
            Preview
          </Link>

          <Link
            href={`/merchant/events/${event.id}/edit`}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-center text-xs font-black text-slate-700 hover:bg-slate-50"
          >
            編輯
          </Link>

          {published ? (
            <Link
              href={`/events/${event.id}`}
              className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-center text-xs font-black text-emerald-700 hover:bg-emerald-100"
            >
              公開頁
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-black text-slate-400"
            >
              未公開
            </button>
          )}

          <button
            type="button"
            onClick={onDuplicate}
            disabled={busy}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            複製
          </button>
        </div>

        <div className="grid gap-2">
          {group === "draft" ? (
            <button
              type="button"
              onClick={onSubmit}
              disabled={busy || !canSubmitForReview}
              className="rounded-xl bg-purple-700 px-3 py-2 text-xs font-black text-white hover:bg-purple-800 disabled:bg-slate-300"
            >
              提交審批
            </button>
          ) : null}

          {group === "draft" || group === "rejected" ? (
            <button
              type="button"
              onClick={onDelete}
              disabled={busy}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-black text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              永久刪除
            </button>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold leading-5 text-slate-500">
              {group === "published"
                ? "已發布活動如需下架，請聯絡 HK Family Fun Admin。"
                : group === "review"
                  ? "活動審批期間不可修改或刪除。"
                  : "已封存活動由 Admin 管理。"}
            </p>
          )}

          {group === "draft" && !canSubmitForReview ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-700">
              資料完整度未夠，請先補齊重點資料。
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-3">
      <p className="text-xs font-black text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-black text-slate-950">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status?: string | null }) {
  return (
    <span
      className={[
        "inline-flex rounded-full border px-3 py-1 text-xs font-black",
        statusBadgeClass(status),
      ].join(" ")}
    >
      {statusLabel(status)}
    </span>
  );
}

function MiniInfo({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <p className="font-bold text-slate-400">{label}</p>
      <p className="mt-1 truncate font-bold text-slate-700">{value}</p>
    </div>
  );
}

function GuideStep({
  number,
  title,
  text,
}: {
  number: string;
  title: string;
  text: string;
}) {
  return (
    <div className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-purple-700 text-xs font-black text-white">
        {number}
      </div>
      <div>
        <p className="text-sm font-black text-slate-950">{title}</p>
        <p className="mt-1 text-xs leading-5 text-slate-600">{text}</p>
      </div>
    </div>
  );
}