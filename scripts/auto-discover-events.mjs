"use strict";

import crypto from "node:crypto";
import fs from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { resolveApprovalRecipient } from "./approval-recipient.mjs";
import { eventImageCandidate } from "../lib/events/cover-gate.ts";

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  "https://uiyrbqqvgnfhfdhedmav.supabase.co";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const RESEND_API_KEY = process.env.RESEND_API_KEY || "";
const APPROVAL_EMAIL =
  process.env.APPROVAL_EMAIL || "info@hkfamilyfun.com";
const SITE_URL =
  process.env.SITE_URL || "https://hkfamilyfun-v2.vercel.app";
const MAX_NEW_EVENTS = Number(process.env.MAX_NEW_EVENTS || "10");
const DRY_RUN = String(process.env.DISCOVERY_DRY_RUN || "false").toLowerCase() === "true";
const APPROVAL_ACTION_SECRET =
  process.env.APPROVAL_ACTION_SECRET || SERVICE_KEY;
const APPROVAL_ACTION_TTL_HOURS = Number(
  process.env.APPROVAL_ACTION_TTL_HOURS || "168",
);

if (!SERVICE_KEY) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is required");
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function cleanText(value = "") {
  return String(value)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function absoluteUrl(value, baseUrl) {
  try {
    return new URL(String(value || "").trim(), baseUrl).toString();
  } catch {
    return "";
  }
}

function normalizeUrl(value) {
  try {
    const url = new URL(value);
    url.hash = "";
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(
      (key) => url.searchParams.delete(key),
    );
    return url.toString();
  } catch {
    return value;
  }
}

function fingerprint(value) {
  return crypto
    .createHash("sha256")
    .update(normalizeUrl(value))
    .digest("hex");
}

function getMeta(html, names) {
  for (const name of names) {
    const p1 = new RegExp(
      '<meta[^>]+(?:property|name)=["\\\']' +
        name +
        '["\\\'][^>]+content=["\\\']([^"\\\']*)["\\\'][^>]*>',
      "i",
    );
    const p2 = new RegExp(
      '<meta[^>]+content=["\\\']([^"\\\']*)["\\\'][^>]+(?:property|name)=["\\\']' +
        name +
        '["\\\'][^>]*>',
      "i",
    );
    const match = html.match(p1) || html.match(p2);
    if (match?.[1]) return cleanText(match[1]);
  }

  return "";
}

function getTitle(html) {
  return (
    getMeta(html, ["og:title", "twitter:title"]) ||
    cleanText(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "")
  );
}

function getDescription(html) {
  return getMeta(html, [
    "og:description",
    "twitter:description",
    "description",
  ]);
}

function getImage(html, baseUrl) {
  const value = getMeta(html, [
    "og:image",
    "twitter:image",
    "twitter:image:src",
  ]);
  return value ? absoluteUrl(value, baseUrl) : "";
}

function extractJsonLd(html) {
  const matches = Array.from(
    html.matchAll(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
    ),
  );

  const values = [];

  for (const match of matches) {
    try {
      const parsed = JSON.parse(match[1]);
      if (Array.isArray(parsed)) values.push(...parsed);
      else if (Array.isArray(parsed?.["@graph"])) {
        values.push(...parsed["@graph"]);
      } else values.push(parsed);
    } catch {
      // Ignore invalid JSON-LD.
    }
  }

  return values;
}

function findEventJsonLd(items) {
  return items.find((item) => {
    const type = item?.["@type"];
    if (Array.isArray(type)) {
      return type.some((entry) =>
        String(entry).toLowerCase().includes("event"),
      );
    }
    return String(type || "").toLowerCase().includes("event");
  });
}

function dateOnly(value) {
  const text = String(value || "").trim();
  const iso = text.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];

  const match = text.match(
    /(\d{4})[/.年-](\d{1,2})[/.月-](\d{1,2})/,
  );
  if (!match) return "";

  return (
    match[1] +
    "-" +
    match[2].padStart(2, "0") +
    "-" +
    match[3].padStart(2, "0")
  );
}

function timeOnly(value) {
  const match = String(value || "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return "";
  return match[1].padStart(2, "0") + ":" + match[2];
}

function hkToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function extractLabelValue(text, label, nextLabels = []) {
  const escapeRegex = (value) =>
    String(value).replace(/[.*+?^$()|[\]\\]/g, (match) => "\\" + match);

  const escapedLabel = escapeRegex(label);
  const nextPattern = nextLabels.length
    ? "(?=\\s*(?:" + nextLabels.map(escapeRegex).join("|") + ")\\s*[:：])"
    : "$";

  const regex = new RegExp(
    escapedLabel + "\\s*[:：]\\s*(.*?)\\s*" + nextPattern,
    "i",
  );

  return String(text || "").match(regex)?.[1]?.trim() || "";
}

function chineseDateRange(value) {
  const matches = Array.from(
    String(value || "").matchAll(/(\d{4})年(\d{1,2})月(\d{1,2})日/g),
  ).map((match) =>
    [
      match[1],
      match[2].padStart(2, "0"),
      match[3].padStart(2, "0"),
    ].join("-"),
  );

  if (!matches.length) {
    const fallback = dateOnly(value);
    return { startDate: fallback, endDate: fallback };
  }

  return {
    startDate: matches[0],
    endDate: matches[matches.length - 1] || matches[0],
  };
}

function chineseClockTo24(period, hourText, minuteText) {
  let hour = Number(hourText);
  const minute = Number(minuteText || "0");

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return "";

  const marker = String(period || "").trim();

  if ((marker === "下午" || marker === "晚上") && hour < 12) hour += 12;
  if (marker === "上午" && hour === 12) hour = 0;
  if (marker === "中午" && hour < 11) hour += 12;

  if (hour > 23 || minute > 59) return "";

  return String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
}

function chineseTimeRange(value) {
  const matches = Array.from(
    String(value || "").matchAll(
      /(上午|下午|中午|晚上)?\s*(\d{1,2})時(?:([0-5]?\d)分)?/g,
    ),
  );

  if (!matches.length) {
    return {
      startTime: timeOnly(value) || null,
      endTime: null,
    };
  }

  const first = matches[0];
  const last = matches[matches.length - 1];

  return {
    startTime: chineseClockTo24(first[1], first[2], first[3]) || null,
    endTime:
      matches.length > 1
        ? chineseClockTo24(last[1], last[2], last[3]) || null
        : null,
  };
}

function isHkplEventDetail(url) {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "www.hkpl.gov.hk" &&
      parsed.pathname.includes("/tc/extension-activities/event-detail/")
    );
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isGenericHongKongLocation(event) {
  const value = [event.venue_name, event.address].filter(Boolean).join(" ");
  return /全香港|全港|不同活動地點|不同義工|各有不同|以個別活動/.test(value);
}

async function landsdLocationSearch(query) {
  const url =
    "https://www.map.gov.hk/gs/api/v1.0.0/locationSearch?q=" +
    encodeURIComponent(query);

  const response = await fetch(url, {
    headers: {
      "user-agent":
        "HKFamilyFunDiscoveryBot/1.0 (+https://hkfamilyfun.com; info@hkfamilyfun.com)",
      accept: "application/json",
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) return [];

  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

async function hkGridToWgs84(x, y) {
  const url =
    "https://www.geodetic.gov.hk/transform/v2/?inSys=hkgrid&outSys=wgsgeog&e=" +
    encodeURIComponent(x) +
    "&n=" +
    encodeURIComponent(y);

  const response = await fetch(url, {
    headers: {
      "user-agent":
        "HKFamilyFunDiscoveryBot/1.0 (+https://hkfamilyfun.com; info@hkfamilyfun.com)",
      accept: "application/json",
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) return null;

  const data = await response.json();
  const latitude = Number(data?.wgsLat);
  const longitude = Number(data?.wgsLong);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  return { latitude, longitude };
}

function chooseLandsdResult(rows, query) {
  if (!rows.length) return null;

  const q = String(query || "").trim().toLowerCase();

  const exactish = rows.find((row) => {
    const name = String(row.nameZH || row.nameEN || "").trim().toLowerCase();
    const address = String(row.addressZH || row.addressEN || "").trim().toLowerCase();

    return (
      (name && (q.includes(name) || name.includes(q))) ||
      (address && q.length > 4 && (q.includes(address) || address.includes(q)))
    );
  });

  return exactish || rows[0];
}

async function geocodeHongKong(event) {
  if (isGenericHongKongLocation(event)) {
    return {
      ...event,
      district: event.district || "全港",
    };
  }

  const queries = [
    event.address,
    event.venue_name,
    [event.venue_name, event.address].filter(Boolean).join(" "),
  ]
    .map((value) => String(value || "").trim())
    .filter(Boolean);

  for (const query of [...new Set(queries)]) {
    try {
      const rows = await landsdLocationSearch(query);
      const match = chooseLandsdResult(rows, query);

      if (!match) {
        await sleep(1300);
        continue;
      }

      const x = Number(match.x);
      const y = Number(match.y);

      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        await sleep(1300);
        continue;
      }

      await sleep(1300);

      const wgs = await hkGridToWgs84(x, y);
      if (!wgs) {
        await sleep(1300);
        continue;
      }

      return {
        ...event,
        latitude: wgs.latitude,
        longitude: wgs.longitude,
        district:
          String(match.districtZH || "").trim() || event.district || null,
        geocoded_at: new Date().toISOString(),
        google_map_url:
          event.google_map_url ||
          "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(event.address || event.venue_name || query),
      };
    } catch {
      await sleep(1300);
    }
  }

  return event;
}

function looksFamilyRelevant(text) {
  const haystack = text.toLowerCase();
  const strongFamilyKeywords = [
    "親子",
    "兒童",
    "小朋友",
    "家庭",
    "幼兒",
    "寶寶",
    "孩子",
    "學童",
    "青少年",
    "kids",
    "kid ",
    "kid-",
    "family",
    "families",
    "children",
    "child ",
    "child-",
    "toddler",
    "baby",
    "youth",
  ];

  return strongFamilyKeywords.some((keyword) =>
    haystack.includes(keyword.toLowerCase()),
  );
}


function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function reviewSignature(eventId, expiresAt) {
  return crypto
    .createHmac("sha256", APPROVAL_ACTION_SECRET)
    .update(String(eventId) + "." + String(expiresAt))
    .digest("hex");
}

function secureReviewUrl(eventId) {
  const expiresAt =
    Math.floor(Date.now() / 1000) +
    Math.max(1, APPROVAL_ACTION_TTL_HOURS) * 60 * 60;
  const signature = reviewSignature(eventId, expiresAt);
  return (
    SITE_URL +
    "/event-review/" +
    encodeURIComponent(eventId) +
    "?expires=" +
    expiresAt +
    "&sig=" +
    signature
  );
}

function extractImageCandidates(html, baseUrl) {
  const candidates = [];
  const metaImage = getImage(html, baseUrl);
  if (metaImage) candidates.push(metaImage);

  for (const match of html.matchAll(
    /<img\s+[^>]*(?:src|data-src|data-original)=["']([^"']+)["'][^>]*>/gi,
  )) {
    const url = absoluteUrl(match[1], baseUrl);
    if (!url) continue;
    if (/logo|icon|sprite|avatar|pixel|tracking|spinner/i.test(url)) continue;
    candidates.push(url);
    if (candidates.length >= 12) break;
  }

  return [...new Set(candidates)];
}

function sourceSection(text, labels) {
  const compact = cleanText(text);
  for (const label of labels) {
    const escaped = label.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
    const match = compact.match(
      new RegExp(
        "(?:" + escaped + ")\\s*[:：]?\\s*(.{8,420}?)(?=\\s(?:日期|時間|地點|機構|主辦|報名|收費|費用|查詢|注意事項|備註|條款|取消|退款|惡劣天氣)\\s*[:：]|$)",
        "i",
      ),
    );
    if (match?.[1]) return cleanText(match[1]).slice(0, 420);
  }
  return "";
}

function buildFactualHighlights({
  startDate,
  endDate,
  startTime,
  endTime,
  venue,
  organizer,
  priceLabel,
}) {
  const items = [];
  if (startDate) {
    items.push(
      "日期：" +
        startDate +
        (endDate && endDate !== startDate ? " 至 " + endDate : ""),
    );
  }
  if (startTime) {
    items.push(
      "時間：" +
        startTime +
        (endTime ? "–" + endTime : ""),
    );
  }
  if (venue) items.push("地點：" + venue);
  if (priceLabel && priceLabel !== "收費待確認") {
    items.push("收費：" + priceLabel);
  }
  if (organizer) items.push("主辦：" + organizer);
  return items.join("\n");
}

function buildFallbackDescription(title, facts) {
  const detail = facts.filter(Boolean).join("；");
  if (!detail) return title;
  return title + "。活動資料：" + detail + "。";
}

function extractAgeInfo(text) {
  const compact = cleanText(text);
  const range = compact.match(/(?:適合|對象|年齡)?[^。；]{0,20}?(\d{1,2})\s*(?:至|到|-|–|—)\s*(\d{1,2})\s*歲/);
  if (range) {
    const min = Number(range[1]);
    const max = Number(range[2]);
    if (Number.isFinite(min) && Number.isFinite(max) && max >= min && max <= 18) {
      return {
        age_groups: [min + "–" + max + "歲"],
        age_min: min,
        age_max: max,
      };
    }
  }

  const plus = compact.match(/(?:適合|對象|年齡)?[^。；]{0,20}?(\d{1,2})\s*歲(?:或以上|以上|\+)/);
  if (plus) {
    const min = Number(plus[1]);
    if (Number.isFinite(min) && min <= 18) {
      return {
        age_groups: [min + "歲或以上"],
        age_min: min,
        age_max: null,
      };
    }
  }

  const under = compact.match(/(?:適合|對象|年齡)?[^。；]{0,20}?(\d{1,2})\s*歲(?:或以下|以下)/);
  if (under) {
    const max = Number(under[1]);
    if (Number.isFinite(max) && max <= 18) {
      return {
        age_groups: [max + "歲或以下"],
        age_min: 0,
        age_max: max,
      };
    }
  }

  return {
    age_groups: ["主辦方未註明"],
    age_min: null,
    age_max: null,
  };
}

function extractLinks(html, source) {
  const found = new Set();

  for (const match of html.matchAll(
    /<a\s+[^>]*href=["']([^"'#]+)["'][^>]*>/gi,
  )) {
    const url = absoluteUrl(match[1], source.url);
    if (!url) continue;

    try {
      const parsed = new URL(url);
      if (parsed.hostname !== source.host) continue;
      if (
        !source.pathIncludes.some((piece) =>
          parsed.pathname.includes(piece),
        )
      ) {
        continue;
      }
      found.add(normalizeUrl(url));
    } catch {
      // Ignore invalid links.
    }
  }

  return [...found];
}

async function fetchHtml(url) {
  const response = await fetch(url, {
    headers: {
      "user-agent":
        "HKFamilyFunDiscoveryBot/1.0 (+https://hkfamilyfun.com)",
      "accept-language": "zh-HK,zh;q=0.9,en;q=0.8",
      accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      String(response.status) + " " + response.statusText,
    );
  }

  const type = (
    response.headers.get("content-type") || ""
  ).toLowerCase();

  if (
    !type.includes("text/html") &&
    !type.includes("application/xhtml+xml")
  ) {
    throw new Error(
      "Unsupported content-type: " + (type || "unknown"),
    );
  }

  const text = await response.text();
  return text.slice(0, 3000000);
}

async function validateImageUrl(value) {
  if (!value) return "";

  try {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol)) return "";

    let response = await fetch(parsed.toString(), {
      method: "HEAD",
      headers: {
        "user-agent":
          "HKFamilyFunDiscoveryBot/1.0 (+https://hkfamilyfun.com; info@hkfamilyfun.com)",
        accept: "image/*,*/*;q=0.5",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });

    let contentType = (
      response.headers.get("content-type") || ""
    ).toLowerCase();

    if (response.ok && contentType.startsWith("image/")) {
      return response.url || parsed.toString();
    }

    response = await fetch(parsed.toString(), {
      method: "GET",
      headers: {
        "user-agent":
          "HKFamilyFunDiscoveryBot/1.0 (+https://hkfamilyfun.com; info@hkfamilyfun.com)",
        accept: "image/*,*/*;q=0.5",
        Range: "bytes=0-1024",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });

    contentType = (
      response.headers.get("content-type") || ""
    ).toLowerCase();

    if (response.ok && contentType.startsWith("image/")) {
      try {
        await response.body?.cancel();
      } catch {
        // Ignore cancellation errors.
      }
      return response.url || parsed.toString();
    }
  } catch {
    // Invalid/unreachable image candidate: leave blank for Admin review.
  }

  return "";
}

async function extractEvent(url, sourceName) {
  const html = await fetchHtml(url);
  const jsonLd = findEventJsonLd(extractJsonLd(html));
  const fullPageText = cleanText(html);
  const hkplDetail = isHkplEventDetail(url);

  const rawTitle = cleanText(jsonLd?.name || getTitle(html));
  const title = hkplDetail
    ? rawTitle.replace(/^香港公共圖書館\s*[-–—]\s*/i, "").trim()
    : rawTitle;

  const hkplRemarks = hkplDetail
    ? extractLabelValue(fullPageText, "備註", ["查詢電話"])
    : "";

  let description = cleanText(
    hkplRemarks || jsonLd?.description || getDescription(html),
  );
  const pageText = fullPageText.slice(0, 25000);

  if (
    !looksFamilyRelevant(title + " " + description)
  ) {
    return { event: null, reason: "not_family" };
  }

  let startDate = "";
  let endDate = "";
  let parsedStartTime = null;
  let parsedEndTime = null;
  let hkplVenue = "";
  let hkplOrganizer = "";

  if (hkplDetail) {
    const dateValue = extractLabelValue(fullPageText, "日期", ["時間"]);
    const timeValue = extractLabelValue(fullPageText, "時間", ["地點"]);
    hkplVenue = extractLabelValue(
      fullPageText,
      "地點",
      ["機構", "備註", "查詢電話"],
    );
    hkplOrganizer = extractLabelValue(
      fullPageText,
      "機構",
      ["備註", "查詢電話"],
    );

    const parsedDates = chineseDateRange(dateValue);
    startDate = parsedDates.startDate;
    endDate = parsedDates.endDate || parsedDates.startDate;

    const parsedTimes = chineseTimeRange(timeValue);
    parsedStartTime = parsedTimes.startTime;
    parsedEndTime = parsedTimes.endTime;
  } else {
    startDate = dateOnly(
      jsonLd?.startDate || pageText,
    );
    endDate =
      dateOnly(
        jsonLd?.endDate || jsonLd?.startDate || pageText,
      ) || startDate;
  }

  if (!startDate) return { event: null, reason: "missing_date" };
  const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value + "T00:00:00Z")) && new Date(value + "T00:00:00Z").toISOString().slice(0,10) === value;
  if (!validDate(startDate) || (endDate && (!validDate(endDate) || endDate < startDate))) return { event: null, reason: "invalid_date" };
  const earliest = new Date(Date.parse(hkToday() + "T00:00:00Z") + 7 * 86400000).toISOString().slice(0,10);
  if (startDate < earliest) return { event: null, reason: "less_than_seven_days_notice" };
  if (/EventCancelled|EventPostponed/i.test(String(jsonLd?.eventStatus || ""))) return { event: null, reason: "cancelled_or_postponed" };
  if (endDate && endDate < hkToday()) {
    return { event: null, reason: "expired" };
  }

  const location = jsonLd?.location || {};
  const address =
    typeof location.address === "string"
      ? location.address
      : [
          location.address?.streetAddress,
          location.address?.addressLocality,
          location.address?.addressRegion,
        ]
          .filter(Boolean)
          .join(" ");

  const offers = Array.isArray(jsonLd?.offers)
    ? jsonLd.offers[0]
    : jsonLd?.offers || {};

  const imageValues = Array.isArray(jsonLd?.image) ? jsonLd.image : [jsonLd?.image];
  const imageCandidates = [...imageValues, ...extractImageCandidates(html, url)]
    .map((value) => eventImageCandidate(value, url)).filter(Boolean);

  let image = "";
  for (const candidate of [...new Set(imageCandidates)]) {
    if (
      hkplDetail &&
      /\/common\/(?:thematic|mainsite|tc\/common|en\/common)\/images\//i.test(
        candidate,
      )
    ) {
      continue;
    }
    image = await validateImageUrl(candidate);
    if (image) break;
  }

  const rawPrice = offers?.price;
  const offerPrice = (typeof rawPrice === "number" || (typeof rawPrice === "string" && rawPrice.trim())) ? Number(rawPrice) : NaN;
  const isFree =
    /免費|\bfree\b/i.test(
      String(offers?.price || "") + " " + title + " " + description,
    ) || offerPrice === 0;

  const organizerName = cleanText(
    hkplOrganizer || jsonLd?.organizer?.name || sourceName,
  );
  const venueName = cleanText(hkplVenue || location.name || "");
  const cleanedAddress = cleanText(hkplVenue || address);
  const priceLabel = isFree
    ? "免費"
    : offerPrice > 0
      ? "HK$" + offerPrice
      : "收費待確認";

  if (!description || description.length < 24) {
    description = buildFallbackDescription(title, [
      startDate
        ? "日期 " +
          startDate +
          (endDate && endDate !== startDate ? " 至 " + endDate : "")
        : "",
      venueName ? "地點 " + venueName : "",
      organizerName ? "主辦 " + organizerName : "",
      priceLabel !== "收費待確認" ? "收費 " + priceLabel : "",
    ]);
  }

  const extractedTerms = sourceSection(fullPageText, [
    "注意事項",
    "備註",
    "報名須知",
    "參加須知",
    "條款",
  ]);
  const extractedParentNote = sourceSection(fullPageText, [
    "對象",
    "適合年齡",
    "年齡",
    "參加資格",
  ]);
  const extractedSafetyNote = sourceSection(fullPageText, [
    "惡劣天氣",
    "安全",
    "颱風",
    "暴雨",
  ]);
  const extractedCancellation = sourceSection(fullPageText, [
    "取消",
    "退款",
    "退票",
  ]);
  const highlights = buildFactualHighlights({
    startDate,
    endDate,
    startTime: parsedStartTime || timeOnly(jsonLd?.startDate) || null,
    endTime: parsedEndTime || timeOnly(jsonLd?.endDate) || null,
    venue: venueName || cleanedAddress,
    organizer: organizerName,
    priceLabel,
  });
  const ageInfo = extractAgeInfo(fullPageText);

  return {
    event: {
    title_tc: title || "自動發現活動",
    title: title || "Auto-discovered event",
    short_description_tc: description.slice(0, 180),
    description_tc: description,
    start_date: startDate,
    end_date: endDate || startDate,
    start_time:
      parsedStartTime || timeOnly(jsonLd?.startDate) || null,
    end_time:
      parsedEndTime || timeOnly(jsonLd?.endDate) || null,
    venue_name: venueName,
    address: cleanedAddress,
    organizer_name: organizerName,
    cover_image_url: image,
    gallery_image_urls: [], // Avoid storing the cover twice; external image rights still require review.
    price_display_mode: isFree
      ? "free"
      : offerPrice > 0
        ? "fixed"
        : "unknown",
    price_label: priceLabel,
    min_price: offerPrice > 0 ? offerPrice : null,
    is_free: isFree,
    age_groups: ageInfo.age_groups,
    age_min: ageInfo.age_min,
    age_max: ageInfo.age_max,
    registration_url: absoluteUrl(
      String(offers?.url || jsonLd?.url || url),
      url,
    ),
    official_url: url,
    source_url: url,
    cta_type: "official",
    cta_label: "查看官方活動頁",
    highlights,
    terms: extractedTerms || hkplRemarks || null,
    remarks: hkplRemarks || extractedTerms || null,
    parent_note_tc: extractedParentNote || null,
    safety_note_tc: extractedSafetyNote || null,
    cancellation_policy_tc: extractedCancellation || null,
    source_type: "url",
    status: "draft",
    auto_imported_at: new Date().toISOString(),
    auto_import_note:
      "Automatically discovered from official source: " +
      sourceName +
      ". Requires Admin review before publishing.",
    source_fingerprint: fingerprint(url),
    updated_at: new Date().toISOString(),
    },
    reason: "accepted",
  };
}

async function sendApprovalEmail(events) {
  if (!events.length || !RESEND_API_KEY) return false;

  // The public support inbox has bounced real notifications. Until its mailbox
  // is repaired, use only the currently active Super Admin account for signed
  // one-click review links; do not hardcode private addresses into source.
  const approvalRecipient = await resolveApprovalRecipient(APPROVAL_EMAIL, async () => {
    const { data, error } = await supabase
      .from("admin_users")
      .select("email")
      .eq("role", "super_admin")
      .eq("status", "active");
    if (error) throw new Error("Unable to resolve active Admin notification recipient");
    return (data || []).map((record) => record.email);
  });

  const cards = events
    .map((event) => {
      const reviewUrl = secureReviewUrl(event.id);
      const image = event.cover_image_url
        ? '<img src="' +
          escapeHtml(event.cover_image_url) +
          '" alt="" style="width:100%;max-width:560px;height:auto;border-radius:14px;display:block;margin:12px 0" />'
        : "";
      const description = event.description_tc
        ? '<p style="margin:10px 0;line-height:1.6;color:#334155">' +
          escapeHtml(event.description_tc).slice(0, 900) +
          "</p>"
        : "";
      const highlights = event.highlights
        ? '<div style="margin:10px 0;padding:10px 12px;background:#f5f3ff;border-radius:10px;white-space:pre-line"><strong>亮點 / 重點資料</strong><br/>' +
          escapeHtml(event.highlights) +
          "</div>"
        : "";
      const notes = [event.terms, event.parent_note_tc, event.safety_note_tc]
        .filter(Boolean)
        .map((value) => escapeHtml(value))
        .join("<br/>");
      return (
        '<div style="margin:0 0 24px;padding:18px;border:1px solid #e2e8f0;border-radius:16px">' +
        '<div style="font-size:18px;font-weight:800;color:#0f172a">' +
        escapeHtml(event.title_tc || "未命名活動") +
        "</div>" +
        image +
        '<div style="margin:8px 0;color:#475569;line-height:1.7">' +
        "<strong>日期：</strong>" +
        escapeHtml(event.start_date || "待確認") +
        (event.end_date && event.end_date !== event.start_date
          ? " 至 " + escapeHtml(event.end_date)
          : "") +
        "<br/><strong>時間：</strong>" +
        escapeHtml(
          [event.start_time, event.end_time].filter(Boolean).join("–") ||
            "待確認",
        ) +
        "<br/><strong>地點：</strong>" +
        escapeHtml(event.venue_name || event.address || "待確認") +
        "<br/><strong>收費：</strong>" +
        escapeHtml(event.price_label || "待確認") +
        "<br/><strong>主辦：</strong>" +
        escapeHtml(event.organizer_name || "待確認") +
        "</div>" +
        description +
        highlights +
        (notes
          ? '<div style="margin:10px 0;padding:10px 12px;background:#fff7ed;border-radius:10px;line-height:1.6"><strong>注意事項</strong><br/>' +
            notes +
            "</div>"
          : "") +
        '<div style="margin-top:14px">' +
        '<a href="' +
        reviewUrl +
        '" style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;font-weight:800;padding:11px 16px;border-radius:10px;margin-right:8px">直接 Review / Approve（毋須登入）</a>' +
        '<a href="' +
        escapeHtml(event.source_url || "") +
        '" style="display:inline-block;color:#6d28d9;font-weight:700;padding:11px 4px">官方來源</a>' +
        "</div></div>"
      );
    })
    .join("");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key":
        "auto-discover-review-" +
        events.map((event) => event.id).join("-").slice(0, 180),
    },
    body: JSON.stringify({
      from: "HK Family Fun <no-reply@hkfamilyfun.com>",
      to: [approvalRecipient],
      reply_to: approvalRecipient,
      subject:
        "HK Family Fun：" + events.length + " 個新活動可直接 Review / Approve",
      html:
        "<h2>HK Family Fun 自動發現新活動</h2>" +
        "<p>活動已建立為 Draft。以下已盡量預填圖片、活動介紹、亮點及注意事項。你可直接由此電郵打開安全審批頁，毋須登入 Admin。</p>" +
        cards +
        '<p style="font-size:12px;color:#64748b">安全 Review 連結會在 ' +
        APPROVAL_ACTION_TTL_HOURS +
        " 小時後失效；活動在你批准發布前不會公開。</p>",
    }),
  });

  if (!response.ok) {
    throw new Error(
      "Resend email failed: " +
        response.status +
        " " +
        (await response.text()),
    );
  }

  return true;
}

async function createApprovalIssue(events) {
  if (!events.length) return false;

  const token = process.env.GITHUB_TOKEN || "";
  const repository = process.env.GITHUB_REPOSITORY || "";

  if (!token || !repository) return false;

  const body = [
    "## HK Family Fun 自動發現新活動",
    "",
    "以下活動已建立為 **Draft**，不會自動公開。請核對日期、時間、圖片、地點及報名資料後再發布。",
    "",
    ...events.map((event, index) =>
      [
        `${index + 1}. **${event.title_tc}**`,
        `   - 日期：${event.start_date || "待確認"}`,
        `   - 場地：${event.venue_name || "待確認"}`,
        `   - [Admin 審批](${SITE_URL}/admin/events/${event.id})`,
        `   - [官方來源](${event.source_url})`,
      ].join("\n"),
    ),
    "",
    `[前往 Admin 活動審批中心](${SITE_URL}/admin/events)`,
  ].join("\n");

  const response = await fetch(
    `https://api.github.com/repos/${repository}/issues`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        title: `HK Family Fun：${events.length} 個新活動等待審批`,
        body,
        assignees: ["familyfunhongkong-game"],
      }),
    },
  );

  if (!response.ok) {
    console.warn(
      "GitHub approval issue failed:",
      response.status,
      await response.text(),
    );
    return false;
  }

  return true;
}

async function main() {
  const sources = JSON.parse(
    await fs.readFile(
      new URL(
        "../config/event-sources.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );

  const discovered = [];
  const diagnostics = {
    sourceFailures: 0,
    candidateLinks: 0,
    duplicateDiscoveredUrl: 0,
    duplicateExistingUrl: 0,
    duplicateFingerprint: 0,
    duplicateCheckErrors: 0,
    notFamily: 0,
    missingDate: 0,
    expired: 0,
    extractionErrors: 0,
    accepted: 0,
    insertErrors: 0,
  };
  const perSource = {};

  for (const source of sources) {
    try {
      const html = await fetchHtml(source.url);
      const sourceLinks = extractLinks(html, source);
      perSource[source.name] = {
        candidateLinks: sourceLinks.length,
        failed: false,
      };

      for (const url of sourceLinks) {
        discovered.push({
          url,
          sourceName: source.name,
        });
      }
    } catch (error) {
      diagnostics.sourceFailures += 1;
      perSource[source.name] = {
        candidateLinks: 0,
        failed: true,
        error: String(error?.message || error).slice(0, 180),
      };
      console.warn(
        "Source failed:",
        source.name,
        error?.message || error,
      );
    }
  }

  const unique = [];
  const seen = new Set();

  diagnostics.candidateLinks = discovered.length;

  for (const item of discovered) {
    const key = normalizeUrl(item.url);
    if (seen.has(key)) {
      diagnostics.duplicateDiscoveredUrl += 1;
      continue;
    }
    seen.add(key);
    unique.push(item);
  }

  const inserted = [];
  const acceptedDryRun = [];

  const { data: existingRows, error: existingRowsError } = await supabase
    .from("events")
    .select("source_url,official_url,registration_url");

  if (existingRowsError) {
    throw new Error(
      "Unable to load existing event URLs: " + existingRowsError.message,
    );
  }

  const existingUrls = new Set();

  for (const row of existingRows || []) {
    for (const value of [
      row.source_url,
      row.official_url,
      row.registration_url,
    ]) {
      if (value) existingUrls.add(normalizeUrl(value));
    }
  }

  for (const item of unique) {
    if (inserted.length >= MAX_NEW_EVENTS) break;

    const normalizedCandidate = normalizeUrl(item.url);
    if (existingUrls.has(normalizedCandidate)) {
      diagnostics.duplicateExistingUrl += 1;
      continue;
    }

    const fp = fingerprint(item.url);

    const { data: existing, error: duplicateError } =
      await supabase
        .from("events")
        .select("id")
        .eq("source_fingerprint", fp)
        .maybeSingle();

    if (duplicateError) {
      diagnostics.duplicateCheckErrors += 1;
      console.warn(
        "Duplicate check failed:",
        item.url,
        duplicateError.message,
      );
      continue;
    }

    if (existing) {
      diagnostics.duplicateFingerprint += 1;
      continue;
    }

    try {
      const extraction = await extractEvent(
        item.url,
        item.sourceName,
      );

      if (!extraction.event) {
        if (extraction.reason === "not_family") diagnostics.notFamily += 1;
        if (extraction.reason === "missing_date") diagnostics.missingDate += 1;
        if (extraction.reason === "expired") diagnostics.expired += 1;
        continue;
      }

      diagnostics.accepted += 1;
      let event = extraction.event;

      if (DRY_RUN) {
        acceptedDryRun.push({
          title_tc: event.title_tc,
          start_date: event.start_date,
          end_date: event.end_date,
          venue_name: event.venue_name,
          source_url: event.source_url,
        });

        if (acceptedDryRun.length >= MAX_NEW_EVENTS) break;
        continue;
      }

      event = await geocodeHongKong(event);
      await sleep(1100);

      const { data, error } = await supabase
        .from("events")
        .insert(event)
        .select(
          "id,title_tc,description_tc,highlights,terms,parent_note_tc,safety_note_tc,start_date,end_date,start_time,end_time,venue_name,address,organizer_name,cover_image_url,price_label,source_url",
        )
        .single();

      if (error) {
        diagnostics.insertErrors += 1;
        console.warn(
          "Insert failed:",
          item.url,
          error.message,
        );
        continue;
      }

      inserted.push(data);
    } catch (error) {
      diagnostics.extractionErrors += 1;
      console.warn(
        "Event extraction failed:",
        item.url,
        error?.message || error,
      );
    }
  }

  let emailSent = false;

  if (!DRY_RUN) {
    try {
      emailSent = await sendApprovalEmail(inserted);
    } catch (error) {
      console.warn("Approval email failed:", error?.message || error);
    }
  }

  const issueCreated = DRY_RUN ? false : await createApprovalIssue(inserted);

  console.log(
    JSON.stringify(
      {
        sources: sources.length,
        candidateLinks: unique.length,
        dryRun: DRY_RUN,
        diagnostics,
        perSource,
        inserted: inserted.length,
        insertedEvents: inserted,
        acceptedDryRun,
        emailSent,
        issueCreated,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
