"use client";

import type {
  ChangeEvent,
  DragEvent,
  PointerEvent,
  ReactNode,
  WheelEvent,
} from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { evaluateEventReadiness } from "@/lib/events/readiness";
import { CALENDAR_EVENT_ICONS, getCalendarEventIcon } from "@/lib/events/calendar-icons";

type EventRecord = {
  id: string;
  merchant_id?: string | null;
  title_tc?: string | null;
  title_sc?: string | null;
  title_en?: string | null;
  title?: string | null;
  short_description_tc?: string | null;
  short_description_sc?: string | null;
  short_description_en?: string | null;
  description_tc?: string | null;
  description_sc?: string | null;
  description_en?: string | null;
  highlights?: string | null;
  highlights_sc?: string | null;
  highlights_en?: string | null;
  terms?: string | null;
  terms_sc?: string | null;
  terms_en?: string | null;
  parent_note_tc?: string | null;
  parent_note_sc?: string | null;
  parent_note_en?: string | null;
  safety_note_tc?: string | null;
  safety_note_sc?: string | null;
  safety_note_en?: string | null;
  cancellation_policy_tc?: string | null;
  cancellation_policy_sc?: string | null;
  cancellation_policy_en?: string | null;
  remarks?: string | null;
  tags?: unknown;
  category?: unknown;
  activity_category?: unknown;

  start_date?: string | null;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;

  recurrence_type?: string | null;
  recurrence_weekdays?: number[] | null;
  recurrence_include_dates?: string[] | null;
  recurrence_exclude_dates?: string[] | null;
  recurrence_note?: string | null;

  venue_name?: string | null;
  venue_name_sc?: string | null;
  venue_name_en?: string | null;
  address?: string | null;
  address_sc?: string | null;
  address_en?: string | null;
  area?: string | null;
  district?: string | null;
  mtr_station?: string | null;
  google_map_url?: string | null;
  google_map_embed_url?: string | null;

  price_display_mode?: string | null;
  price_label?: string | null;
  min_price?: string | number | null;
  max_price?: string | number | null;
  original_price?: string | number | null;
  offer_price?: string | number | null;
  quota_label?: string | null;

  age_group?: string | null;
  age_min?: string | number | null;
  age_max?: string | number | null;
  age_groups?: unknown;
  is_sen_friendly?: boolean | null;
  is_indoor?: boolean | null;

  cta_type?: string | null;
  cta_label?: string | null;
  registration_url?: string | null;
  booking_url?: string | null;
  official_url?: string | null;
  source_url?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  whatsapp?: string | null;

  cover_image_url?: string | null;
  gallery_image_urls?: unknown;

  cover_image_offset_x?: string | number | null;
  cover_image_offset_y?: string | number | null;
  cover_image_zoom?: string | number | null;

  organizer_name?: string | null;
  merchant_name?: string | null;
  status?: string | null;
  updated_at?: string | null;
};

type MerchantRecord = {
  id: string;
  business_name?: string | null;
  contact_email?: string | null;
  status?: string | null;
};

type FormState = {
  title_tc: string;
  title_sc: string;
  title_en: string;
  short_description_tc: string;
  short_description_sc: string;
  short_description_en: string;
  description_tc: string;
  description_sc: string;
  description_en: string;
  activity_category: string;
  age_min: string;
  age_max: string;
  age_groups: string[];
  is_sen_friendly: boolean;
  is_indoor: boolean;
  highlights: string;
  highlights_sc: string;
  highlights_en: string;
  terms: string;
  terms_sc: string;
  terms_en: string;
  parent_note_tc: string;
  parent_note_sc: string;
  parent_note_en: string;
  safety_note_tc: string;
  safety_note_sc: string;
  safety_note_en: string;
  cancellation_policy_tc: string;
  cancellation_policy_sc: string;
  cancellation_policy_en: string;
  remarks: string;
  tags: string;

  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;

  recurrence_type: "none" | "weekly";
  recurrence_weekdays: number[];
  recurrence_include_dates: string;
  recurrence_exclude_dates: string;
  recurrence_note: string;

  venue_name: string;
  venue_name_sc: string;
  venue_name_en: string;
  address: string;
  address_sc: string;
  address_en: string;
  area: string;
  district: string;
  mtr_station: string;
  google_map_url: string;
  google_map_embed_url: string;

  price_display_mode: string;
  price_label: string;
  min_price: string;
  max_price: string;
  original_price: string;
  offer_price: string;
  quota_label: string;

  cta_type: string;
  cta_label: string;
  registration_url: string;
  booking_url: string;
  official_url: string;
  source_url: string;
  contact_phone: string;
  contact_email: string;
  whatsapp: string;

  cover_image_url: string;
  gallery_image_urls: string[];
  cover_image_offset_x: number;
  cover_image_offset_y: number;
  cover_image_zoom: number;

  organizer_name: string;
};

type CropDragState = {
  active: boolean;
  startX: number;
  startY: number;
  startOffsetX: number;
  startOffsetY: number;
  pointerId: number | null;
};

const STORAGE_BUCKET = "event-images";
const MAX_IMAGES = 6;

const emptyForm: FormState = {
  title_tc: "",
  title_sc: "",
  title_en: "",
  short_description_tc: "",
  short_description_sc: "",
  short_description_en: "",
  description_tc: "",
  description_sc: "",
  description_en: "",
  activity_category: "親子活動",
  age_min: "",
  age_max: "",
  age_groups: [],
  is_sen_friendly: false,
  is_indoor: false,
  highlights: "",
  highlights_sc: "",
  highlights_en: "",
  terms: "",
  terms_sc: "",
  terms_en: "",
  parent_note_tc: "",
  parent_note_sc: "",
  parent_note_en: "",
  safety_note_tc: "",
  safety_note_sc: "",
  safety_note_en: "",
  cancellation_policy_tc: "",
  cancellation_policy_sc: "",
  cancellation_policy_en: "",
  remarks: "",
  tags: "",

  start_date: "",
  end_date: "",
  start_time: "",
  end_time: "",

  recurrence_type: "none",
  recurrence_weekdays: [],
  recurrence_include_dates: "",
  recurrence_exclude_dates: "",
  recurrence_note: "",

  venue_name: "",
  venue_name_sc: "",
  venue_name_en: "",
  address: "",
  address_sc: "",
  address_en: "",
  area: "",
  district: "",
  mtr_station: "",
  google_map_url: "",
  google_map_embed_url: "",

  price_display_mode: "unknown",
  price_label: "",
  min_price: "",
  max_price: "",
  original_price: "",
  offer_price: "",
  quota_label: "",

  cta_type: "official",
  cta_label: "活動官網查看更多",
  registration_url: "",
  booking_url: "",
  official_url: "",
  source_url: "",
  contact_phone: "",
  contact_email: "",
  whatsapp: "",

  cover_image_url: "",
  gallery_image_urls: ["", "", "", "", ""],
  cover_image_offset_x: 0,
  cover_image_offset_y: 0,
  cover_image_zoom: 1,

  organizer_name: "",
};

const steps = [
  "基本資料",
  "時間地點",
  "圖片",
  "收費名額",
  "報名 CTA",
  "內容提交",
];

const WEEKDAY_OPTIONS = [
  { value: 0, label: "日" },
  { value: 1, label: "一" },
  { value: 2, label: "二" },
  { value: 3, label: "三" },
  { value: 4, label: "四" },
  { value: 5, label: "五" },
  { value: 6, label: "六" },
];

const AGE_GROUP_OPTIONS = [
  "嬰幼兒",
  "幼兒",
  "小學生",
  "中學生",
  "親子家庭",
  "所有年齡",
  "主辦方未註明",
] as const;

const priceModes = [
  { key: "unknown", title: "收費待確認", desc: "未確認收費，需商戶補充。" },
  { key: "hidden", title: "不顯示價錢", desc: "公開頁不展示任何價錢。" },
  { key: "free", title: "免費", desc: "活動免費，不需要填收費。" },
  { key: "fixed", title: "固定價", desc: "例如 HK$50，不會顯示「起」。" },
  { key: "early_bird", title: "優惠 / 早鳥", desc: "例如 HK$50（原價 HK$90）。" },
  { key: "range", title: "價錢範圍", desc: "例如 HK$50–HK$180。" },
  { key: "from", title: "HK$XX 起", desc: "適合不同票種，最低價起。" },
  { key: "quota", title: "只顯示名額", desc: "不顯示價錢，只顯示名額。" },
];

const ctaTypes = [
  {
    key: "official",
    title: "官方活動頁",
    desc: "家長前往主辦方活動頁。",
    label: "活動官網查看更多",
  },
  {
    key: "external",
    title: "外部連結報名",
    desc: "Klook / Eventbrite / Ticketing Partner。",
    label: "前往報名",
  },
  {
    key: "google_form",
    title: "Google Form",
    desc: "直接填寫 Google Form。",
    label: "Google Form 報名",
  },
  {
    key: "whatsapp",
    title: "WhatsApp",
    desc: "以 WhatsApp 查詢或報名。",
    label: "WhatsApp 報名",
  },
  {
    key: "contact",
    title: "向主辦查詢",
    desc: "電話、Email 或 WhatsApp 查詢。",
    label: "請向主辦查詢",
  },
  {
    key: "none",
    title: "無需報名",
    desc: "活動可直接到場。",
    label: "無需報名",
  },
];

const SCHEMA_UNSAFE_FIELDS = new Set(["category"]);

function safeText(value: unknown, fallback = "") {
  if (value === null || value === undefined) return fallback;

  if (Array.isArray(value)) {
    const joined = value
      .map((item) => String(item || "").trim())
      .filter(Boolean)
      .join(", ");
    return joined || fallback;
  }

  const text = String(value).trim();
  return text.length ? text : fallback;
}

function toInputValue(value: unknown) {
  if (value === null || value === undefined) return "";
  return String(value);
}

function toNumber(value: unknown, fallback: number) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getGalleryArray(value: unknown) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return [];

    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item || "").trim()).filter(Boolean);
      }
    } catch {
      return text
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  return [];
}

function normalizeImages(images: string[]) {
  return Array.from(new Set(images.map((item) => item.trim()).filter(Boolean))).slice(
    0,
    MAX_IMAGES
  );
}

function ensureGalleryFields(images: string[]) {
  const next = [...images].slice(0, MAX_IMAGES - 1);
  while (next.length < MAX_IMAGES - 1) next.push("");
  return next;
}

function getAllImagesFromForm(form: FormState) {
  return normalizeImages([form.cover_image_url, ...form.gallery_image_urls]);
}

function applyImageOrderToForm(images: string[], previous: FormState) {
  const cleanImages = normalizeImages(images);

  return {
    ...previous,
    cover_image_url: cleanImages[0] || "",
    gallery_image_urls: ensureGalleryFields(cleanImages.slice(1)),
  };
}

function reorderImages(images: string[], fromIndex: number, toIndex: number) {
  if (fromIndex === toIndex) return images;
  if (fromIndex < 0 || fromIndex >= images.length) return images;
  if (toIndex < 0 || toIndex >= images.length) return images;

  const next = [...images];
  const [removed] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, removed);

  return normalizeImages(next);
}

function formatPricePreview(form: FormState) {
  const mode = form.price_display_mode;

  if (mode === "hidden") return "不顯示價錢";
  if (mode === "free") return "免費";
  if (mode === "quota") return form.quota_label || "名額有限，詳情請向主辦查詢";

  if (mode === "early_bird") {
    if (form.offer_price && form.original_price) {
      return `早鳥優惠價 HK$${form.offer_price}（原價 HK$${form.original_price}）`;
    }
    if (form.offer_price) return `早鳥優惠價 HK$${form.offer_price}`;
    if (form.price_label) return form.price_label;
    return "早鳥優惠價待確認";
  }

  if (mode === "fixed") {
    if (form.min_price) return `HK$${form.min_price}`;
    if (form.price_label) return form.price_label;
    return "固定收費待確認";
  }

  if (mode === "range") {
    if (form.min_price && form.max_price) {
      if (form.min_price === form.max_price) return `HK$${form.min_price}`;
      return `HK$${form.min_price}–HK$${form.max_price}`;
    }
    if (form.min_price) return `HK$${form.min_price} 起`;
    if (form.price_label) return form.price_label;
    return "價錢範圍待確認";
  }

  if (mode === "from") {
    if (form.min_price) return `HK$${form.min_price} 起`;
    if (form.price_label) return form.price_label;
    return "HK$XX 起";
  }

  if (form.price_label) return form.price_label;
  return "收費待確認";
}

function getCtaPreview(form: FormState) {
  if (form.cta_label) return form.cta_label;
  const selected = ctaTypes.find((item) => item.key === form.cta_type);
  return selected?.label || "查看詳情";
}

function activeCtaUrl(form: FormState) {
  if (form.cta_type === "whatsapp") return form.whatsapp;
  if (form.cta_type === "google_form") return form.registration_url || form.booking_url;
  if (form.cta_type === "external") return form.registration_url || form.booking_url;
  if (form.cta_type === "official") return form.official_url || form.source_url;
  return "";
}

function parseDateList(value: string) {
  return Array.from(
    new Set(
      value
        .split(/[,，、\s]+/)
        .map((item) => item.trim())
        .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item)),
    ),
  ).sort();
}

function toggleWeekday(days: number[], value: number) {
  return days.includes(value)
    ? days.filter((day) => day !== value)
    : [...days, value].sort((a, b) => a - b);
}

function toggleAgeGroup(values: string[], value: string) {
  const exclusiveValues = new Set(["所有年齡", "主辦方未註明"]);

  if (exclusiveValues.has(value)) {
    return values.includes(value) ? [] : [value];
  }

  const withoutExclusive = values.filter((item) => !exclusiveValues.has(item));
  return withoutExclusive.includes(value)
    ? withoutExclusive.filter((item) => item !== value)
    : [...withoutExclusive, value];
}

function readiness(form: FormState, organizerFallback = "") {
  return evaluateEventReadiness({
    title: form.title_tc,
    startDate: form.start_date,
    endDate: form.end_date,
    recurrenceType: form.recurrence_type,
    recurrenceWeekdays: form.recurrence_weekdays,
    venueName: form.venue_name,
    address: form.address,
    district: form.district,
    imageCount: getAllImagesFromForm(form).length,
    priceReady: formatPricePreview(form) !== "收費待確認",
    ctaReady:
      form.cta_type === "none" ||
      form.cta_type === "contact" ||
      Boolean(safeText(activeCtaUrl(form))),
    ageGroups: form.age_groups,
    ageMin: form.age_min,
    ageMax: form.age_max,
    organizerName: form.organizer_name || organizerFallback,
    mapReady:
      Boolean(safeText(form.google_map_url)) ||
      Boolean(safeText(form.google_map_embed_url)),
    description: form.description_tc || form.short_description_tc,
  });
}

function submissionMissing(form: FormState, organizerFallback = "") {
  const missing = [...readiness(form, organizerFallback).criticalMissing];

  if (form.end_date && form.start_date && form.end_date < form.start_date) {
    missing.push("結束日期不可早於開始日期");
  }

  if (form.age_min !== "" && Number(form.age_min) < 0) {
    missing.push("最小年齡不可小於 0");
  }
  if (form.age_max !== "" && Number(form.age_max) < 0) {
    missing.push("最大年齡不可小於 0");
  }
  if (
    form.age_min !== "" &&
    form.age_max !== "" &&
    Number(form.age_max) < Number(form.age_min)
  ) {
    missing.push("最大年齡不可少於最小年齡");
  }

  return Array.from(new Set(missing));
}

function merchantCanEdit(status?: string | null) {
  const value = safeText(status, "draft").toLowerCase();
  return value === "draft" || value === "rejected";
}

function isDisabledPriceField(mode: string, field: string) {
  if (mode === "hidden" || mode === "free") {
    return [
      "price_label",
      "min_price",
      "max_price",
      "original_price",
      "offer_price",
      "quota_label",
    ].includes(field);
  }

  if (mode === "fixed") {
    return ["max_price", "original_price", "offer_price", "quota_label"].includes(field);
  }

  if (mode === "early_bird") return ["max_price"].includes(field);

  if (mode === "range") {
    return ["original_price", "offer_price", "quota_label"].includes(field);
  }

  if (mode === "from") {
    return ["max_price", "original_price", "offer_price", "quota_label"].includes(field);
  }

  if (mode === "quota") {
    return ["price_label", "min_price", "max_price", "original_price", "offer_price"].includes(
      field
    );
  }

  return false;
}

function statusLabel(status?: string | null) {
  const text = safeText(status, "draft").toLowerCase();

  if (["submitted", "pending", "review", "pending_review"].includes(text)) return "審批中";
  if (text === "approved") return "已批准・待發布";
  if (["published", "live"].includes(text)) return "已發布";
  if (["rejected", "declined"].includes(text)) return "已拒絕";
  if (["archived", "hidden", "offline"].includes(text)) return "已封存";
  return "草稿";
}

function readActivityCategory(event: EventRecord) {
  const direct = safeText(event.activity_category);
  if (direct) return direct;

  const legacy = event.category;
  if (Array.isArray(legacy)) return safeText(legacy[0], "親子活動");

  return safeText(legacy, "親子活動");
}

function formFromEvent(event: EventRecord): FormState {
  const images = normalizeImages([
    safeText(event.cover_image_url),
    ...getGalleryArray(event.gallery_image_urls),
  ]);

  return {
    title_tc: safeText(event.title_tc || event.title),
    title_sc: safeText(event.title_sc),
    title_en: safeText(event.title_en),
    short_description_tc: safeText(event.short_description_tc),
    short_description_sc: safeText(event.short_description_sc),
    short_description_en: safeText(event.short_description_en),
    description_tc: toInputValue(event.description_tc),
    description_sc: toInputValue(event.description_sc),
    description_en: toInputValue(event.description_en),
    activity_category: readActivityCategory(event),
    age_min: toInputValue(event.age_min),
    age_max: toInputValue(event.age_max),
    age_groups:
      getGalleryArray(event.age_groups).length > 0
        ? getGalleryArray(event.age_groups)
        : getGalleryArray(event.age_group),
    is_sen_friendly: Boolean(event.is_sen_friendly),
    is_indoor: Boolean(event.is_indoor),
    highlights: safeText(event.highlights),
    highlights_sc: safeText(event.highlights_sc),
    highlights_en: safeText(event.highlights_en),
    terms: safeText(event.terms),
    terms_sc: safeText(event.terms_sc),
    terms_en: safeText(event.terms_en),
    parent_note_tc: safeText(event.parent_note_tc),
    parent_note_sc: safeText(event.parent_note_sc),
    parent_note_en: safeText(event.parent_note_en),
    safety_note_tc: safeText(event.safety_note_tc),
    safety_note_sc: safeText(event.safety_note_sc),
    safety_note_en: safeText(event.safety_note_en),
    cancellation_policy_tc: safeText(event.cancellation_policy_tc),
    cancellation_policy_sc: safeText(event.cancellation_policy_sc),
    cancellation_policy_en: safeText(event.cancellation_policy_en),
    remarks: safeText(event.remarks),
    tags: safeText(event.tags),

    start_date: safeText(event.start_date),
    end_date: safeText(event.end_date),
    start_time: safeText(event.start_time),
    end_time: safeText(event.end_time),

    recurrence_type: event.recurrence_type === "weekly" ? "weekly" : "none",
    recurrence_weekdays: Array.isArray(event.recurrence_weekdays)
      ? event.recurrence_weekdays.map(Number).filter((day) => day >= 0 && day <= 6)
      : [],
    recurrence_include_dates: Array.isArray(event.recurrence_include_dates)
      ? event.recurrence_include_dates.map(String).join(", ")
      : "",
    recurrence_exclude_dates: Array.isArray(event.recurrence_exclude_dates)
      ? event.recurrence_exclude_dates.map(String).join(", ")
      : "",
    recurrence_note: safeText(event.recurrence_note),

    venue_name: safeText(event.venue_name),
    venue_name_sc: safeText(event.venue_name_sc),
    venue_name_en: safeText(event.venue_name_en),
    address: safeText(event.address),
    address_sc: safeText(event.address_sc),
    address_en: safeText(event.address_en),
    area: safeText(event.area),
    district: safeText(event.district),
    mtr_station: safeText(event.mtr_station),
    google_map_url: safeText(event.google_map_url),
    google_map_embed_url: safeText(event.google_map_embed_url),

    price_display_mode: safeText(event.price_display_mode, "unknown"),
    price_label: safeText(event.price_label),
    min_price: toInputValue(event.min_price),
    max_price: toInputValue(event.max_price),
    original_price: toInputValue(event.original_price),
    offer_price: toInputValue(event.offer_price),
    quota_label: safeText(event.quota_label),

    cta_type: safeText(event.cta_type, "official"),
    cta_label: safeText(event.cta_label, "活動官網查看更多"),
    registration_url: safeText(event.registration_url),
    booking_url: safeText(event.booking_url),
    official_url: safeText(event.official_url),
    source_url: safeText(event.source_url),
    contact_phone: safeText(event.contact_phone),
    contact_email: safeText(event.contact_email),
    whatsapp: safeText(event.whatsapp),

    cover_image_url: images[0] || safeText(event.cover_image_url),
    gallery_image_urls: ensureGalleryFields(images.slice(1)),
    cover_image_offset_x: clamp(toNumber(event.cover_image_offset_x, 0), -50, 50),
    cover_image_offset_y: clamp(toNumber(event.cover_image_offset_y, 0), -50, 50),
    cover_image_zoom: clamp(toNumber(event.cover_image_zoom, 1), 1, 2.5),

    organizer_name: safeText(event.organizer_name || event.merchant_name),
  };
}

function sanitizeFileName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 90);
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

function removeUnsafePayloadFields(payload: Record<string, unknown>) {
  const next = { ...payload };
  SCHEMA_UNSAFE_FIELDS.forEach((field) => {
    delete next[field];
  });
  return next;
}

function extractMissingColumn(errorMessage: string) {
  const match = errorMessage.match(/Could not find the '([^']+)' column/);
  return match?.[1] || "";
}

function coverCropStyle(form: FormState) {
  return {
    transform: `translate(${form.cover_image_offset_x}%, ${form.cover_image_offset_y}%) scale(${form.cover_image_zoom})`,
    transformOrigin: "center",
  };
}

function isImageFile(file: File) {
  return file.type.startsWith("image/");
}

export default function MerchantEventEditPage() {
  const params = useParams();
  const router = useRouter();
  const eventId = String(params?.id || "");

  const [eventRecord, setEventRecord] = useState<EventRecord | null>(null);
  const [merchant, setMerchant] = useState<MerchantRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [message, setMessage] = useState("");
  const [previewMode, setPreviewMode] = useState<"card" | "detail">("card");
  const [uploading, setUploading] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState("");
  const [autosaveState, setAutosaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const [showAdvancedUrls, setShowAdvancedUrls] = useState(false);
  const [draggingImageIndex, setDraggingImageIndex] = useState<number | null>(null);
  const [dragOverImageIndex, setDragOverImageIndex] = useState<number | null>(null);
  const [isCropDragging, setIsCropDragging] = useState(false);

  const loadedRef = useRef(false);
  const lastSerializedFormRef = useRef("");
  const failedSerializedFormRef = useRef("");
  const saveInFlightRef = useRef(false);
  const cropDragRef = useRef<CropDragState>({
    active: false,
    startX: 0,
    startY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    pointerId: null,
  });

  const ready = useMemo(
    () => readiness(form, merchant?.business_name || eventRecord?.merchant_name || ""),
    [form, merchant?.business_name, eventRecord?.merchant_name],
  );
  const submitMissing = useMemo(
    () => submissionMissing(form, merchant?.business_name || eventRecord?.merchant_name || ""),
    [form, merchant?.business_name, eventRecord?.merchant_name],
  );
  const editable = isAdmin || merchantCanEdit(eventRecord?.status);
  const orderedImages = useMemo(() => getAllImagesFromForm(form), [form]);
  const remainingSlots = Math.max(0, MAX_IMAGES - orderedImages.length);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function fillFromPromotionalCopy() {
    if (!editable || !form.description_tc.trim()) return;

    // Read only explicitly labelled information. Preserve the original copy,
    // do not guess a missing year, and never change an existing booking mode.
    type CopyField = "title_tc" | "title_en" | "venue_name" | "address" | "start_date" | "end_date" | "official_url" | "registration_url" | "booking_url" | "price_label";
    const labels: Record<string, CopyField> = {
      "活動名稱": "title_tc", "event title": "title_en",
      "地點": "venue_name", "venue": "venue_name",
      "地址": "address", "address": "address",
      "開始日期": "start_date", "start date": "start_date",
      "結束日期": "end_date", "end date": "end_date",
      "官方活動頁": "official_url", "官方網址": "official_url", "官方網站": "official_url",
      "official website": "official_url", "official event page": "official_url",
      "報名網址": "registration_url", "報名連結": "registration_url", "registration link": "registration_url",
      "購票網址": "booking_url", "購票連結": "booking_url", "ticket link": "booking_url",
      "收費": "price_label", "票價": "price_label", "price": "price_label",
    };
    function validDate(year: string, month: string, day: string) {
      const value = year + "-" + month.padStart(2, "0") + "-" + day.padStart(2, "0");
      const parsed = new Date(value + "T00:00:00Z");
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : "";
    }
    function singleDate(value: string) {
      const match = value.match(/^(\d{4})[-年](\d{1,2})[-月](\d{1,2})日?$/);
      return match ? validDate(match[1], match[2], match[3]) : "";
    }
    function validLink(value: string) {
      try {
        const parsed = new URL(value);
        return parsed.protocol === "https:" && !parsed.username && !parsed.password && parsed.hostname.includes(".") && !/\s/.test(value);
      } catch {
        return false;
      }
    }
    const candidates: Partial<Record<CopyField, string>> = {};
    const ambiguous = new Set<CopyField>();
    function offer(key: CopyField, value: string) {
      if (!value) return;
      if (candidates[key] !== undefined && candidates[key] !== value) ambiguous.add(key);
      else candidates[key] = value;
    }
    for (const line of form.description_tc.split(/\r?\n/)) {
      const match = line.match(/^\s*([^:：]+)[:：]\s*(.+?)\s*$/);
      if (!match) continue;
      const label = match[1].trim().toLowerCase();
      const value = match[2];
      if (["日期", "活動日期", "date", "event date", "dates"].includes(label)) {
        const isoRange = value.match(/^(\d{4}-\d{1,2}-\d{1,2})\s*(?:至|到|–|—|to|~)\s*(\d{4}-\d{1,2}-\d{1,2})$/i);
        const chineseRange = value.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日?\s*(?:至|到|–|—|-|~)\s*(?:(\d{4})年)?(?:(\d{1,2})月)?(\d{1,2})日$/);
        const start = isoRange ? singleDate(isoRange[1]) : chineseRange ? validDate(chineseRange[1], chineseRange[2], chineseRange[3]) : singleDate(value);
        const end = isoRange ? singleDate(isoRange[2]) : chineseRange ? validDate(chineseRange[4] || chineseRange[1], chineseRange[5] || chineseRange[2], chineseRange[6]) : start;
        if (start && end && end >= start) {
          offer("start_date", start);
          offer("end_date", end);
        }
        continue;
      }
      if (!Object.prototype.hasOwnProperty.call(labels, label)) continue;
      const key = labels[label];
      if (key === "start_date" || key === "end_date") {
        offer(key, singleDate(value));
      } else if (key === "official_url" || key === "registration_url" || key === "booking_url") {
        if (validLink(value)) offer(key, value);
      } else {
        offer(key, value);
      }
    }
    const additions: Partial<FormState> = {};
    for (const key of Object.keys(candidates) as CopyField[]) {
      if (ambiguous.has(key)) continue;
      if (key === "price_label") {
        // Keep the actual price wording, including free entry + paid activities.
        // Do not assign a numeric amount or change the free/paid classification.
        if (form.price_display_mode !== "unknown" || form.min_price || form.max_price ||
            form.original_price || form.offer_price ||
            (form.price_label && form.price_label !== "收費待確認")) continue;
      } else if (form[key].trim() && !(key === "title_tc" && form[key] === "未命名活動草稿")) {
        continue;
      }
      additions[key] = candidates[key];
    }
    if (ambiguous.has("start_date") || ambiguous.has("end_date")) {
      delete additions.start_date;
      delete additions.end_date;
    }
    const start = additions.start_date || form.start_date;
    const end = additions.end_date || form.end_date;
    if (start && end && end < start) {
      delete additions.start_date;
      delete additions.end_date;
    }
    setForm((previous) => ({ ...previous, ...additions }));
    setMessage(Object.keys(additions).length
      ? "已補上可識別的空白欄位。請逐項核對日期、地點、收費、網址及報名方式；完整宣傳稿已保留。"
      : "完整宣傳稿已保留；未找到可安全補入的空白欄位。請繼續逐項填寫。");
  }

  function updateAgeNumber(key: "age_min" | "age_max", value: string) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
      age_groups: value
        ? previous.age_groups.filter(
            (item) => item !== "所有年齡" && item !== "主辦方未註明",
          )
        : previous.age_groups,
    }));
  }

  function updateAgeGroup(value: string) {
    setForm((previous) => {
      const nextGroups = toggleAgeGroup(previous.age_groups, value);
      return {
        ...previous,
        age_groups: nextGroups,
        ...(["所有年齡", "主辦方未註明"].includes(value) &&
        nextGroups.includes(value)
          ? { age_min: "", age_max: "" }
          : {}),
      };
    });
  }

  async function autoFillTranslations() {
    if (!editable || translating) return;

    const client = supabase;

    if (!client) {
      setMessage("系統暫時未能連接帳戶服務。");
      return;
    }

    const fields: Record<string, string> = {};

    if ((!form.title_sc || !form.title_en) && form.title_tc.trim()) {
      fields.title_tc = form.title_tc.trim();
    }

    if (
      (!form.short_description_sc || !form.short_description_en) &&
      form.short_description_tc.trim()
    ) {
      fields.short_description_tc = form.short_description_tc.trim();
    }

    if (
      (!form.description_sc || !form.description_en) &&
      form.description_tc.trim()
    ) {
      fields.description_tc = form.description_tc.trim();
    }

    if (
      (!form.highlights_sc || !form.highlights_en) &&
      form.highlights.trim()
    ) {
      fields.highlights = form.highlights.trim();
    }

    if ((!form.terms_sc || !form.terms_en) && form.terms.trim()) {
      fields.terms = form.terms.trim();
    }

    if (
      (!form.parent_note_sc || !form.parent_note_en) &&
      form.parent_note_tc.trim()
    ) {
      fields.parent_note_tc = form.parent_note_tc.trim();
    }

    if (
      (!form.safety_note_sc || !form.safety_note_en) &&
      form.safety_note_tc.trim()
    ) {
      fields.safety_note_tc = form.safety_note_tc.trim();
    }

    if (
      (!form.cancellation_policy_sc || !form.cancellation_policy_en) &&
      form.cancellation_policy_tc.trim()
    ) {
      fields.cancellation_policy_tc = form.cancellation_policy_tc.trim();
    }

    if (
      (!form.venue_name_sc || !form.venue_name_en) &&
      form.venue_name.trim()
    ) {
      fields.venue_name = form.venue_name.trim();
    }

    if ((!form.address_sc || !form.address_en) && form.address.trim()) {
      fields.address = form.address.trim();
    }

    if (!Object.keys(fields).length) {
      setMessage("繁／簡／英內容已齊，暫時無需要再翻譯。");
      return;
    }

    setTranslating(true);
    setMessage("正在自動補簡中及 English，原有人工翻譯不會被覆蓋…");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await client.auth.getSession();

      if (sessionError || !session?.access_token) {
        setMessage("登入狀態已失效，請重新登入。");
        return;
      }

      const response = await fetch("/api/translate-event", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          event_id: eventId,
          fields,
        }),
      });

      const json = await response.json();

      if (!response.ok || !json?.ok) {
        setMessage(json?.error || "未能完成自動翻譯。");
        return;
      }

      const translated = (json.translations || {}) as Record<string, string>;

      setForm((previous) => ({
        ...previous,
        title_sc: previous.title_sc || translated.title_sc || "",
        title_en: previous.title_en || translated.title_en || "",
        short_description_sc:
          previous.short_description_sc ||
          translated.short_description_sc ||
          "",
        short_description_en:
          previous.short_description_en ||
          translated.short_description_en ||
          "",
        description_sc:
          previous.description_sc || translated.description_sc || "",
        description_en:
          previous.description_en || translated.description_en || "",
        highlights_sc:
          previous.highlights_sc || translated.highlights_sc || "",
        highlights_en:
          previous.highlights_en || translated.highlights_en || "",
        terms_sc: previous.terms_sc || translated.terms_sc || "",
        terms_en: previous.terms_en || translated.terms_en || "",
        parent_note_sc:
          previous.parent_note_sc || translated.parent_note_sc || "",
        parent_note_en:
          previous.parent_note_en || translated.parent_note_en || "",
        safety_note_sc:
          previous.safety_note_sc || translated.safety_note_sc || "",
        safety_note_en:
          previous.safety_note_en || translated.safety_note_en || "",
        cancellation_policy_sc:
          previous.cancellation_policy_sc ||
          translated.cancellation_policy_sc ||
          "",
        cancellation_policy_en:
          previous.cancellation_policy_en ||
          translated.cancellation_policy_en ||
          "",
        venue_name_sc:
          previous.venue_name_sc || translated.venue_name_sc || "",
        venue_name_en:
          previous.venue_name_en || translated.venue_name_en || "",
        address_sc: previous.address_sc || translated.address_sc || "",
        address_en: previous.address_en || translated.address_en || "",
      }));

      setMessage(
        `已自動補翻譯（約 ${Number(json.translated_characters || 0)} 字元）。請快速核對後再儲存草稿。`,
      );
    } catch {
      setMessage("自動翻譯暫時未能完成，現有活動資料未有任何更改。");
    } finally {
      setTranslating(false);
    }
  }

  function setImageOrder(images: string[]) {
    setForm((previous) => applyImageOrderToForm(images, previous));
  }

  function setAsCover(image: string) {
    const images = [image, ...orderedImages.filter((item) => item !== image)];
    setImageOrder(images);
    resetCoverCrop();
  }

  async function removeImage(image: string) {
    if (!editable) {
      setMessage("此活動目前不可修改圖片。");
      return;
    }

    const client = supabase;

    if (!client) {
      setMessage("Supabase client 未能初始化，暫時不能移除圖片。");
      return;
    }

    const storagePath = ownedEventStoragePath(image, eventId);

    if (storagePath) {
      const { error } = await client.storage
        .from(STORAGE_BUCKET)
        .remove([storagePath]);

      if (error) {
        setMessage(`圖片移除失敗：${error.message}`);
        return;
      }
    }

    const images = orderedImages.filter((item) => item !== image);
    setImageOrder(images);

    if (image === form.cover_image_url) {
      resetCoverCrop();
    }

    setMessage(
      storagePath
        ? "圖片已從活動及 Storage 移除，系統會自動儲存。"
        : "圖片已從活動移除，系統會自動儲存。",
    );
  }

  function resetCoverCrop() {
    updateField("cover_image_offset_x", 0);
    updateField("cover_image_offset_y", 0);
    updateField("cover_image_zoom", 1);
  }

  function handleCoverPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!form.cover_image_url) return;

    event.preventDefault();

    cropDragRef.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      startOffsetX: form.cover_image_offset_x,
      startOffsetY: form.cover_image_offset_y,
      pointerId: event.pointerId,
    };

    setIsCropDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleCoverPointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = cropDragRef.current;
    if (!state.active) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const width = Math.max(rect.width, 1);
    const height = Math.max(rect.height, 1);

    const deltaX = ((event.clientX - state.startX) / width) * 100;
    const deltaY = ((event.clientY - state.startY) / height) * 100;

    const nextX = clamp(Math.round(state.startOffsetX + deltaX), -50, 50);
    const nextY = clamp(Math.round(state.startOffsetY + deltaY), -50, 50);

    setForm((previous) => ({
      ...previous,
      cover_image_offset_x: nextX,
      cover_image_offset_y: nextY,
    }));
  }

  function handleCoverPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const state = cropDragRef.current;

    if (state.pointerId !== null) {
      try {
        event.currentTarget.releasePointerCapture(state.pointerId);
      } catch {
        // Ignore pointer capture release error.
      }
    }

    cropDragRef.current = {
      active: false,
      startX: 0,
      startY: 0,
      startOffsetX: 0,
      startOffsetY: 0,
      pointerId: null,
    };

    setIsCropDragging(false);
  }

  function handleCoverWheel(event: WheelEvent<HTMLDivElement>) {
    if (!form.cover_image_url) return;

    event.preventDefault();

    const direction = event.deltaY > 0 ? -0.05 : 0.05;
    const nextZoom = clamp(Number((form.cover_image_zoom + direction).toFixed(2)), 1, 2.5);

    updateField("cover_image_zoom", nextZoom);
  }

  function handleImageDragStart(event: DragEvent<HTMLDivElement>, index: number) {
    setDraggingImageIndex(index);
    setDragOverImageIndex(index);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
  }

  function handleImageDragOver(event: DragEvent<HTMLDivElement>, index: number) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDragOverImageIndex(index);
  }

  function handleImageDrop(event: DragEvent<HTMLDivElement>, index: number) {
    event.preventDefault();

    const fromText = event.dataTransfer.getData("text/plain");
    const fromIndex =
      draggingImageIndex !== null ? draggingImageIndex : Number.parseInt(fromText, 10);

    if (!Number.isFinite(fromIndex)) {
      setDraggingImageIndex(null);
      setDragOverImageIndex(null);
      return;
    }

    const nextImages = reorderImages(orderedImages, fromIndex, index);
    setImageOrder(nextImages);

    setDraggingImageIndex(null);
    setDragOverImageIndex(null);
  }

  function handleImageDragEnd() {
    setDraggingImageIndex(null);
    setDragOverImageIndex(null);
  }

  async function uploadFiles(files: FileList | File[]) {
    const client = supabase;

    if (!client) {
      setMessage("Supabase client 未能初始化，暫時不能上載圖片。");
      return;
    }

    const selectedFiles = Array.from(files).filter(Boolean);

    if (!selectedFiles.length) return;

    if (orderedImages.length >= MAX_IMAGES) {
      setMessage(`圖片已達上限 ${MAX_IMAGES} 張，請先移除舊圖片。`);
      return;
    }

    const validFiles = selectedFiles.filter(isImageFile);
    const invalidCount = selectedFiles.length - validFiles.length;

    if (!validFiles.length) {
      setMessage("請上載圖片檔案，例如 JPG、PNG 或 WebP。");
      return;
    }

    const allowedFiles = validFiles.slice(0, remainingSlots);
    const skippedByLimit = validFiles.length - allowedFiles.length;
    const oversized = allowedFiles.filter((file) => file.size > 8 * 1024 * 1024);

    if (oversized.length) {
      setMessage("有圖片超過 8MB，請壓縮後再上載。");
      return;
    }

    setUploading(true);
    setMessage("");

    const uploadedUrls: string[] = [];

    for (const [index, file] of allowedFiles.entries()) {
      const extension = file.name.split(".").pop() || "jpg";
      const safeName = sanitizeFileName(file.name || `image.${extension}`);
      const path = `${eventId}/${Date.now()}-${index}-${safeName}`;

      const { error } = await client.storage.from(STORAGE_BUCKET).upload(path, file, {
        cacheControl: "3600",
        upsert: true,
        contentType: file.type,
      });

      if (error) {
        setMessage(
          `圖片上載失敗：${error.message}。請確認 Supabase Storage 已建立 public bucket：${STORAGE_BUCKET}`
        );
        setUploading(false);
        return;
      }

      const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);
      uploadedUrls.push(data.publicUrl);
    }

    const nextImages = normalizeImages([...orderedImages, ...uploadedUrls]);
    setImageOrder(nextImages);

    if (!form.cover_image_url && nextImages[0]) {
      resetCoverCrop();
    }

    const notes = [
      `已加入 ${uploadedUrls.length} 張圖片。`,
      invalidCount ? `${invalidCount} 個檔案不是圖片，已略過。` : "",
      skippedByLimit ? `因最多只可 ${MAX_IMAGES} 張，已略過 ${skippedByLimit} 張。` : "",
      "系統會自動儲存。",
    ]
      .filter(Boolean)
      .join(" ");

    setMessage(notes);
    setUploading(false);
  }

  async function handleMultipleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    event.target.value = "";
    if (!files) return;
    await uploadFiles(files);
  }

  function addImageFromUrl(url: string, index: number) {
    const nextGallery = [...form.gallery_image_urls];
    nextGallery[index] = url;
    const nextImages = normalizeImages([form.cover_image_url, ...nextGallery]);
    setImageOrder(nextImages);
  }

  useEffect(() => {
    async function loadEvent() {
      const client = supabase;

      setLoading(true);
      setMessage("");

      if (!client) {
        setMessage("Supabase client 未能初始化，請檢查 .env.local。");
        setLoading(false);
        return;
      }

      if (!eventId) {
        setMessage("找不到活動 ID。");
        setLoading(false);
        return;
      }

      const {
        data: { user },
        error: userError,
      } = await client.auth.getUser();

      if (userError || !user) {
        setMessage("請先登入商戶或管理員帳戶。");
        setLoading(false);
        return;
      }

      const { data: adminAccess } = await client.rpc("is_platform_admin");
      const currentIsAdmin = adminAccess === true;
      setIsAdmin(currentIsAdmin);
      if (currentIsAdmin) {
        setShowAdvancedUrls(true);
      }

      const { data: merchantData, error: merchantError } = await client
        .from("merchants")
        .select("*")
        .eq("owner_user_id", user.id)
        .maybeSingle();

      if (merchantError) {
        setMessage(`讀取商戶資料失敗：${merchantError.message}`);
        setLoading(false);
        return;
      }

      const currentMerchant = merchantData as MerchantRecord | null;
      setMerchant(currentMerchant);

      const { data: eventData, error: eventError } = await client
        .from("events")
        .select("*")
        .eq("id", eventId)
        .maybeSingle();

      if (eventError) {
        setMessage(`讀取活動失敗：${eventError.message}`);
        setLoading(false);
        return;
      }

      if (!eventData) {
        setMessage("找不到此活動。");
        setLoading(false);
        return;
      }

      const currentEvent = eventData as EventRecord;
      const nextForm = formFromEvent(currentEvent);

      setEventRecord(currentEvent);
      setForm(nextForm);
      lastSerializedFormRef.current = JSON.stringify(nextForm);
      loadedRef.current = true;
      setLoading(false);
    }

    loadEvent();
  }, [eventId]);

  function buildPayload(nextStatus?: string) {
    const finalImages = getAllImagesFromForm(form);
    const priceSummary = formatPricePreview(form);
    const ctaSummary = getCtaPreview(form);
    const now = new Date().toISOString();

    const payload: Record<string, unknown> = {
      title_tc: form.title_tc || "未命名活動草稿",
      title_sc: form.title_sc || null,
      title_en: form.title_en || null,
      title: form.title_tc || "Untitled event",
      short_description_tc: form.short_description_tc,
      short_description_sc: form.short_description_sc || null,
      short_description_en: form.short_description_en || null,
      description_tc: form.description_tc,
      description_sc: form.description_sc || null,
      description_en: form.description_en || null,
      activity_category: form.activity_category,

      highlights: form.highlights,
      highlights_sc: form.highlights_sc || null,
      highlights_en: form.highlights_en || null,
      terms: form.terms,
      terms_sc: form.terms_sc || null,
      terms_en: form.terms_en || null,
      parent_note_tc: form.parent_note_tc || null,
      parent_note_sc: form.parent_note_sc || null,
      parent_note_en: form.parent_note_en || null,
      safety_note_tc: form.safety_note_tc || null,
      safety_note_sc: form.safety_note_sc || null,
      safety_note_en: form.safety_note_en || null,
      cancellation_policy_tc: form.cancellation_policy_tc || null,
      cancellation_policy_sc: form.cancellation_policy_sc || null,
      cancellation_policy_en: form.cancellation_policy_en || null,
      remarks: form.remarks,
      tags: form.tags,

      start_date: form.start_date || null,
      end_date: form.end_date || form.start_date || null,
      start_time: form.start_time || null,
      end_time: form.end_time || null,

      recurrence_type: form.recurrence_type,
      recurrence_weekdays:
        form.recurrence_type === "weekly" ? form.recurrence_weekdays : [],
      recurrence_include_dates:
        form.recurrence_type === "weekly" ? parseDateList(form.recurrence_include_dates) : [],
      // Closure dates apply to weekly AND consecutive-day events.
      recurrence_exclude_dates: parseDateList(form.recurrence_exclude_dates),
      recurrence_note:
        form.recurrence_type === "weekly" ? form.recurrence_note.trim() || null : null,

      age_min: form.age_min === "" ? null : Number(form.age_min),
      age_max: form.age_max === "" ? null : Number(form.age_max),
      age_groups: form.age_groups,
      is_sen_friendly: form.is_sen_friendly,
      is_indoor: form.is_indoor,

      venue_name: form.venue_name,
      venue_name_sc: form.venue_name_sc || null,
      venue_name_en: form.venue_name_en || null,
      address: form.address,
      address_sc: form.address_sc || null,
      address_en: form.address_en || null,
      area: form.area,
      district: form.district,
      mtr_station: form.mtr_station,
      google_map_url: form.google_map_url,
      google_map_embed_url: form.google_map_embed_url,

      price_display_mode: form.price_display_mode,
      price_label: priceSummary,
      min_price:
        form.price_display_mode === "hidden" ||
        form.price_display_mode === "free" ||
        form.price_display_mode === "quota"
          ? null
          : form.min_price || null,
      max_price: form.price_display_mode === "range" && form.max_price ? form.max_price : null,
      original_price:
        form.price_display_mode === "early_bird" && form.original_price
          ? form.original_price
          : null,
      offer_price:
        form.price_display_mode === "early_bird" && form.offer_price ? form.offer_price : null,
      quota_label: form.price_display_mode === "quota" || form.quota_label ? form.quota_label : "",

      cta_type: form.cta_type,
      cta_label: ctaSummary,
      registration_url: form.registration_url,
      booking_url: form.booking_url,
      official_url: form.official_url,
      source_url: form.source_url,
      contact_phone: form.contact_phone,
      contact_email: form.contact_email,
      whatsapp: form.whatsapp,

      cover_image_url: finalImages[0] || "",
      gallery_image_urls: finalImages.slice(1),
      cover_image_offset_x: form.cover_image_offset_x,
      cover_image_offset_y: form.cover_image_offset_y,
      cover_image_zoom: form.cover_image_zoom,

      organizer_name: form.organizer_name || merchant?.business_name || "",
      merchant_name: merchant?.business_name || eventRecord?.merchant_name || "",

      status: nextStatus || eventRecord?.status || "draft",
      updated_at: now,
    };

    return removeUnsafePayloadFields(payload);
  }

  async function updateEventWithSchemaFallback(payload: Record<string, unknown>) {
    const client = supabase;

    if (!client) {
      return { data: null, errorMessage: "Supabase client 未能初始化。" };
    }

    const safePayload = { ...payload };

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const { data, error } = await client
        .from("events")
        .update(safePayload)
        .eq("id", eventId)
        .select("*")
        .maybeSingle();

      if (!error) {
        if (!data) return { data: null, errorMessage: "沒有可更新的活動；請確認帳戶權限及活動狀態。" };
        return { data: data as EventRecord, errorMessage: "" };
      }

      const messageText = error.message || "";
      const missingColumn = extractMissingColumn(messageText);

      if (missingColumn && Object.prototype.hasOwnProperty.call(safePayload, missingColumn)) {
        if (["description_tc", "description_sc", "description_en", "status"].includes(missingColumn)) {
          return { data: null, errorMessage: `必要欄位缺失：${missingColumn}，未能安全儲存。` };
        }
        delete safePayload[missingColumn];
        continue;
      }

      if (messageText.includes("malformed array literal")) {
        delete safePayload.category;
        delete safePayload.tags;
        delete safePayload.activity_category;
        continue;
      }

      return { data: null, errorMessage: messageText };
    }

    return { data: null, errorMessage: "儲存失敗：資料庫欄位不一致，已重試多次仍未成功。" };
  }

  async function saveEvent(nextStatus?: string, silent = false) {
    if (!eventId) {
      setMessage("找不到活動 ID，不能儲存。");
      return false;
    }

    if (!isAdmin && !merchantCanEdit(eventRecord?.status)) {
      setMessage("此活動目前已提交、已批准、已發布或已封存，商戶不能再修改。如需更正，請聯絡 HK Family Fun。");
      return false;
    }

    if (isAdmin && nextStatus === "submitted") {
      setMessage("Admin 請使用活動審批中心控制審批狀態；此頁只作資料編輯。");
      return false;
    }

    if (nextStatus === "submitted" && submitMissing.length) {
      setMessage(`提交前請先補齊：${submitMissing.join("、")}。`);
      return false;
    }

    if (saveInFlightRef.current) return false;
    saveInFlightRef.current = true;
    const submittedSnapshot = JSON.stringify(form);
    setSaving(true);
    if (!silent) setMessage("");
    setAutosaveState("saving");

    try {
    const payload = buildPayload(nextStatus);
    const result = await updateEventWithSchemaFallback(payload);

    if (result.errorMessage) {
      failedSerializedFormRef.current = submittedSnapshot;
      setAutosaveState("error");
      setMessage(`儲存失敗：${result.errorMessage}`);
      return false;
    }

    if (result.data) {
      const updated = result.data;
      setEventRecord(updated);
      const nextForm = formFromEvent(updated);
      // A slow response must not replace text typed while saving.
      setForm((previous) => JSON.stringify(previous) === submittedSnapshot ? nextForm : previous);
      lastSerializedFormRef.current = JSON.stringify(nextForm);
    } else {
      lastSerializedFormRef.current = submittedSnapshot;
    }
    failedSerializedFormRef.current = "";

    const timeText = new Date().toLocaleTimeString("zh-HK", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    setLastSavedAt(timeText);
    setAutosaveState("saved");

    if (nextStatus === "submitted") {
      setMessage("已提交 HK Family Fun 審批。");

      try {
        const client = supabase;
        const sessionResult = client ? await client.auth.getSession() : null;
        const accessToken = sessionResult?.data.session?.access_token;

        if (accessToken) {
          void fetch("/api/merchant-notifications", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              action: "event_submitted",
              event_id: eventId,
            }),
          });
        }
      } catch {
        // Notification failure must never block a successful event submission.
      }
    } else if (!silent) {
      setMessage("已儲存草稿。");
    }

    return true;
    } catch {
      failedSerializedFormRef.current = submittedSnapshot;
      setAutosaveState("error");
      setMessage("儲存失敗：請重試，已輸入的活動資料仍保留在畫面。");
      return false;
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  }

  async function openSavedPreview() {
    if (saveInFlightRef.current || previewing || uploading || translating) return;
    const href = `/merchant/events/${eventId}/preview`;
    if (!editable) {
      router.push(href);
      return;
    }
    setPreviewing(true);
    try {
      if (JSON.stringify(form) !== lastSerializedFormRef.current) {
        if (!(await saveEvent())) {
          setPreviewing(false);
          return;
        }
      }
      router.push(href);
    } catch {
      setMessage("預覽失敗：請重試，活動資料仍保留。");
      setPreviewing(false);
    }
  }

  useEffect(() => {
    if (!loadedRef.current || loading || saving || previewing || !eventRecord || !editable) return;

    const serialized = JSON.stringify(form);
    if (serialized === lastSerializedFormRef.current || serialized === failedSerializedFormRef.current) return;

    const timer = window.setTimeout(() => {
      saveEvent(undefined, true);
    }, 1300);

    return () => window.clearTimeout(timer);
    // saveEvent intentionally follows the latest render state; depending on its
    // function identity would restart the autosave timer on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, loading, saving, previewing, eventRecord, editable]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-[1500px] px-4 py-16">
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-purple-50 text-3xl">
              親
            </div>
            <p className="font-black text-slate-700">正在讀取活動資料...</p>
          </div>
        </div>
      </main>
    );
  }

  if (!eventRecord) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-4xl px-4 py-16">
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8">
            <h1 className="text-2xl font-black text-slate-950">找不到活動</h1>
            <p className="mt-3 text-sm leading-6 text-amber-800">
              {message || "請返回 Dashboard 重新選擇活動。"}
            </p>
            <Link
              href="/merchant/dashboard"
              className="mt-6 inline-flex rounded-full bg-purple-700 px-5 py-3 text-sm font-black text-white"
            >
              返回 Dashboard
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-[1500px] px-4 py-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <Link
                href={isAdmin ? "/admin/events" : "/merchant/dashboard"}
                className="text-sm font-black text-purple-700 hover:text-purple-900"
              >
                ← {isAdmin ? "返回 Admin 活動審批" : "返回 Merchant Dashboard"}
              </Link>
              <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
                編輯活動資料
              </h1>
              {isAdmin ? (
                <p className="mt-2 inline-flex rounded-full bg-purple-50 px-3 py-1 text-xs font-black text-purple-700">
                  Admin Edit Mode
                </p>
              ) : null}
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Smart Image Manager：拖拉封面位置、拖拉圖片排序、第一張自動成為封面、最多 {MAX_IMAGES} 張（含封面）。
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openSavedPreview}
                disabled={saving || previewing || uploading || translating}
                className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {previewing ? "準備預覽中..." : "儲存並預覽 Preview"}
              </button>
              <button
                type="button"
                onClick={() => saveEvent()}
                disabled={saving || previewing || uploading || translating || !editable}
                className="rounded-full bg-slate-950 px-5 py-2 text-sm font-black text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? "儲存中..." : "儲存草稿"}
              </button>
              {!isAdmin ? (
                <button
                  type="button"
                  onClick={() => saveEvent("submitted")}
                  disabled={saving || previewing || uploading || translating || !editable || submitMissing.length > 0}
                  className="rounded-full bg-purple-700 px-5 py-2 text-sm font-black text-white hover:bg-purple-800 disabled:bg-slate-300"
                >
                  提交審批
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">
              狀態：{statusLabel(eventRecord.status)}
            </span>
            <span
              className={[
                "rounded-full px-3 py-1 text-xs font-black",
                autosaveState === "saving"
                  ? "bg-amber-50 text-amber-700"
                  : autosaveState === "saved"
                  ? "bg-emerald-50 text-emerald-700"
                  : autosaveState === "error"
                  ? "bg-rose-50 text-rose-700"
                  : "bg-slate-100 text-slate-600",
              ].join(" ")}
            >
              {autosaveState === "saving"
                ? "自動儲存中..."
                : autosaveState === "saved"
                ? `已自動儲存${lastSavedAt ? ` ${lastSavedAt}` : ""}`
                : autosaveState === "error"
                ? "自動儲存失敗"
                : "Auto Save 準備中"}
            </span>
          </div>

          {message ? (
            <div
              className={[
                "mt-5 rounded-2xl border px-4 py-3 text-sm font-bold",
                message.includes("失敗")
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800",
              ].join(" ")}
            >
              {message}
            </div>
          ) : null}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1500px] gap-6 px-4 py-6 xl:grid-cols-[1fr_390px]">
        <div className="space-y-5 min-w-0" inert={previewing}>
          <div className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {steps.map((label, index) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStep(index)}
                  className={[
                    "rounded-2xl px-4 py-3 text-sm font-black transition",
                    step === index
                      ? "bg-purple-700 text-white"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100",
                  ].join(" ")}
                >
                  {index + 1}. {label}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-blue-100 bg-blue-50 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-black text-blue-900">
                  三語智能助手
                </p>
                <p className="mt-1 text-xs leading-5 text-blue-700">
                  先填繁中，再一鍵補簡中 + English。只補空白欄位，不會覆蓋人工翻譯。
                </p>
              </div>
              <button
                type="button"
                onClick={autoFillTranslations}
                disabled={!editable || translating}
                className="shrink-0 rounded-full bg-blue-700 px-4 py-2 text-xs font-black text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {translating ? "翻譯中…" : "✨ 自動補簡中 + English"}
              </button>
            </div>
          </div>

          {step === 0 ? (
            <Section title="Step 1：基本資料" desc="先確認活動名稱、分類及簡介。">
              <div className="md:col-span-2 rounded-2xl border border-purple-200 bg-purple-50/60 p-4">
                <label htmlFor="merchant-promotional-copy" className="block text-sm font-black text-purple-950">
                  方式 A：貼上完整活動宣傳稿
                </label>
                <p className="mt-1 text-xs leading-5 text-purple-800">
                  可直接貼上中英文宣傳原文、Emoji、段落及網址。原文會儲存在詳細介紹（繁中），與 Step 6 同步；也可以略過此處，直接逐項填寫。明確標示活動名稱、地點、日期（含年份）、收費、官方網址及報名連結，可協助補入空白欄位；提交前請逐項確認。
                </p>
                <textarea
                  id="merchant-promotional-copy"
                  value={form.description_tc}
                  disabled={!editable}
                  onChange={(event) => updateField("description_tc", event.target.value)}
                  rows={8}
                  placeholder="在此貼上完整宣傳稿（選填）"
                  className="mt-3 w-full rounded-2xl border border-purple-200 bg-white p-3 text-sm leading-6 outline-none focus:ring-2 focus:ring-purple-300 disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={fillFromPromotionalCopy}
                  disabled={!editable || !form.description_tc.trim()}
                  className="mt-3 rounded-full bg-purple-700 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
                >
                  從宣傳稿補入空白欄位
                </button>
                <p className="mt-2 text-xs leading-5 text-slate-600">
                  不會覆蓋已填資料或自動發布。請確認所有資料、圖片使用權及審批要求。
                </p>
              </div>
              <p className="md:col-span-2 text-sm font-black text-slate-800">方式 B：逐項填寫／確認活動資料</p>
              <Input
                label="活動名稱（繁中）"
                value={form.title_tc}
                onChange={(value) => updateField("title_tc", value)}
              />
              <Input
                label="活动名称（简中）"
                value={form.title_sc}
                onChange={(value) => updateField("title_sc", value)}
              />
              <Input
                label="Event title (English)"
                value={form.title_en}
                onChange={(value) => updateField("title_en", value)}
              />
              <Input
                label="活動分類"
                value={form.activity_category}
                onChange={(value) => updateField("activity_category", value)}
              />
              <div className="md:col-span-2 rounded-2xl border border-purple-100 bg-purple-50/70 p-4">
                <label htmlFor="hkff-category-icon" className="block text-sm font-black text-purple-950">
                  Calendar Icon · 快速選擇分類
                </label>
                <p className="mt-1 text-xs leading-5 text-purple-800">
                  可直接選擇統一圖示分類，亦可保留上方原有文字分類。正式日曆優先顯示已審批活動封面縮圖；未有圖片時自動使用此分類圖示。
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <select
                    id="hkff-category-icon"
                    value={CALENDAR_EVENT_ICONS.some((icon) => icon.id === form.activity_category) ? form.activity_category : ""}
                    disabled={!editable}
                    onChange={(event) => {
                      if (event.target.value) updateField("activity_category", event.target.value);
                    }}
                    className="min-w-0 flex-1 rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-700 disabled:opacity-50"
                  >
                    <option value="">保留原有分類／自訂文字</option>
                    {CALENDAR_EVENT_ICONS.map((icon) => (
                      <option key={icon.id} value={icon.id}>
                        {icon.emoji} {icon.label}
                      </option>
                    ))}
                  </select>
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl ring-1 ring-purple-100"
                    style={{ backgroundColor: `${getCalendarEventIcon({ category: form.activity_category, title: form.title_tc }).color}1A` }}
                    role="img"
                    aria-label={getCalendarEventIcon({ category: form.activity_category, title: form.title_tc }).label}
                    title={getCalendarEventIcon({ category: form.activity_category, title: form.title_tc }).label}
                  >
                    {getCalendarEventIcon({ category: form.activity_category, title: form.title_tc }).emoji}
                  </div>
                </div>
              </div>
              <Input
                label="主辦方"
                value={form.organizer_name}
                onChange={(value) => updateField("organizer_name", value)}
                placeholder={merchant?.business_name || "例如：主辦機構名稱"}
              />

              <div className="md:col-span-2 rounded-3xl border border-purple-200 bg-purple-50 p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-sm font-black text-purple-950">適合年齡及活動環境</h3>
                    <p className="mt-1 text-xs leading-5 text-purple-800">
                      年齡會顯示在 Event Card / Detail Page。可揀年齡層，亦可填最小／最大年齡。若官方資料完全沒有年齡限制說明，請選「主辦方未註明」；不要自行估成「所有年齡」。
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-[11px] font-black text-purple-700 ring-1 ring-purple-100">
                    發布必填
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {AGE_GROUP_OPTIONS.map((option) => {
                    const selected = form.age_groups.includes(option);
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() =>
                          updateAgeGroup(option)
                        }
                        className={[
                          "rounded-full px-3 py-2 text-xs font-black transition",
                          selected
                            ? "bg-purple-700 text-white"
                            : "bg-white text-purple-700 ring-1 ring-purple-200 hover:bg-purple-100",
                        ].join(" ")}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Input
                    label="最小年齡（歲，可選）"
                    type="number"
                    value={form.age_min}
                    onChange={(value) => updateAgeNumber("age_min", value)}
                    placeholder="例如 3"
                  />
                  <Input
                    label="最大年齡（歲，可選）"
                    type="number"
                    value={form.age_max}
                    onChange={(value) => updateAgeNumber("age_max", value)}
                    placeholder="例如 8"
                  />
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-white px-4 py-3 text-xs font-black text-slate-700 ring-1 ring-slate-200">
                    <input
                      type="checkbox"
                      checked={form.is_sen_friendly}
                      onChange={(event) => updateField("is_sen_friendly", event.target.checked)}
                      className="h-4 w-4 accent-purple-700"
                    />
                    SEN 友善
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-white px-4 py-3 text-xs font-black text-slate-700 ring-1 ring-slate-200">
                    <input
                      type="checkbox"
                      checked={form.is_indoor}
                      onChange={(event) => updateField("is_indoor", event.target.checked)}
                      className="h-4 w-4 accent-purple-700"
                    />
                    室內活動
                  </label>
                </div>

                <p className="mt-4 text-xs font-bold leading-5 text-purple-800">
                  Google Event rich result 主要依賴活動名稱、日期及真實地址；年齡屬 HK Family Fun
                  平台完整度欄位，方便家長篩選。
                </p>
              </div>
              <Textarea
                label="短簡介（繁中）"
                value={form.short_description_tc}
                onChange={(value) => updateField("short_description_tc", value)}
              />
              <Textarea
                label="短简介（简中）"
                value={form.short_description_sc}
                onChange={(value) => updateField("short_description_sc", value)}
              />
              <Textarea
                label="Short description (English)"
                value={form.short_description_en}
                onChange={(value) => updateField("short_description_en", value)}
              />
              <Input
                label="標籤"
                value={form.tags}
                onChange={(value) => updateField("tags", value)}
                placeholder="AIRSIDE, 親子活動, 健康活動"
              />
            </Section>
          ) : null}

          {step === 1 ? (
            <Section title="Step 2：時間及地點" desc="日期、時間、完整地址和 Google Map 會直接影響家長搜尋及 Google Event 資料品質。">
              <Input
                label="開始日期"
                type="date"
                value={form.start_date}
                onChange={(value) => updateField("start_date", value)}
              />
              <Input
                label="結束日期"
                type="date"
                value={form.end_date}
                onChange={(value) => updateField("end_date", value)}
              />

              <label className="block">
                <span className="mb-2 block text-sm font-black text-slate-700">
                  活動日期模式
                </span>
                <select
                  value={form.recurrence_type}
                  onChange={(event) =>
                    updateField(
                      "recurrence_type",
                      event.target.value === "weekly" ? "weekly" : "none",
                    )
                  }
                  className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100"
                >
                  <option value="none">單次／連續日期</option>
                  <option value="weekly">每週重複</option>
                </select>
              </label>

              {form.recurrence_type === "weekly" ? (
                <div className="md:col-span-2 rounded-3xl border border-purple-200 bg-purple-50 p-5">
                  <p className="text-sm font-black text-purple-950">每週重複設定</p>
                  <p className="mt-1 text-xs leading-5 text-purple-800">
                    開始及結束日期定義有效期間；只會喺你揀嘅星期出現。公眾假期或特別日子可用額外／例外日期調整。
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {WEEKDAY_OPTIONS.map((day) => {
                      const selected = form.recurrence_weekdays.includes(day.value);
                      return (
                        <button
                          key={day.value}
                          type="button"
                          onClick={() =>
                            updateField(
                              "recurrence_weekdays",
                              toggleWeekday(form.recurrence_weekdays, day.value),
                            )
                          }
                          className={[
                            "h-10 w-10 rounded-full text-sm font-black transition",
                            selected
                              ? "bg-purple-700 text-white"
                              : "border border-purple-200 bg-white text-purple-700 hover:bg-purple-100",
                          ].join(" ")}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <Input
                      label="額外日期（可選）"
                      value={form.recurrence_include_dates}
                      onChange={(value) => updateField("recurrence_include_dates", value)}
                      placeholder="2026-10-01, 2026-10-07"
                    />
                    <Input
                      label="例外／暫停日期（可選）"
                      value={form.recurrence_exclude_dates}
                      onChange={(value) => updateField("recurrence_exclude_dates", value)}
                      placeholder="2026-10-01, 2026-12-25"
                    />
                  </div>

                  <div className="mt-4">
                    <Input
                      label="公開重複說明"
                      value={form.recurrence_note}
                      onChange={(value) => updateField("recurrence_note", value)}
                      placeholder="例如：逢星期三（公眾假期除外）"
                    />
                  </div>
                </div>
              ) : (
                <div className="md:col-span-2 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-bold text-amber-950">
                    連續日期活動：休館／取消日期（如適用）
                  </p>
                  <p className="mt-1 mb-3 text-xs leading-5 text-amber-900">
                    如果活動期間有個別日期不開放，請填入 YYYY-MM-DD，以逗號分隔。這些日期不會出現在「今日活動」及日曆。
                  </p>
                  <Input
                    label="休館／取消日期（可選）"
                    value={form.recurrence_exclude_dates}
                    onChange={(value) => updateField("recurrence_exclude_dates", value)}
                    placeholder="2026-10-19, 2026-10-20"
                  />
                </div>
              )}
              <Input
                label="開始時間"
                type="time"
                value={form.start_time}
                onChange={(value) => updateField("start_time", value)}
              />
              <Input
                label="結束時間"
                type="time"
                value={form.end_time}
                onChange={(value) => updateField("end_time", value)}
              />
              <Input
                label="場地名稱（繁中）"
                value={form.venue_name}
                onChange={(value) => updateField("venue_name", value)}
              />
              <Input
                label="场地名称（简中）"
                value={form.venue_name_sc}
                onChange={(value) => updateField("venue_name_sc", value)}
              />
              <Input
                label="Venue name (English)"
                value={form.venue_name_en}
                onChange={(value) => updateField("venue_name_en", value)}
              />
              <Input
                label="詳細地址（繁中）＊發布必填"
                value={form.address}
                onChange={(value) => updateField("address", value)}
              />
              <Input
                label="详细地址（简中）"
                value={form.address_sc}
                onChange={(value) => updateField("address_sc", value)}
              />
              <Input
                label="Address (English)"
                value={form.address_en}
                onChange={(value) => updateField("address_en", value)}
              />
              <Input
                label="地區"
                value={form.area}
                onChange={(value) => updateField("area", value)}
              />
              <Input
                label="分區"
                value={form.district}
                onChange={(value) => updateField("district", value)}
              />
              <Input
                label="港鐵站"
                value={form.mtr_station}
                onChange={(value) => updateField("mtr_station", value)}
              />
              <Input
                label="Google Map URL"
                value={form.google_map_url}
                onChange={(value) => updateField("google_map_url", value)}
              />
              <Input
                label="Google Map Embed URL"
                value={form.google_map_embed_url}
                onChange={(value) => updateField("google_map_embed_url", value)}
              />
            </Section>
          ) : null}

          {step === 2 ? (
            <Section
              title="Step 3：Smart Image Manager"
              desc="拖拉封面可調整位置；拖拉圖片卡可改排序。第一張會自動成為封面。"
            >
              <div className="md:col-span-2 rounded-3xl border border-purple-200 bg-purple-50 p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h3 className="text-xl font-black text-purple-950">一次上載圖片</h3>
                    <p className="mt-1 text-sm leading-6 text-purple-800">
                      可一次選擇多張圖片。最多 {MAX_IMAGES} 張，目前已有{" "}
                      {orderedImages.length} 張，仍可新增 {remainingSlots} 張。
                    </p>
                  </div>

                  <label
                    className={[
                      "inline-flex cursor-pointer items-center justify-center rounded-full px-5 py-3 text-sm font-black text-white",
                      remainingSlots > 0 && !uploading
                        ? "bg-purple-700 hover:bg-purple-800"
                        : "cursor-not-allowed bg-slate-300",
                    ].join(" ")}
                  >
                    {uploading ? "上載中..." : "選擇圖片"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={remainingSlots === 0 || uploading}
                      className="hidden"
                      onChange={handleMultipleFileChange}
                    />
                  </label>
                </div>

                <div className="mt-4 rounded-2xl border border-purple-200 bg-white/70 p-4 text-sm leading-6 text-purple-900">
                  <p className="font-black">圖片規則</p>
                  <p>
                    第一張 = 封面；其餘 = Gallery。拖拉圖片可改排序。系統會自動去重。
                    建議 JPG / PNG / WebP，單張 8MB 以下。
                  </p>
                </div>
              </div>

              {form.cover_image_url ? (
                <div className="md:col-span-2 rounded-3xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-col gap-5 xl:flex-row">
                    <div className="xl:w-[62%]">
                      <h3 className="text-lg font-black text-slate-950">拖拉封面裁切</h3>
                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        用 mouse 直接拖動圖片位置。滾輪可放大縮小。Gallery 會保留完整圖片。
                      </p>

                      <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-slate-100">
                        <div
                          role="button"
                          tabIndex={0}
                          onPointerDown={handleCoverPointerDown}
                          onPointerMove={handleCoverPointerMove}
                          onPointerUp={handleCoverPointerEnd}
                          onPointerCancel={handleCoverPointerEnd}
                          onWheel={handleCoverWheel}
                          className={[
                            "relative aspect-video select-none overflow-hidden bg-slate-200 touch-none",
                            isCropDragging ? "cursor-grabbing" : "cursor-grab",
                          ].join(" ")}
                        >
                          <img
                            src={form.cover_image_url}
                            alt="封面裁切預覽"
                            draggable={false}
                            className="h-full w-full select-none object-cover transition-transform duration-100"
                            style={coverCropStyle(form)}
                          />

                          <div className="pointer-events-none absolute inset-0 rounded-none ring-1 ring-inset ring-black/5" />

                          <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/65 px-3 py-1 text-xs font-black text-white">
                            拖拉圖片可移動封面位置
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex-1 space-y-4">
                      <h3 className="text-lg font-black text-slate-950">封面微調</h3>

                      <Slider
                        label={`放大 ${form.cover_image_zoom.toFixed(2)}x`}
                        min={1}
                        max={2.5}
                        step={0.05}
                        value={form.cover_image_zoom}
                        onChange={(value) => updateField("cover_image_zoom", value)}
                      />

                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                        <p className="font-black text-slate-800">目前位置</p>
                        <p>左右：{form.cover_image_offset_x}%</p>
                        <p>上下：{form.cover_image_offset_y}%</p>
                      </div>

                      <button
                        type="button"
                        onClick={resetCoverCrop}
                        className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-black text-slate-700 hover:bg-slate-50"
                      >
                        重設裁切
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="md:col-span-2 rounded-3xl border border-slate-200 bg-white p-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h3 className="text-xl font-black text-slate-950">
                      圖片庫 {orderedImages.length} / {MAX_IMAGES}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      拖拉圖片卡可改排序。拖到第一張會即時成為封面。
                    </p>
                  </div>

                  {orderedImages.length ? (
                    <button
                      type="button"
                      onClick={() => setImageOrder([])}
                      className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-black text-rose-700 hover:bg-rose-100"
                    >
                      清空全部圖片
                    </button>
                  ) : null}
                </div>

                {orderedImages.length ? (
                  <div className="mt-5 grid gap-4 lg:grid-cols-2">
                    {orderedImages.map((image, index) => {
                      const isDragging = draggingImageIndex === index;
                      const isDropTarget =
                        dragOverImageIndex === index && draggingImageIndex !== null;

                      return (
                        <div
                          key={`${image}-${index}`}
                          draggable
                          onDragStart={(event) => handleImageDragStart(event, index)}
                          onDragOver={(event) => handleImageDragOver(event, index)}
                          onDrop={(event) => handleImageDrop(event, index)}
                          onDragEnd={handleImageDragEnd}
                          className={[
                            "rounded-3xl border bg-slate-50 p-3 transition",
                            isDragging
                              ? "scale-[0.98] border-purple-500 opacity-60 ring-4 ring-purple-100"
                              : isDropTarget
                              ? "border-purple-500 ring-4 ring-purple-100"
                              : "border-slate-200 hover:border-purple-300",
                          ].join(" ")}
                        >
                          <div className="flex flex-col gap-4 sm:flex-row">
                            <div className="relative flex aspect-[4/3] w-full cursor-grab items-center justify-center rounded-2xl bg-white p-2 active:cursor-grabbing sm:w-56">
                              <img
                                src={image}
                                alt={`活動圖片 ${index + 1}`}
                                draggable={false}
                                className="max-h-full max-w-full rounded-xl object-contain"
                              />

                              <div className="absolute left-3 top-3 rounded-full bg-black/65 px-3 py-1 text-xs font-black text-white">
                                拖拉排序
                              </div>
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap gap-2">
                                <span
                                  className={
                                    index === 0
                                      ? "rounded-full bg-purple-700 px-3 py-1 text-xs font-black text-white"
                                      : "rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600"
                                  }
                                >
                                  {index === 0 ? "封面" : `圖片 ${index + 1}`}
                                </span>
                                {index === 0 ? (
                                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-700">
                                    用於活動卡
                                  </span>
                                ) : null}
                              </div>

                              <p className="mt-3 truncate text-xs font-bold text-slate-400">
                                {image}
                              </p>

                              <div className="mt-4 grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setAsCover(image)}
                                  disabled={index === 0}
                                  className="rounded-xl bg-purple-700 px-3 py-2 text-xs font-black text-white disabled:bg-slate-300"
                                >
                                  設為封面
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void removeImage(image)}
                                  disabled={!editable}
                                  className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-black text-white hover:bg-rose-700"
                                >
                                  移除
                                </button>
                              </div>

                              <p className="mt-3 text-xs leading-5 text-slate-500">
                                {index === 0
                                  ? "這張是公開頁及活動卡封面。"
                                  : "可直接拖到第一位成為封面。"}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                    <p className="text-lg font-black text-slate-800">暫時未有圖片</p>
                    <p className="mt-2 text-sm text-slate-500">
                      請按上方「選擇圖片」上載。第一張會自動成為封面。
                    </p>
                  </div>
                )}
              </div>

              <div className="md:col-span-2 rounded-3xl border border-slate-200 bg-white p-5">
                <button
                  type="button"
                  onClick={() => setShowAdvancedUrls((value) => !value)}
                  className="flex w-full items-center justify-between text-left"
                >
                  <div>
                    <h3 className="text-lg font-black text-slate-950">
                      進階：圖片 URL 備用欄位
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      一般商戶不需要填。只在圖片由外部網站或 server-side import
                      帶入時使用。
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">
                    {showAdvancedUrls ? "收起" : "展開"}
                  </span>
                </button>

                {showAdvancedUrls ? (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <Input
                      label="封面圖片 URL"
                      value={form.cover_image_url}
                      onChange={(value) => {
                        const nextImages = normalizeImages([value, ...form.gallery_image_urls]);
                        setImageOrder(nextImages);
                      }}
                    />

                    {form.gallery_image_urls.map((image, index) => (
                      <Input
                        key={index}
                        label={`Gallery 圖片 URL ${index + 1}`}
                        value={image}
                        onChange={(value) => addImageFromUrl(value, index)}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            </Section>
          ) : null}

          {step === 3 ? (
            <Section
              title="Step 4：收費、優惠、票種及名額"
              desc="選擇收費模式後，不需要填的欄位會變灰，避免商戶混淆。"
            >
              <div className="md:col-span-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {priceModes.map((mode) => (
                  <button
                    key={mode.key}
                    type="button"
                    onClick={() => updateField("price_display_mode", mode.key)}
                    className={[
                      "rounded-3xl border p-4 text-left transition",
                      form.price_display_mode === mode.key
                        ? "border-purple-500 bg-purple-50 shadow-sm"
                        : "border-slate-200 bg-white hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <p className="text-base font-black text-slate-950">{mode.title}</p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">{mode.desc}</p>
                  </button>
                ))}
              </div>

              <div className="md:col-span-2 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
                <span className="font-black">即時公開顯示：</span>
                {formatPricePreview(form)}
              </div>

              <Input
                label="公開價錢摘要"
                value={form.price_label}
                disabled={isDisabledPriceField(form.price_display_mode, "price_label")}
                onChange={(value) => updateField("price_label", value)}
                placeholder="例如：早鳥優惠價 HK$50（原價 HK$90）"
              />
              <Input
                label="最低 / 固定收費 HK$"
                value={form.min_price}
                disabled={isDisabledPriceField(form.price_display_mode, "min_price")}
                onChange={(value) => updateField("min_price", value)}
              />
              <Input
                label="最高收費 HK$"
                value={form.max_price}
                disabled={isDisabledPriceField(form.price_display_mode, "max_price")}
                onChange={(value) => updateField("max_price", value)}
              />
              <Input
                label="優惠價 HK$"
                value={form.offer_price}
                disabled={isDisabledPriceField(form.price_display_mode, "offer_price")}
                onChange={(value) => updateField("offer_price", value)}
              />
              <Input
                label="原價 HK$"
                value={form.original_price}
                disabled={isDisabledPriceField(form.price_display_mode, "original_price")}
                onChange={(value) => updateField("original_price", value)}
              />
              <Input
                label="名額 / quota 摘要"
                value={form.quota_label}
                disabled={isDisabledPriceField(form.price_display_mode, "quota_label")}
                onChange={(value) => updateField("quota_label", value)}
                placeholder="例如：名額有限，先到先得，額滿即止"
              />
            </Section>
          ) : null}

          {step === 4 ? (
            <Section
              title="Step 5：報名 CTA"
              desc="CTA 會影響家長下一步行動，要清楚分辨官方頁、報名頁、WhatsApp 或無需報名。"
            >
              <div className="md:col-span-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {ctaTypes.map((type) => (
                  <button
                    key={type.key}
                    type="button"
                    onClick={() => {
                      updateField("cta_type", type.key);
                      updateField("cta_label", type.label);
                    }}
                    className={[
                      "rounded-3xl border p-4 text-left transition",
                      form.cta_type === type.key
                        ? "border-purple-500 bg-purple-50 shadow-sm"
                        : "border-slate-200 bg-white hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <p className="font-black text-slate-950">{type.title}</p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">{type.desc}</p>
                  </button>
                ))}
              </div>

              <div className="md:col-span-2 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
                <span className="font-black">即時 CTA 顯示：</span>
                {getCtaPreview(form)}
              </div>

              <Input
                label="CTA 按鈕文字"
                value={form.cta_label}
                onChange={(value) => updateField("cta_label", value)}
              />
              <Input
                label="報名 URL"
                value={form.registration_url}
                disabled={form.cta_type === "none" || form.cta_type === "contact"}
                onChange={(value) => updateField("registration_url", value)}
              />
              <Input
                label="Booking URL"
                value={form.booking_url}
                disabled={form.cta_type === "none" || form.cta_type === "contact"}
                onChange={(value) => updateField("booking_url", value)}
              />
              <Input
                label="官方活動頁"
                value={form.official_url}
                disabled={form.cta_type === "none"}
                onChange={(value) => updateField("official_url", value)}
              />
              <Input
                label="來源 URL"
                value={form.source_url}
                onChange={(value) => updateField("source_url", value)}
              />
              <Input
                label="聯絡電話"
                value={form.contact_phone}
                disabled={form.cta_type !== "contact"}
                onChange={(value) => updateField("contact_phone", value)}
              />
              <Input
                label="聯絡 Email"
                value={form.contact_email}
                disabled={form.cta_type !== "contact"}
                onChange={(value) => updateField("contact_email", value)}
              />
              <Input
                label="WhatsApp"
                value={form.whatsapp}
                disabled={form.cta_type !== "whatsapp" && form.cta_type !== "contact"}
                onChange={(value) => updateField("whatsapp", value)}
              />
            </Section>
          ) : null}

          {step === 5 ? (
            <Section
              title="Step 6：內容細節及提交"
              desc="最後檢查活動內容、注意事項、主辦資料及完整度。"
            >
              <Textarea
                label="詳細介紹（繁中）"
                value={form.description_tc}
                onChange={(value) => updateField("description_tc", value)}
              />
              <Textarea
                label="详细介绍（简中）"
                value={form.description_sc}
                onChange={(value) => updateField("description_sc", value)}
              />
              <Textarea
                label="Detailed description (English)"
                value={form.description_en}
                onChange={(value) => updateField("description_en", value)}
              />
              <Textarea
                label="活動亮點（繁中）"
                value={form.highlights}
                onChange={(value) => updateField("highlights", value)}
              />
              <Textarea
                label="活动亮点（简中）"
                value={form.highlights_sc}
                onChange={(value) => updateField("highlights_sc", value)}
              />
              <Textarea
                label="Highlights (English)"
                value={form.highlights_en}
                onChange={(value) => updateField("highlights_en", value)}
              />
              <Textarea
                label="注意事項（繁中）"
                value={form.terms}
                onChange={(value) => updateField("terms", value)}
              />
              <Textarea
                label="注意事项（简中）"
                value={form.terms_sc}
                onChange={(value) => updateField("terms_sc", value)}
              />
              <Textarea
                label="Important notes (English)"
                value={form.terms_en}
                onChange={(value) => updateField("terms_en", value)}
              />
              <Textarea
                label="家長提示（繁中）"
                value={form.parent_note_tc}
                onChange={(value) => updateField("parent_note_tc", value)}
              />
              <Textarea
                label="家长提示（简中）"
                value={form.parent_note_sc}
                onChange={(value) => updateField("parent_note_sc", value)}
              />
              <Textarea
                label="Parent note (English)"
                value={form.parent_note_en}
                onChange={(value) => updateField("parent_note_en", value)}
              />
              <Textarea
                label="安全提示（繁中）"
                value={form.safety_note_tc}
                onChange={(value) => updateField("safety_note_tc", value)}
              />
              <Textarea
                label="安全提示（简中）"
                value={form.safety_note_sc}
                onChange={(value) => updateField("safety_note_sc", value)}
              />
              <Textarea
                label="Safety note (English)"
                value={form.safety_note_en}
                onChange={(value) => updateField("safety_note_en", value)}
              />
              <Textarea
                label="取消及退款政策（繁中）"
                value={form.cancellation_policy_tc}
                onChange={(value) => updateField("cancellation_policy_tc", value)}
              />
              <Textarea
                label="取消及退款政策（简中）"
                value={form.cancellation_policy_sc}
                onChange={(value) => updateField("cancellation_policy_sc", value)}
              />
              <Textarea
                label="Cancellation & refund policy (English)"
                value={form.cancellation_policy_en}
                onChange={(value) => updateField("cancellation_policy_en", value)}
              />
              <Textarea
                label="備註"
                value={form.remarks}
                onChange={(value) => updateField("remarks", value)}
              />
            </Section>
          ) : null}

          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep((current) => Math.max(0, current - 1))}
                className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-black text-slate-700 hover:bg-slate-50"
              >
                上一步
              </button>

              <p className="text-sm font-black text-slate-500">
                Step {step + 1} / {steps.length}
              </p>

              {step < steps.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((current) => Math.min(steps.length - 1, current + 1))}
                  className="rounded-full bg-purple-700 px-5 py-2 text-sm font-black text-white hover:bg-purple-800"
                >
                  下一步
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => saveEvent()}
                  disabled={saving}
                  className="rounded-full bg-slate-950 px-5 py-2 text-sm font-black text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  儲存草稿
                </button>
              )}
            </div>
          </div>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-black text-purple-700">即時 Preview</p>
                <p className="mt-1 text-sm font-bold text-slate-500">
                  狀態：{statusLabel(eventRecord.status)}
                </p>
              </div>
              <div className="rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-700">
                家長看到的大約效果
              </div>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPreviewMode("card")}
                className={[
                  "rounded-full px-3 py-2 text-xs font-black",
                  previewMode === "card" ? "bg-purple-700 text-white" : "bg-slate-100 text-slate-600",
                ].join(" ")}
              >
                Card
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("detail")}
                className={[
                  "rounded-full px-3 py-2 text-xs font-black",
                  previewMode === "detail"
                    ? "bg-purple-700 text-white"
                    : "bg-slate-100 text-slate-600",
                ].join(" ")}
              >
                Detail
              </button>
            </div>

            <PreviewCard form={form} images={orderedImages} mode={previewMode} />
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-950">公開頁關鍵資料</h2>
              <span
                className={[
                  "rounded-full px-3 py-1 text-xs font-black",
                  ready.score >= 80
                    ? "bg-emerald-50 text-emerald-700"
                    : ready.score >= 60
                    ? "bg-amber-50 text-amber-700"
                    : "bg-rose-50 text-rose-700",
                ].join(" ")}
              >
                {ready.score}%
              </span>
            </div>

            <div className="mt-4 space-y-2">
              {ready.checks.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm"
                >
                  <span className="font-black text-slate-500">{item.label}</span>
                  <span
                    className={[
                      "font-black",
                      item.done ? "text-emerald-700" : "text-rose-700",
                    ].join(" ")}
                  >
                    {item.done ? "已完成" : "未完成"}
                  </span>
                </div>
              ))}
            </div>

            {ready.criticalMissing.length ? (
              <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-800">
                <p className="font-black">提交前必須補齊：</p>
                <p>{ready.criticalMissing.join("、")}</p>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
                發布必需資料已齊，可以提交審批。
              </div>
            )}

            <div className="mt-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs font-bold leading-5 text-blue-800">
              <p>Google Event / 分享準備：{ready.googleEventReady ? "已完成" : "仍要補資料"}</p>
              {ready.warningMissing.length ? (
                <p className="mt-1">建議改善：{ready.warningMissing.join("、")}</p>
              ) : null}
            </div>
          </div>

          <div className="rounded-3xl border border-purple-200 bg-purple-50 p-5 text-sm leading-6 text-purple-900">
            <p className="font-black">新版圖片操作</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>直接拖拉封面圖片調整顯示位置。</li>
              <li>拖拉圖片卡改排序。</li>
              <li>第一張圖片自動成為封面。</li>
              <li>不需要再用上移 / 下移按鈕。</li>
            </ul>
          </div>
        </aside>
      </section>
    </main>
  );
}

function PreviewCard({
  form,
  images,
  mode,
}: {
  form: FormState;
  images: string[];
  mode: "card" | "detail";
}) {
  const hero = form.cover_image_url || images[0] || "";

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className={mode === "detail" ? "aspect-video bg-slate-50" : "aspect-[4/3] bg-slate-50"}>
        {hero ? (
          <div className="relative h-full w-full overflow-hidden bg-slate-100">
            <img
              src={hero}
              alt={form.title_tc || "活動圖片"}
              className="h-full w-full object-cover transition-transform duration-200"
              style={coverCropStyle(form)}
            />
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-purple-50 to-pink-50 text-5xl">
            親
          </div>
        )}
      </div>

      <div className="p-5">
        <div className="mb-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-black text-purple-700">
            {form.activity_category || "親子活動"}
          </span>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-700">
            {statusLabel("draft")}
          </span>
        </div>

        <h3 className="text-xl font-black leading-snug text-slate-950">
          {form.title_tc || "未命名活動"}
        </h3>

        <p className={mode === "detail" ? "mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600" : "mt-3 line-clamp-3 text-sm leading-6 text-slate-600"}>
          {(mode === "detail" ? form.description_tc || form.short_description_tc : form.short_description_tc || form.description_tc) || "活動簡介會顯示在這裡。"}
        </p>

        <div className="mt-4 grid gap-2 text-xs text-slate-600">
          <PreviewRow
            label="日期"
            value={`${form.start_date || "未填"}${form.end_date ? ` 至 ${form.end_date}` : ""}`}
          />
          <PreviewRow label="地點" value={form.venue_name || form.address || "未填"} />
          <PreviewRow
            label="年齡"
            value={
              form.age_groups.join("、") ||
              (form.age_min || form.age_max
                ? `${form.age_min || "0"}–${form.age_max || "+"}歲`
                : "未填")
            }
          />
          <PreviewRow
            label="友善"
            value={[
              form.is_sen_friendly ? "SEN 友善" : "",
              form.is_indoor ? "室內" : "",
            ].filter(Boolean).join("・") || "一般"}
          />
          <PreviewRow label="收費" value={formatPricePreview(form)} />
          <PreviewRow label="報名方式" value={getCtaPreview(form)} />
        </div>

        {mode === "detail" && images.length ? (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {images.slice(0, 5).map((image, index) => (
              <div key={`${image}-${index}`} className="aspect-video overflow-hidden rounded-xl bg-slate-50">
                <img
                  src={image}
                  alt={`Gallery ${index + 1}`}
                  className="h-full w-full object-contain"
                />
              </div>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          className="mt-5 w-full rounded-2xl bg-purple-700 px-4 py-3 text-sm font-black text-white"
        >
          {getCtaPreview(form)}
        </button>
      </div>
    </div>
  );
}

function Section({
  title,
  desc,
  children,
}: {
  title: string;
  desc: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-2xl font-black tracking-tight text-slate-950">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">{desc}</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

function Input({
  label,
  value,
  onChange,
  type = "text",
  disabled = false,
  placeholder = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <label className={disabled ? "opacity-45" : ""}>
      <span className="text-xs font-black text-slate-600">{label}</span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={[
          "mt-1 w-full rounded-2xl border px-4 py-3 text-sm outline-none",
          disabled
            ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
            : "border-slate-300 bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-100",
        ].join(" ")}
      />
      {disabled ? (
        <span className="mt-1 block text-xs font-bold text-slate-400">
          目前模式不需要填此欄。
        </span>
      ) : null}
    </label>
  );
}

function Textarea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="md:col-span-2">
      <span className="text-xs font-black text-slate-600">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 min-h-32 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100"
      />
    </label>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-black text-slate-600">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 w-full accent-purple-700"
      />
    </label>
  );
}

function PreviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[80px_1fr] gap-2 rounded-2xl bg-slate-50 px-3 py-2">
      <span className="font-black text-slate-400">{label}</span>
      <span className="font-bold text-slate-800">{value}</span>
    </div>
  );
}