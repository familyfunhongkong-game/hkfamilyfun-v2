import { readPublicSearchPages } from "./read-public-search-pages.mjs";
import { normalizeProgrammeIdentity } from "../lib/events/normalize-programme-identity.ts";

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
const request = (path) => fetch(new URL(path, origin), { signal: AbortSignal.timeout(20_000) });
const healthResponse = await request("/api/health");
if (!healthResponse.ok) throw new Error(`Health endpoint returned HTTP ${healthResponse.status}`);
const health = await healthResponse.json();
if (health.ok !== true || health.service !== "hkfamilyfun-v2") throw new Error("Unexpected audit target");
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
  if (event.status !== "published" || !event.start_date || (event.end_date && event.end_date < today)) {
    defects.push("ineligible date or status");
  }
  if (event.is_full === true) defects.push("registration full");
  if (!event.source_url) defects.push("missing source URL");
  if (!normalizeProgrammeIdentity(event.organizer_name)) defects.push("missing organizer");
  const cover = event.cover_image_url;
  const detailPath = `/events/${event.id}`;
  const [page, image] = await Promise.allSettled([
    request(detailPath).then(async (response) => ({
      ok: response.ok && new URL(response.url).pathname === detailPath &&
        (await response.text()).match(/<title>([^<]+)<\/title>/i)?.[1],
    })),
    cover && !/placeholder|fallback|generic/i.test(cover)
      ? request(cover).then(async (response) => {
          const type = response.headers.get("content-type");
          await response.body?.cancel();
          return response.ok && type?.startsWith("image/");
        })
      : null,
  ]);
  if (page.status !== "fulfilled" || !page.value.ok) defects.push("detail HTTP check failed");
  if (image.status !== "fulfilled" || !image.value) defects.push("cover HTTP check failed");
  return { id: event.id, title: event.title_tc, defects };
}

const results = [];
for (let offset = 0; offset < catalogue.events.length; offset += 5) {
  results.push(...await Promise.all(catalogue.events.slice(offset, offset + 5).map(inspect)));
}

const failed = results.filter(({ defects }) => defects.length > 0);
const failedIds = new Set(failed.map(({ id }) => id));
const eligible = catalogue.events.filter(({ id }) => !failedIds.has(id));
const programmeEstimate = new Set(eligible.map((event) =>
  JSON.stringify([normalizeProgrammeIdentity(event.title_tc), normalizeProgrammeIdentity(event.organizer_name)])
)).size;
const eligibleIds = new Set(eligible.map(({ id }) => id));
const missingExpectedIds = [...expectedIds].filter((id) => !eligibleIds.has(id));
console.log(JSON.stringify({
  buildSha: health.buildSha,
  missingExpectedIds,
  origin: origin.origin,
  hongKongDate: today,
  publicRows: catalogue.total,
  structurallyEligibleRows: eligible.length,
  programmeEstimate,
  // An identical programme under the same organizer must count once, even
  // when available at multiple venues, districts or on separate dates.
  uniqueProgrammeRule: "normalized title_tc + organizer_name (venue-independent)",
  threshold,
  failed,
  scope: "HTTP and structural precheck. Programme deduplication, source facts, availability and actual browser rendering require editorial and browser evidence.",
}, null, 2));
if (programmeEstimate < threshold || missingExpectedIds.length > 0 || failed.length > 0) process.exitCode = 1;
