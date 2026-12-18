import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { preflightEditorialReview } from "./relaunch-editorial-preflight.mjs";

const source = readFileSync("lib/events/recurrence.ts", "utf8");
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const runtime = { exports: {} };
runInNewContext(js, { exports: runtime.exports, module: runtime, Date, String, Number, Array }, { timeout: 3000 });
const { eventOccursOn, eventOccursInRange } = runtime.exports;
const schedule = {
  startDate: "2026-10-01",
  endDate: "2026-10-31",
  recurrenceType: "weekly",
  recurrenceWeekdays: [5, 6, 0],
  recurrenceIncludeDates: ["2026-10-19", "2026-10-17"],
  recurrenceExcludeDates: ["2026-10-17", "2026-10-18"],
};
assert.equal(eventOccursOn(schedule, "2026-10-16"), true, "Friday active");
assert.equal(eventOccursOn(schedule, "2026-10-17"), false, "Cancelled Saturday overrides inclusion");
assert.equal(eventOccursOn(schedule, "2026-10-18"), false, "Cancelled Sunday hidden");
assert.equal(eventOccursOn(schedule, "2026-10-19"), true, "Explicit Monday inclusion");
assert.equal(eventOccursOn(schedule, "2026-10-20"), false, "Ordinary Tuesday hidden");
assert.equal(eventOccursOn(schedule, "2026-11-01"), false, "Outside end date hidden");
assert.equal(eventOccursInRange(schedule, "2026-10-17", "2026-10-18"), false, "Closed weekend absent in calendar");
assert.equal(eventOccursInRange(schedule, "2026-10-17", "2026-10-19"), true, "Special opening visible");
const multiDay = {
  startDate: "2026-10-17", endDate: "2026-10-19",
  recurrenceType: "none", recurrenceExcludeDates: ["2026-10-17", "2026-10-18"],
};
assert.equal(eventOccursOn(multiDay, "2026-10-17"), false, "Non-weekly closure hidden");
assert.equal(eventOccursOn(multiDay, "2026-10-18"), false, "Second non-weekly closure hidden");
assert.equal(eventOccursOn(multiDay, "2026-10-19"), true, "Following open day visible");
assert.equal(eventOccursInRange(multiDay, "2026-10-17", "2026-10-18"), false, "Cancelled non-weekly days absent from calendar");
assert.equal(eventOccursInRange(multiDay, "2026-10-17", "2026-10-19"), true, "Remaining open day visible in calendar");
const entirelyClosed = { ...multiDay, recurrenceExcludeDates: ["2026-10-17", "2026-10-18", "2026-10-19"] };
assert.equal(eventOccursInRange(entirelyClosed, "2026-10-17", "2026-10-19"), false, "Fully closed multi-day event absent");
const editor = readFileSync("app/merchant/events/[id]/edit/page.tsx", "utf8");
assert.ok(
  editor.includes('recurrence_exclude_dates: parseDateList(form.recurrence_exclude_dates),'),
  "Editor must persist excluded dates for ordinary multi-day events",
);
assert.ok(
  editor.includes('連續日期活動：休館／取消日期（如適用）') &&
  editor.includes('label="休館／取消日期（可選）"'),
  "Admin and Merchant must be able to set closures in non-weekly mode",
);
console.log("[recurrence-cancellation] PASS: closed days beat inclusions; weekend and special dates are accurate");

// Source-controlled editorial corrections: exercise the real occurrence engine without publishing records.
const review = JSON.parse(readFileSync("docs/relaunch-event-corrections-20261219.json", "utf8"));
assert.equal(review.state, "review_only_not_applied");
assert.equal(new Set(review.corrections.map((row) => row.id)).size, review.corrections.length);
for (const row of review.corrections) {
  assert.ok(row.sources.every((url) => new URL(url).protocol === "https:"));
  assert.equal(row.publication, "awaiting review");
  const updated = { ...row.expected, ...row.patch };
  const museum = row.sources.some((url) => url.includes("hkpm.org.hk/tc/visit/plan-your-visit"));
  const event = { startDate: updated.start_date, endDate: updated.end_date,
    recurrenceType: updated.recurrence_type, recurrenceWeekdays: updated.recurrence_weekdays,
    recurrenceIncludeDates: updated.recurrence_include_dates, recurrenceExcludeDates: updated.recurrence_exclude_dates };
  if (museum) {
    assert.equal(eventOccursOn(event, "2027-02-06"), false);
    assert.equal(eventOccursOn(event, "2027-02-07"), false);
    assert.equal(eventOccursOn(event, "2027-02-09"), true);
    assert.equal(eventOccursOn(event, "2027-02-16"), false);
    assert.equal(eventOccursOn(event, "2026-12-24"), true);
  } else if (row.id.startsWith("d359802f")) {
    assert.equal(eventOccursOn(event, "2026-12-25"), false);
    assert.equal(eventOccursOn(event, "2026-12-26"), false);
    assert.equal(eventOccursOn(event, "2026-12-27"), true);
  } else if (row.id.startsWith("3db9a11b")) {
    assert.equal(eventOccursOn(event, "2026-12-21"), false);
    assert.equal(eventOccursOn(event, "2026-12-22"), true);
  } else if (row.id.startsWith("0f0acf45")) {
    assert.equal(eventOccursOn(event, "2027-01-14"), true);
    assert.equal(eventOccursOn(event, "2027-01-15"), false);
    assert.equal(eventOccursOn(event, "2027-01-16"), false);
    assert.equal(eventOccursOn(event, "2027-01-17"), true);
  }
}
console.log("[editorial-correction] PASS: review-only source-backed records and holiday exception fixtures");

const fixtures = review.corrections.map(c => ({id:c.id,...c.expected}));
const before = JSON.stringify(fixtures);
assert.equal(preflightEditorialReview(review, fixtures, review.checked_hkt).revisionMatched, fixtures.length);
assert.equal(JSON.stringify(fixtures), before);
for (const change of [{updated_at:"stale"},{is_full:true},{end_date:"2020-01-01"}]) {
  const changed=structuredClone(fixtures); Object.assign(changed[0],change);
  assert.equal(preflightEditorialReview(review,changed,review.checked_hkt).revisionMatched,fixtures.length-1);
}
for (const mutate of [m=>m.corrections.push(m.corrections[0]),m=>m.corrections[0].patch.status="published",m=>m.corrections[0].cover_candidate.required_label_tc="photo"]) {
  const invalid=structuredClone(review); mutate(invalid); assert.throws(()=>preflightEditorialReview(invalid,fixtures,review.checked_hkt));
}
console.log("[editorial-preflight] PASS: all candidate revision guards and 6 negative cases");
