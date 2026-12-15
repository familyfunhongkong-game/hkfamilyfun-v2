import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source = readFileSync("scripts/audit-live-catalogue.mjs","utf8");
assert.match(source,/JSON\.stringify\(\[normalize\(event\.title_tc\), normalize\(event\.organizer_name\)\]\)/);
assert.doesNotMatch(source,/JSON\.stringify\(\[normalize\(event\.title_tc\), normalize\(event\.organizer_name\), normalize\(event\.venue_name\)\]\)/);
const normalize = (value) => String(value ?? "").normalize("NFKC").trim().toLowerCase();
const data = [
  {title_tc:"兒童閱讀巡迴展",organizer_name:"公共圖書館",venue_name:"屯門"},
  {title_tc:"兒童閱讀巡迴展",organizer_name:"公共圖書館",venue_name:"沙田"},
  {title_tc:"兒童閱讀巡迴展",organizer_name:"公共圖書館",venue_name:"灣仔"},
  {title_tc:"兒童閱讀巡迴展",organizer_name:"另一主辦方",venue_name:"沙田"},
];
const unique = new Set(data.map(e=>JSON.stringify([normalize(e.title_tc),normalize(e.organizer_name)])));
assert.equal(unique.size,2);
console.log("Programme threshold regression PASS: 4 venue rows => 2 distinct programmes");