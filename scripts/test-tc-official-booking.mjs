import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {preferTraditionalChineseOfficialUrl as tc} from "../lib/events/prefer-tc-official-url.ts";
const english="https://www.hkpl.gov.hk/en/extension-activities/event-detail/306563/children-s-book-display-creative-arts-and-crafts?utm_source=hkff#event";
const chinese="https://www.hkpl.gov.hk/tc/extension-activities/event-detail/306563/children-s-book-display-creative-arts-and-crafts?utm_source=hkff#event";
assert.equal(tc(english,"zh-Hant"),chinese);
assert.equal(tc(english,"en"),english);
assert.equal(tc(english,"zh-Hans"),english);
assert.equal(tc(chinese,"zh-Hant"),chinese);
assert.equal(tc("https://other.example.org/en/extension-activities/event-detail/306563","zh-Hant"),"https://other.example.org/en/extension-activities/event-detail/306563");
assert.equal(tc("https://www.hkpl.gov.hk/en/about-us","zh-Hant"),"https://www.hkpl.gov.hk/en/about-us");
assert.equal(tc(null,"zh-Hant"),null);
for(const path of ["components/events/PublicEventsSearchClient.tsx","app/events/[id]/page.tsx"]){
  const content=readFileSync(path,"utf8");
  assert.match(content,/preferTraditionalChineseOfficialUrl\(actionUrl,locale\)/);
  assert.match(content,/preferTraditionalChineseOfficialUrl\(officialUrl,locale\)/);
}
const detail=readFileSync("app/events/[id]/page.tsx","utf8");
assert.match(detail,/preferTraditionalChineseOfficialUrl\(sessionUrl,locale\)/);
console.log("PASS HKPL TC CTA path localized only on verified domain; English and external URLs preserved");
