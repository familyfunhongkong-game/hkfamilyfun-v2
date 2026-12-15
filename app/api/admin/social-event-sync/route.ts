import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { normalizeProgrammeIdentity } from "@/lib/events/normalize-programme-identity";

export const runtime = "nodejs";

const clean = (value: unknown) => String(value ?? "").trim();
const validDate = (value: string) =>
  /^20\d{2}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value + "T00:00:00Z")) &&
  new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;

function hkToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (key: string) => parts.find((part) => part.type === key)?.value ?? "";
  return get("year") + "-" + get("month") + "-" + get("day");
}

function safeUrl(value: string, hosts?: string[]) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (hosts && !hosts.some((host) => url.hostname === host || url.hostname.endsWith("." + host))) return null;
    return url.href;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const admin = await requireAdmin(token);
  if (!admin.ok) return NextResponse.json({ error: admin.error }, { status: admin.status });

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const title = clean(body.title_tc);
  const start = clean(body.start_date);
  const end = clean(body.end_date) || start;
  const socialUrl = safeUrl(clean(body.social_url), ["facebook.com", "fb.com", "instagram.com", "threads.net", "threads.com"]);
  const officialUrl = safeUrl(clean(body.official_url));
  const bookingUrl = safeUrl(clean(body.registration_url));
  const coverUrl = safeUrl(clean(body.cover_image_url));
  const district = clean(body.district);
  const organizer = clean(body.organizer_name);

  if (!socialUrl || !title || title.length > 300 || !validDate(start) || !validDate(end) || end < start) {
    return NextResponse.json({ error: "需要有效 FB/IG/Threads 帖文網址、活動名稱及正確開始／結束日期。" }, { status: 400 });
  }
  if (end < hkToday()) return NextResponse.json({ error: "已過期活動不會建立新草稿。" }, { status: 409 });
  if (clean(body.official_url) && !officialUrl || clean(body.registration_url) && !bookingUrl || clean(body.cover_image_url) && !coverUrl) {
    return NextResponse.json({ error: "官方網址、報名網址及圖片必須使用有效 HTTPS 網址。" }, { status: 400 });
  }

  // Exact post URL is an idempotency key. A normalized title/date check also
  // avoids creating another card for an already published event.
  const bySource = await admin.client.from("events")
    .select("id,title_tc,start_date,status,source_url")
    .eq("source_url", socialUrl).limit(5);
  if (bySource.error) return NextResponse.json({ error: bySource.error.message }, { status: 500 });
  if (bySource.data?.length) {
    return NextResponse.json({ ok: true, already_exists: true, match_type: "social_url", matches: bySource.data });
  }

  // Perform a bounded scan of active programme candidates. An exact ILIKE
  // prefilter misses spacing/Unicode variants, and LIMIT 50 can hide a valid
  // match behind many dated sessions. Current catalogue size is small, but
  // fail closed if the safety cap is reached rather than creating duplicates.
  const candidateRows: Array<{
    id: string;
    title_tc: string | null;
    start_date: string | null;
    end_date: string | null;
    status: string | null;
    organizer_name: string | null;
    district: string | null;
  }> = [];
  const activeStatuses = ["draft", "submitted", "approved", "published", "postponed"];
  const today = hkToday();
  const maxCandidates = 5000;
  for (let from = 0; from < maxCandidates; from += 500) {
    const response = await admin.client.from("events")
      .select("id,title_tc,start_date,end_date,status,organizer_name,district")
      .in("status", activeStatuses)
      .order("id").range(from, from + 499);
    if (response.error || !response.data) {
      return NextResponse.json({ error: "未能核對現有活動，請勿重覆匯入。" }, { status: 503 });
    }
    candidateRows.push(...response.data);
    if (response.data.length < 500) break;
    if (from + 500 >= maxCandidates) {
      return NextResponse.json({ error: "活動資料超出安全核對上限，請先使用 Admin 搜尋。" }, { status: 503 });
    }
  }
  const matches = candidateRows.filter((event) => {
    if ((event.end_date || event.start_date || "") < today) return false;
    if (normalizeProgrammeIdentity(event.title_tc) !== normalizeProgrammeIdentity(title)) return false;
    const sameOrganizer = Boolean(organizer && event.organizer_name &&
      normalizeProgrammeIdentity(event.organizer_name) === normalizeProgrammeIdentity(organizer));
    const sameDate = event.start_date === start;
    // A different known organizer is NOT the same programme, even on one day.
    if (organizer && event.organizer_name) return sameOrganizer;
    return sameDate;
  });
  if (matches.length) {
    return NextResponse.json({ ok: true, already_exists: true, match_type: "programme_name_organizer_or_date", matches });
  }

  const record = {
    title_tc: title,
    short_description_tc: clean(body.short_description_tc).slice(0, 1000) || null,
    start_date: start, end_date: end,
    venue_name: clean(body.venue_name) || null,
    district: district || null,
    organizer_name: organizer || null,
    price_label: clean(body.price_label) || null,
    registration_url: bookingUrl,
    official_url: officialUrl,
    source_url: socialUrl,
    cover_image_url: coverUrl,
    source_type: "manual",
    status: "draft",
  };
  const created = await admin.client.from("events").insert(record).select("id,status").single();
  if (created.error || !created.data) {
    return NextResponse.json({ error: created.error?.message || "Unable to create draft" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, already_exists: false, event_id: created.data.id, status: "draft", needs_admin_approval: true });
}
