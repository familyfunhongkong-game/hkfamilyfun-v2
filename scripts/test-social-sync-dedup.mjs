import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {normalizeProgrammeIdentity} from "../lib/events/normalize-programme-identity.ts";

const route=readFileSync("app/api/admin/social-event-sync/route.ts","utf8");
assert.match(route,/maxCandidates = 5000/);
assert.match(route,/\.in\("status", activeStatuses\)/);
assert.match(route,/\.order\("id"\)\.range\(from, from \+ 499\)/);
assert.match(route,/if \(response\.data\.length < 500\) break/);
assert.match(route,/if \(from \+ 500 >= maxCandidates\)/);
assert.doesNotMatch(route,/\.ilike\("title_tc", title\)\.limit\(50\)/);
assert.match(route,/if \(\(event\.end_date \|\| event\.start_date \|\| ""\) < today\) return false/);
assert.match(route,/if \(organizer && event\.organizer_name\) return sameOrganizer/);
assert.match(route,/normalizeProgrammeIdentity\(event\.title_tc\)/);

const key=(title,organizer)=>JSON.stringify([normalizeProgrammeIdentity(title), normalizeProgrammeIdentity(organizer)]);
assert.equal(key("M+｜親子 隨玩現場", "M+ 博物館"),key("Ｍ＋｜親子隨玩現場","M+博物館"));
assert.notEqual(key("Kids","M+"),key("Kid","M+"),"English s cannot be silently removed");
assert.notEqual(key("同名活動","主辦方A"),key("同名活動","主辦方B"));
console.log("PASS: active programme scan is paginated, fails closed, matches normalized identity");
