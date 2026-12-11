import { eventSchedule, nextEventOccurrence } from "../lib/events/recurrence.ts";
import { createHash } from "node:crypto";
import { readPublicSearchPages } from "./read-public-search-pages.mjs";
import { programmeKey } from "./catalogue-programme-key.mjs";
import { storedAiCover } from "../lib/events/editorial-cover-location.mjs";

const origin = new URL(process.env.HKFF_AUDIT_ORIGIN ?? "https://www.hkfamilyfun.com");
const threshold = 100;
const expectedBuild = process.env.HKFF_EXPECTED_BUILD_SHA;
const expectedIds = new Set(process.argv.slice(2));
for (const id of expectedIds) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Expected event IDs must be UUIDs");
  }
}
const locales = ["tc", "sc", "en"];
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Hong_Kong",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const normalize = (value) => String(value ?? "").normalize("NFKC").trim().toLowerCase();
const request = async (path, allowStoredCover = false) => {
  const url = new URL(path, origin);
  const stored = allowStoredCover ? storedAiCover(path) : null;
  // Only reviewed production content-addressed images can cross the origin boundary.
  if (url.origin !== origin.origin && stored?.project !== "uiyrbqqvgnfhfdhedmav") {
    throw new Error(`Cross-origin audit request blocked: ${url.origin}`);
  }
  if (url.username || url.password || url.protocol !== "https:") {
    throw new Error("Unsafe audit URL");
  }
  return fetch(url, { redirect: "error", signal: AbortSignal.timeout(20_000) });
};
const healthResponse = await request("/api/health");
if (!healthResponse.ok) throw new Error(`Health endpoint returned HTTP ${healthResponse.status}`);
const health = await healthResponse.json();
if (expectedBuild && health.buildSha !== expectedBuild) {
  throw new Error(`Expected build ${expectedBuild}, received ${health.buildSha ?? "unknown"}`);
}
const catalogue = await readPublicSearchPages(async (query) => {
  const response = await request("/api/public/events/search" + query);
  if (!response.ok) throw new Error(`Public catalogue returned HTTP ${response.status}`);
  return response.json();
});

async function inspect(event) {
  const defects = [];
  if (!locales.every((locale) => normalize(event[`title_${locale}`]) && normalize(event[`description_${locale}`]))) {
    defects.push("missing translation");
  }
  if (event.status !== "published" || !event.start_date) defects.push("ineligible status or missing start date");
  if (event.is_full === true) defects.push("registration full");
  if (!event.source_url) defects.push("missing source URL");
  const cover = event.cover_image_url;
  const detailPath = `/events/${event.id}`;
  const [page, image] = await Promise.allSettled([
    request(detailPath).then(async (response) => ({
      ok: response.ok && new URL(response.url).pathname === detailPath &&
        (await response.text()).match(/<title>([^<]+)<\/title>/i)?.[1],
    })),
    cover && !/placeholder|fallback|generic/i.test(cover) && !/(?:^|\/)fa-eye\.svg(?:[?#]|$)/i.test(cover)
      ? request(cover, true).then(async (response) => {
          const type = response.headers.get("content-type");
          const stored = storedAiCover(cover);
          if (!response.ok || !type?.startsWith("image/") || (stored && type.split(";")[0].trim() !== "image/webp") || !response.body) {
            await response.body?.cancel();
            return null;
          }
          // Bound memory and bytes read even when Content-Length is absent.
          const limit = 8 * 1024 * 1024;
          const reader = response.body.getReader();
          const hash = createHash("sha256");
          let bytes = 0;
          try {
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              bytes += value.byteLength;
              if (bytes > limit) throw new Error("Cover exceeds audit byte limit");
              hash.update(value);
            }
            const digest = bytes ? hash.digest("hex") : null;
            if (stored && digest !== stored.sha256) throw new Error("Stored cover content hash mismatch");
            return digest;
          } finally {
            await reader.cancel().catch(() => {});
            reader.releaseLock();
          }
        })
      : null,
  ]);
  if (page.status !== "fulfilled" || !page.value.ok) defects.push("detail HTTP check failed");
  if (image.status !== "fulfilled" || !image.value) defects.push("cover HTTP check failed");
  return { id: event.id, title: event.title_tc, coverHash: image.status === "fulfilled" ? image.value : null, defects };
}

const skippedPast = catalogue.events.filter(event =>
  event.start_date && !nextEventOccurrence(eventSchedule(event), today));
const skippedPastIds = new Set(skippedPast.map(event => event.id));
const currentEvents = catalogue.events.filter(event => !skippedPastIds.has(event.id));
const results = [];
for (let offset = 0; offset < currentEvents.length; offset += 5) {
  results.push(...await Promise.all(currentEvents.slice(offset, offset + 5).map(inspect)));
}

// Flag shared covers across distinct programmes, not repeat sessions.
const coverGroups = new Map();
for (const event of currentEvents) {
  if (!event.cover_image_url) continue;
  let key;
  try {
    const url = new URL(event.cover_image_url, origin);
    key = url.origin + url.pathname;
  } catch { continue; }
  const programme = programmeKey(event);
  const group = coverGroups.get(key) ?? [];
  group.push({ id: event.id, programme });
  coverGroups.set(key, group);
}
const sharedCoverGroups = [...coverGroups.values()].filter(group =>
  new Set(group.map(item => item.programme)).size > 1);
const sharedCoverIds = new Set(sharedCoverGroups.flatMap(group => group.map(item => item.id)));
for (const result of results) {
  if (sharedCoverIds.has(result.id)) result.defects.push("shared cover across distinct programmes");
}

const hashGroups = new Map();
const eventsById = new Map(currentEvents.map(event => [event.id, event]));
for (const result of results) {
  if (!result.coverHash) continue;
  const event = eventsById.get(result.id);
  const programme = programmeKey(event);
  const group = hashGroups.get(result.coverHash) ?? [];
  group.push({ id: result.id, programme });
  hashGroups.set(result.coverHash, group);
}
const identicalCoverGroups = [...hashGroups.values()].filter(group =>
  new Set(group.map(item => item.programme)).size > 1);
const identicalCoverIds = new Set(identicalCoverGroups.flatMap(group => group.map(item => item.id)));
for (const result of results) {
  if (identicalCoverIds.has(result.id)) result.defects.push("identical cover bytes across distinct programmes");
}

const failed = results.filter(({ defects }) => defects.length > 0);
const failedIds = new Set(failed.map(({ id }) => id));
const eligible = currentEvents.filter(({ id }) => !failedIds.has(id));
const programmeEstimate = new Set(eligible.map((event) =>
  programmeKey(event)
)).size;
const eligibleIds = new Set(eligible.map(({ id }) => id));
const missingExpectedIds = [...expectedIds].filter((id) => !eligibleIds.has(id) && !skippedPastIds.has(id));
console.log(JSON.stringify({
  buildSha: health.buildSha,
  missingExpectedIds,
  origin: origin.origin,
  hongKongDate: today,
  publicRows: catalogue.total,
  skippedPastIds: [...skippedPastIds],
  structurallyEligibleRows: eligible.length,
  programmeEstimate,
  threshold,
  sharedCoverGroups,
  identicalCoverGroups,
  failed,
  scope: "HTTP and structural precheck. Programme deduplication, source facts, availability and actual browser rendering require editorial and browser evidence.",
}, null, 2));
if (programmeEstimate < threshold || missingExpectedIds.length > 0) process.exitCode = 1;
