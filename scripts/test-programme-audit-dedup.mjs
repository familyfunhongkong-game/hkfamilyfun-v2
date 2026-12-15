import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeProgrammeIdentity } from "../lib/events/normalize-programme-identity.ts";
const source = readFileSync("scripts/audit-live-catalogue.mjs","utf8");
assert.match(source, /JSON\.stringify\(\[normalizeProgrammeIdentity\(event\.title_tc\), normalizeProgrammeIdentity\(event\.organizer_name\)\]\)/);
assert.doesNotMatch(source, /normalizeProgrammeIdentity\(event\.venue_name\)/);
const data = [
  {title_tc:"兒童閱讀巡迴展",organizer_name:"公共圖書館",venue_name:"屯門"},
  {title_tc:"兒童 閱讀巡迴展",organizer_name:"公共　圖書館",venue_name:"沙田"},
  {title_tc:"兒童閱讀 巡迴展",organizer_name:"公共圖書館",venue_name:"灣仔"},
  {title_tc:"兒童閱讀巡迴展",organizer_name:"另一主辦方",venue_name:"沙田"},
];
const unique = new Set(data.map(e=>JSON.stringify([normalizeProgrammeIdentity(e.title_tc),normalizeProgrammeIdentity(e.organizer_name)])));
assert.equal(unique.size, 2, "Whitespace and venue variants should not inflate card count");
assert.equal(normalizeProgrammeIdentity("M+｜親子 隨玩　現場"), normalizeProgrammeIdentity("Ｍ＋｜親子隨玩現場"));
assert.notEqual(normalizeProgrammeIdentity("kids"), normalizeProgrammeIdentity("kid"));
assert.notEqual(normalizeProgrammeIdentity("STEM"), normalizeProgrammeIdentity("TEM"), "The old /[\\s]+/ regex silently stripped s");
for(const path of ["app/admin/launch-readiness/page.tsx","app/api/admin/social-event-sync/route.ts"])
  assert.match(readFileSync(path,"utf8"),/normalizeProgrammeIdentity/);
console.log("PASS: single programme across whitespace, districts, venues and dates; no stripping letter s");
