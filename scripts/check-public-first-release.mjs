import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {publicFirstRoute} from "../lib/public-first-release.ts";
for(const path of ["/","/today","/calendar","/events","/events/map","/favorites","/events/0679e771-67e3-4104-878d-a85efcd4d47b","/featured/0679e771-67e3-4104-878d-a85efcd4d47b","/privacy","/api/health","/api/locale","/images/verified-event-placeholder.svg","/admin/login","/api/admin/dashboard"])assert.equal(publicFirstRoute(path,"GET"),"allow",path);
for(const path of ["/merchant","/merchant/account","/merchant-join","/merchant-pricing","/tips","/planner","/login","/events/not-a-uuid","/administer","/unknown"])assert.equal(publicFirstRoute(path,"GET"),"page-hold",path);
for(const path of ["/api/tips/submit","/api/import-event","/api/merchant/legal-acceptance","/api/google-calendar/connect","/api/administer","/api/promotion-events"])assert.equal(publicFirstRoute(path,"POST"),"api-hold",path);
assert.equal(publicFirstRoute("/events","POST"),"api-hold");
assert.equal(publicFirstRoute("/api/privacy/cookie-choice","POST"),"allow");
assert.equal(publicFirstRoute("/api/public/events/search","GET"),"allow");
assert.equal(publicFirstRoute("/api/public/events/search","HEAD"),"allow");
assert.equal(publicFirstRoute("/api/public/events/search","POST"),"api-hold");
assert.equal(publicFirstRoute("/api/public/events/search/private","GET"),"api-hold");
const sql=await readFile("supabase/migrations/20261206121216_public_first_verified_event_revisions.sql","utf8");
assert.ok(sql.includes("as restrictive for select to anon"));
assert.equal(new Set(sql.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g)).size,15);
assert.ok(sql.includes("updated_at="));
assert.ok(sql.includes("hidden_pending_confirmation"));
assert.ok((await readFile("public/images/verified-event-placeholder.svg","utf8")).includes("Not an official event photo"));
console.log("PASS: Public First route/method allowlist, 15 revision-pinned rows, generic cover");

await import("./check-brand-app-icons.mjs");

assert.equal(publicFirstRoute("/images/official-event-covers/canto-mas-on-the-beach-2026.webp","GET"),"allow");
assert.equal(publicFirstRoute("/images/official-event-covers/canto-mas-on-the-beach-2026.webp","HEAD"),"allow");
assert.equal(publicFirstRoute("/images/official-event-covers/unreviewed.webp","GET"),"page-hold");
assert.equal(publicFirstRoute("/images/official-event-covers/canto-mas-on-the-beach-2026.webp","POST"),"api-hold");
console.log("PASS exact official poster path only; merchant routes remain held");
