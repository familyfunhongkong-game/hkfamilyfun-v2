import assert from "node:assert/strict";
import { DISTRICT_SELECT_OPTIONS } from "../lib/locationOptions.ts";
import { districtLabel, districtKey, matchesDistrict, matchesEventQuery } from "../lib/events/district-search.ts";
import { groupMatched } from "../lib/events/verified-series.ts";
const districts = DISTRICT_SELECT_OPTIONS.filter(d => d.en.endsWith(" District"));
assert.equal(districts.length,18);
for (const {zh,en} of districts) {
  assert.equal(districtLabel(zh,"en"), en);
  assert.equal(districtKey(en.toLowerCase()),zh);
  assert.ok(matchesDistrict(zh, districtLabel(zh,"zh-Hans")));
  assert.ok(matchesEventQuery("Reading " + en,zh,["Reading Supernova"]));
}
const rows = ["深水埗區","屯門區","灣仔區"].map((district,i)=>({id:String(i),district}));
const members = rows.map(({id}, sort_order)=>({event_id:id,series_id:"tour",sort_order}));
function search(q) {
  return groupMatched(rows.filter(r=>matchesEventQuery(q,r.district,["閱讀超新星","Reading Supernova"])),rows,members);
}
for (const [q, district] of [["閱讀超新星　屯門","屯門區"],["湾仔区 Reading","灣仔區"],["Sham Shui Po supernova","深水埗區"]]) {
  const result=search(q);
  assert.equal(result.length,1);
  assert.equal(result[0].event.district,district);
  assert.equal(result[0].sessions.length,3);
}
assert.equal(search("Reading").length,1);
assert.equal(search("屯門 灣仔").length,0);
assert.equal(matchesDistrict("油尖旺區","Wan Chai"),false);
assert.equal(districtLabel("網上","en"),"網上");
console.log("PASS 18 district aliases, trilingual search, session selection and grouping");
