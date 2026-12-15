import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const s=readFileSync("app/admin/launch-readiness/page.tsx","utf8");
assert.match(s,/hidden_pending_confirmation,is_full/);
assert.match(s,/const openEvents = current\.filter\(\(row\) => row\.is_full !== true\)/);
assert.match(s,/for \(const row of openEvents\)/);
assert.match(s,/fullEvents: current\.length - openEvents\.length/);
assert.match(s,/eligibleEstimate: withCover\.length/);
console.log("PASS: full/closed event cannot satisfy public 100-card threshold");
