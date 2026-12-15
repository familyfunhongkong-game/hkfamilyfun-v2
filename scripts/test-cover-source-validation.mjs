import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isCoverCandidate, isAiEventCover} from "../lib/events/cover-gate.ts";
const accepted=[
  "/images/ai-event-covers/library-storytime.webp",
  "/images/official-event-covers/canto-mas-on-the-beach-2026.webp",
  "https://example.org/events/genuine-poster.jpg",
  "https://example.org/assets/event?id=123"
];
const rejected=[
  "/images/verified-event-placeholder.svg",
  "/images/unreviewed-other.jpg",
  "//example.org/images/poster.jpg",
  "http://example.org/images/poster.jpg",
  "https://www.hkpl.gov.hk/common/images/fa-eye.svg",
  "https://example.org/favicon.ico",
  "https://example.org/assets/logo.png",
  "https://example.org/images/icon-event.svg",
  "https://example.org/assets/event.pdf",
  "https://example.org/",
  "https://example.org/a\\b.jpg",
  "https://guest:secret@example.org/poster.jpg"
];
for(const url of accepted)assert.equal(isCoverCandidate(url),true, "should allow "+url);
for(const url of rejected)assert.equal(isCoverCandidate(url),false, "should reject "+url);
assert.equal(isAiEventCover(accepted[0]),true);
assert.equal(isAiEventCover(accepted[1]),false);
const dashboard=readFileSync("app/admin/launch-readiness/page.tsx","utf8");
assert.match(dashboard,/import \{ isCoverCandidate \} from "@\/lib\/events\/cover-gate"/);
assert.match(dashboard,/const isSuitableCover = \(value: string \| null\) => isCoverCandidate\(value\)/);
console.log("PASS: bad icon/placeholder rejected; official art accepted; Admin count uses public gate");
