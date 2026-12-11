import { readFile } from "node:fs/promises";

const source = await readFile("app/merchant/events/[id]/preview/page.tsx", "utf8");

const requiredSignals = [
  "activity_category",
  "venue_name?: string",
  "address?: string",
  "price_display_mode",
  "price_label",
  "priceValueText",
  "max_price",
  "offer_price",
  "age_min",
  "age_max",
  "is_sen_friendly",
  "is_indoor",
  "booking_url",
  "official_url",
  "cta_type",
  "cta_label",
  "formatAge(event)",
  "event.venue_name || event.venue_name_tc",
  "event.address || event.address_tc",
  "event.cta_label || event.cta_text",
  "<EventCopy text={description}",
  "<EventCopy text={highlights}",
  "<EventCopy text={terms}",
  "<EventOriginalImageLink src={selectedImage?.url}",
  "if (event.is_full === true) return null;",
];

let failed = false;

for (const signal of requiredSignals) {
  if (!source.includes(signal)) {
    console.error(`[merchant-preview] missing current-schema signal: ${signal}`);
    failed = true;
  }
}

const categoryFunctionStart = source.indexOf("function getCategoryLabel");
const activityCategoryIndex = source.indexOf(
  'safeText(event.activity_category, "")',
  categoryFunctionStart,
);
const legacyCategoryIndex = source.indexOf(
  'safeText(event.category, "")',
  categoryFunctionStart,
);

if (
  categoryFunctionStart < 0 ||
  activityCategoryIndex < 0 ||
  legacyCategoryIndex < 0 ||
  activityCategoryIndex > legacyCategoryIndex
) {
  console.error("[merchant-preview] activity_category must take precedence over legacy category");
  failed = true;
}

if (failed) process.exit(1);

console.log(
  "[merchant-preview] OK — preview consumes current edit/public event schema including price, location, age, accessibility and CTA fields.",
);

const editor = await readFile("app/merchant/events/[id]/edit/page.tsx","utf8");
const renderer = await readFile("components/events/EventCopy.tsx","utf8");
const copyEditor = await readFile("components/events/EventCopyEditor.tsx","utf8");
for (const signal of ["data-testid=\"event-save-preview\"","await saveEvent()","<EventCopyEditor","<EventCopy text={form.description_tc","key: \"mixed\""]) if (!editor.includes(signal)) throw Error("Missing merchant editor contract: "+signal);
for (const signal of ["whitespace-pre-wrap","[overflow-wrap:anywhere]","eventCopyTokens(text)","target=\"_blank\"","rel=\"noopener noreferrer\""]) if (!renderer.includes(signal)) throw Error("Missing shared text/image contract: "+signal);
if (renderer.includes("dangerouslySetInnerHTML") || copyEditor.includes("dangerouslySetInnerHTML")) throw Error("Untrusted rich HTML must never execute");
if (!copyEditor.includes("selectionStart") || !copyEditor.includes("setSelectionRange") || !copyEditor.includes("e.target.value") || !copyEditor.includes("onPaste={paste}") || !copyEditor.includes("extractClipboardEventCopy")) throw Error("Emoji insertion and native paste contract missing");
console.log("PASS shared copy renderer, emoji insertion, mixed-price option, save-before-preview and original image link contract");

const {createHash}=await import("node:crypto");
const manifest=JSON.parse(await readFile("assets/editorial-cover-source/canto-mas-official-20261211.json","utf8"));
const bytes=await readFile("public"+manifest.path);
if(bytes.length!==manifest.bytes || createHash("sha256").update(bytes).digest("hex")!==manifest.sha256)throw Error("Organizer-supplied poster changed");
console.log("PASS exact organizer-supplied poster bytes");

await import("./test-event-copy-paste.mjs");
