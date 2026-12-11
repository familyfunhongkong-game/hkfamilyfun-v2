import assert from "node:assert/strict";
import { extractStructuredPageDetails, parseCurrencyPrice, selectEventCover, parseExplicitOfferPrice, hasExplicitFreeAdmission } from "../lib/event-import-page-extractor.js";

const html = `
<!doctype html>
<html lang="zh-HK">
<head>
  <meta property="og:title" content="《嘔心食物博物館》香港站" />
  <meta property="og:image" content="https://m1.airside.com.hk/disgusting-food.jpg" />
</head>
<body>
  <main>
    <h2>《嘔心食物博物館》香港站</h2>
    <p>日期及時間</p>
    <p>29.09.2026 - 26.11.2026</p>
    <p>周一至周四 12pm - 7pm</p>
    <p>周五至周日 11am - 8pm</p>
    <p>地點</p>
    <p>312號舖GATE33藝文館</p>
    <p>價錢</p>
    <p>$68</p>
    <ul>
      <li>來自瑞典的嘔心食物博物館，香港首度舉辦，帶來世界各地獨特飲食文化。</li>
      <li>近距離探索 80+款世界奇葩美食，由發酵食品到昆蟲逐一大開眼界。</li>
      <li>穿梭 5大主題區域，探索世界飲食文化差異以及食物背後的故事。</li>
      <li>透過互動展品及多感官體驗，睇、聞、探索各地不同飲食文化。</li>
      <li>試食吧可親嚐世界各地特色食物，體驗展覽的互動環節。</li>
    </ul>
    <p>購票連結：<a href="https://bit.ly/4ymG5iI">https://bit.ly/4ymG5iI</a></p>
  </main>
</body>
</html>`;

const result = extractStructuredPageDetails(
  html,
  "https://www.airside.com.hk/zh-hk/happenings/disgusting-food-museum",
);

assert.equal(result.price?.price_display_mode, "fixed");
assert.equal(result.price?.price_label, "HK$68");
assert.equal(result.price?.min_price, "68");
assert.equal(result.price?.max_price, "68");

assert.equal(result.startDate, "2026-09-29");
assert.equal(result.endDate, "2026-11-26");

assert.equal(result.venueName, "312號舖GATE33藝文館");
assert.equal(result.address, "AIRSIDE 312號舖GATE33藝文館");

assert.equal(
  result.scheduleText,
  "周一至周四 12pm - 7pm；周五至周日 11am - 8pm",
);
assert.equal(result.startTime, "");
assert.equal(result.endTime, "");

assert.equal(result.bookingUrl, "https://bit.ly/4ymG5iI");
assert.equal(result.highlights.length, 5);
assert.match(result.highlights[0], /瑞典/);

const simplePrice = parseCurrencyPrice("價錢 $68");
assert.equal(simplePrice?.price_label, "HK$68");

const hkPrice = parseCurrencyPrice("票價 HK$120");
assert.equal(hkPrice?.price_label, "HK$120");

const hkdPrice = parseCurrencyPrice("Price: HKD 520.00 / 4 person, +HKD 140 per additional person");
assert.equal(hkdPrice?.price_display_mode, "fixed");
assert.equal(hkdPrice?.price_label, "HK$520 / 4人；額外每人 HK$140");
assert.equal(hkdPrice?.min_price, "520");
assert.equal(hkdPrice?.max_price, "520");

const base = "https://www.hkpl.gov.hk/tc/extension-activities/event-detail/307832";
assert.equal(selectEventCover("/common/images/fa-eye.svg", base), "");
assert.equal(selectEventCover("/common/images/%66a-eye.svg?x=1", base), "");
assert.equal(selectEventCover("/images/placeholder.jpg", base), "");
assert.equal(selectEventCover("javascript:alert(1)", base), "");
assert.equal(selectEventCover("https://user:pass@example.com/cover.jpg", base), "");
assert.equal(selectEventCover(["/common/images/fa-eye.svg", "/events/cover.webp"], base), "https://www.hkpl.gov.hk/events/cover.webp");
assert.equal(selectEventCover([{url:"/favicon.ico"}, {contentUrl:"/events/cover.jpg"}], base), "https://www.hkpl.gov.hk/events/cover.jpg");
assert.equal(selectEventCover({url:"/events/cover.png"}, base), "https://www.hkpl.gov.hk/events/cover.png");
for (const missing of [null, undefined, "", "   ", false, [], {}, "-1", "free", "Infinity"]) {
  assert.ok(Number.isNaN(parseExplicitOfferPrice(missing)), "Unknown offer must not be zero");
}
assert.equal(parseExplicitOfferPrice("0"), 0);
assert.equal(parseExplicitOfferPrice(0), 0);
assert.equal(parseExplicitOfferPrice("68.50"), 68.5);
assert.equal(parseExplicitOfferPrice(120), 120);
for (const text of ["免費入場，先到先得", "免費參加，毋須登記", "免費入場，名額有限", "费用全免", "价格：免费", "Free admission. No advance booking required.", "Admission: free"]) {
  assert.equal(hasExplicitFreeAdmission(text), true, text);
  assert.equal(parseCurrencyPrice(text)?.price_display_mode, "free", text);
}
for (const text of ["不設免費入場", "並非免費參加", "免費登記", "免費報名，但需購票", "免費入場，工作坊另收費", "免費參加，須持有效入場券", "會員免費入場", "指定人士免費參加", "部分活動免費入場", "Free registration", "No free admission", "Admission is not free", "Free entry is not available", "Free admission; additional fee applies", "Free entry with paid admission", "Free entry for members", "Children under 5 enter free", "Free trial", "Free parking"]) {
  assert.equal(hasExplicitFreeAdmission(text), false, text);
  assert.notEqual(parseCurrencyPrice(text)?.price_display_mode, "free", text);
}
assert.equal(parseCurrencyPrice("免費登記，票價 HK$120")?.price_label, "HK$120");
console.log("Event import extractor contract passed.");
