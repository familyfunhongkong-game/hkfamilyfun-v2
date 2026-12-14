import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function importPureTs(path) {
  const source = readFileSync(path, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const runtime = { exports: {} };
  runInNewContext(compiled, {
    module: runtime,
    exports: runtime.exports,
    Intl,
    Date,
    Number,
    String,
    require: (name) => {
      if (name === "@/lib/events/calendar-icons") return importPureTs("lib/events/calendar-icons.ts");
      if (name === "@/lib/i18n/config") return {
        uiText: (locale, tc, sc, en) => locale === "en" ? en : locale === "zh-Hans" ? sc : tc,
      };
      throw new Error("Unexpected dependency: " + name);
    },
  }, { timeout: 3000 });
  return runtime.exports;
}

const { formatEventCardDate } = importPureTs("lib/events/card-date.ts");
const acrossYears = formatEventCardDate("2026-04-23", "2027-03-10", "zh-Hant");
assert.match(acrossYears, /2026/);
assert.match(acrossYears, /2027/);
const featuredCross = formatEventCardDate("2026-04-23", "2027-03-10", "zh-Hant", true);
assert.equal(featuredCross, "2026年4月23日 – 2027年3月10日");
assert.equal(formatEventCardDate("2026-10-24", undefined, "zh-Hant", true), "10月24日");
assert.equal(formatEventCardDate("2026-10-24", "2026-10-25", "zh-Hant", true), "10月24日 – 10月25日");
assert.equal(formatEventCardDate("2026-02-30", undefined, "zh-Hant", true), "日期待定");
assert.equal(formatEventCardDate("2026-10-24", undefined, "en", true), "24/10/2026");
assert.match(formatEventCardDate("2026-12-31", "2027-01-02", "en"), /2027/);
const { formatEventCategory } = importPureTs("lib/events/display-normalization.ts");
for (const [code, zhHant, en] of [
  ["family_exhibition", "親子展覽", "Family Exhibition"],
  ["family_entertainment", "親子娛樂", "Family Entertainment"],
  ["cultural_event", "文化活動", "Cultural Event"],
  ["digital_art", "數碼藝術", "Digital Art"],
  ["fair", "嘉年華", "Fair"],
]) {
  assert.equal(formatEventCategory(code, "zh-Hant"), zhHant);
  assert.equal(formatEventCategory(code, "en"), en);
}
const { formatWeeklyDays } = importPureTs("lib/events/weekly-label.ts");
assert.equal(formatWeeklyDays([5, 6, 0], "zh-Hant"), "逢星期五、六、日");
assert.equal(formatWeeklyDays([0, 6, 5], "en"), "Every Fri, Sat, Sun");
assert.equal(formatWeeklyDays([0, 1, 2, 3, 4, 5, 6], "zh-Hans"), "每天开放");
assert.equal(formatWeeklyDays([0, 0, 8, -1, 2.5], "zh-Hant"), "逢星期日");
assert.equal(formatWeeklyDays(undefined, "zh-Hant"), "");
const publicCardSource = readFileSync("components/events/PublicEventCard.tsx", "utf8");
assert.match(publicCardSource, /const weeklyLabel = event\.recurrenceType === "weekly"/);
assert.match(readFileSync("components/events/FeaturedEditorialCard.tsx", "utf8"), /formatWeeklyDays\(event\.recurrenceWeekdays, locale\)/);
console.log("[public-formatting] PASS — cross-year dates, short single-day dates and category localization");

const priceSource = readFileSync("lib/supabase/events.ts", "utf8");
const priceStart = priceSource.indexOf("function formatPrice(");
const priceEnd = priceSource.indexOf("\nfunction localizeDistrict(", priceStart);
assert.ok(priceStart >= 0 && priceEnd > priceStart, "Event price formatter must exist");
const priceCode = ts.transpileModule(priceSource.slice(priceStart, priceEnd), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
const formatPrice = runInNewContext(priceCode + "\nformatPrice", { formatSharedEventPrice: importPureTs("lib/events/shared-price-display.ts").formatSharedEventPrice }, { timeout: 3000 });
const unknownPrice = { price_type: "paid", min_price: null, max_price: null, price_min: null, price_max: null };
assert.equal(formatPrice(unknownPrice, "en"), "See official website for details");
assert.equal(formatPrice({ ...unknownPrice, min_price: "", max_price: "150" }, "en"), "See official website for details");
assert.equal(formatPrice({ ...unknownPrice, min_price: "80", max_price: null }, "en"), "HK$80");
assert.equal(formatPrice({ ...unknownPrice, min_price: "75", max_price: "150" }, "en"), "HK$75 - HK$150");
assert.equal(formatPrice({ ...unknownPrice, min_price: "0", max_price: "150" }, "en"), "HK$0 - HK$150");
assert.equal(formatPrice({ ...unknownPrice, min_price: "80", max_price: "20" }, "en"), "HK$80");
assert.equal(formatPrice({ ...unknownPrice, price_min: 75, price_max: 150 }, "en"), "HK$75 - HK$150");
assert.equal(formatPrice({ ...unknownPrice, price_type: "free" }, "zh-Hant"), "免費");
assert.equal(formatPrice({ ...unknownPrice, price_label: "Check venue" }, "en"), "Check venue");
console.log("[public-formatting] PASS — missing, free, valid and reversed event ticket prices");

const { classifyPublicPrice } = importPureTs("lib/events/public-price.ts");
for (const [record, expected] of [
  [{price_type:"paid",price_display_mode:"unknown",price_label:"6歲或以下免費"},"paid"],
  [{price_type:"mixed",price_display_mode:"mixed",price_label:"活動免費；須繳付入場費"},"mixed"],
  [{price_type:"free",price_display_mode:"unknown",price_label:"主要戶外節慶免費"},"free"],
  [{price_type:"unknown",price_display_mode:"unknown",price_label:"收費待確認"},"unknown"],
  [{price_type:"unknown",price_label:"免費"},"unknown"],
  [{price_type:"paid",price_display_mode:"hidden"},"unknown"],
  [{price_type:"paid",price_display_mode:"free"},"paid"],
  [{price_type:"free",price_display_mode:"range"},"paid"],
  [{price_type:null,price_display_mode:"free"},"free"],
  [{},"unknown"],
]) assert.equal(classifyPublicPrice(record),expected,JSON.stringify(record));
assert.match(readFileSync("components/events/PublicEventsSearchClient.tsx","utf8"), /price === "paid" \|\| price === "mixed"/);
console.log("PASS public price filters distinguish explicit free, paid, mixed and unconfirmed pricing");

const {formatSharedEventPrice: shared}=importPureTs("lib/events/shared-price-display.ts");
assert.equal(shared({price_display_mode:"hidden",price_label:"HK$99"},"en"),"Price hidden");
assert.equal(shared({price_display_mode:"free",price_type:"free"},"zh-Hans"),"免费");
assert.equal(shared({price_display_mode:"fixed",min_price:0},"en"),"HK$0");
assert.equal(shared({price_display_mode:"range",min_price:0,max_price:150},"en"),"HK$0–HK$150");
assert.equal(shared({price_display_mode:"range",min_price:80,max_price:20},"en"),"Price range TBC");
assert.equal(shared({price_display_mode:"from",min_price:80},"en"),"From HK$80");
assert.equal(shared({price_display_mode:"early_bird",offer_price:80,original_price:100},"en"),"Early bird HK$80 (regular HK$100)");
console.log("PASS explicit shared price modes");

const searchRoute=readFileSync("app/api/public/events/search/route.ts","utf8");
assert.match(searchRoute,/classifyPublicPrice\(e\)/);
assert.match(searchRoute,/\(e\.end_date \|\| e\.start_date\)<today/);
assert.match(searchRoute,/priceClass!=="paid"&&priceClass!=="mixed"/);
console.log("PASS search API matches public price classification and excludes expired single-day events");
