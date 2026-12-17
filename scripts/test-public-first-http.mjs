import { readPublicSearchPages } from "./read-public-search-pages.mjs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import { spawnSync } from "node:child_process";
const base="http://127.0.0.1:3001";
const response=async(path,options={})=>{const r=await fetch(base+path,{redirect:"manual",...options,signal:AbortSignal.timeout(30000)});return {status:r.status,text:await r.text(),headers:r.headers}};
let health;
for(let i=0;i<45;i++){try{health=await response("/api/health");if(health.status===200)break}catch{}await new Promise(r=>setTimeout(r,1000))}
assert.equal(health?.status,200,"health unavailable");
const data=JSON.parse(health.text);assert.equal(data.ok,true);assert.equal(data.releaseMode,"public-first");assert.ok(data.publicEventCount>0,"revision gate");
const sample=data.samplePublicEventId;assert.ok(sample);
console.log("Health count:",data.publicEventCount);
// Security invariant: anonymous visitors cannot retrieve the Admin dashboard
// even if the client-side application never hydrates.
const anonymousAdmin=await response("/admin");
assert.equal(anonymousAdmin.status,307,"anonymous /admin must redirect");
assert.match(anonymousAdmin.headers.get("location")||"",/\/admin\/login$/);
assert.match(anonymousAdmin.headers.get("cache-control")||"",/no-store/);
assert.doesNotMatch(anonymousAdmin.text,/今日營運總覽|商戶審批中心/);
const withoutOrigin=await response("/api/admin/session",{method:"POST",headers:{"content-type":"application/json"},body:"{}"});
assert.equal(withoutOrigin.status,403,"Admin session origin check");
const withoutToken=await response("/api/admin/session",{
  method:"POST",
  headers:{"content-type":"application/json","origin":base},
  body:"{}",
});
assert.equal(withoutToken.status,401,"Same-host Admin session with no token must reach token verification");
const forgedOrigin=await response("/api/admin/session",{method:"POST",headers:{"origin":"https://attacker.example","content-type":"application/json"},body:"{}"});
assert.equal(forgedOrigin.status,403,"Cross-origin Admin session requests must be blocked");
assert.ok(!forgedOrigin.headers.get("set-cookie"),"Cross-origin requests must never issue Admin cookies");
assert.ok(!withoutToken.headers.get("set-cookie"),"unauthorized Admin session must not issue cookie");
const adminApi=await response("/api/admin/dashboard");
assert.equal(adminApi.status,401,"anonymous Admin dashboard API must be denied");
console.log("PASS: server-gated anonymous Admin HTML, no-cache, session origin, API token");
const search=async(q="")=>{const r=await response("/api/public/events/search"+q);assert.equal(r.status,200,q);return JSON.parse(r.text)};
const first=await search("?limit=1");assert.equal(first.events.length,1);assert.ok(first.total>0);assert.equal(first.nextOffset,first.total>1?1:null);
const all=await readPublicSearchPages(search);assert.equal(all.total,data.publicEventCount);assert.ok(all.events.every(e=>e.status==="published"&&!Object.hasOwn(e,"merchant_id")));assert.ok(all.events.every(e=>typeof e.cover_image_url==="string"&&e.cover_image_url.length>0&&!/placeholder|fallback|generic/i.test(e.cover_image_url)),"public catalogue contains invalid covers");
assert.equal((await search("?q=HKFF%20E2E")).total,0);
assert.equal((await response("/api/public/events/search?limit=101")).status,400);
assert.equal((await response("/api/public/events/search?date=2026-02-30")).status,400);
assert.equal((await response("/api/public/events/search",{method:"POST"})).status,503);
const title=first.events[0].title_tc||first.events[0].title_en;assert.ok(title);const localized=await search("?q="+encodeURIComponent(title.slice(0,50)));assert.ok(localized.events.some(e=>e.id===first.events[0].id));
console.log("PASS: anonymous search, pagination, validation and multilingual query");

const seriesGroups=new Map();
for(const event of all.events){if(!event.series_id)continue;const group=seriesGroups.get(event.series_id)||[];group.push(event);seriesGroups.set(event.series_id,group);}
let multiDistrict=0;
for(const [seriesId,group] of seriesGroups){
 const districts=[...new Set(group.map(e=>e.district||e.area).filter(Boolean))];
 if(districts.length<2)continue;
 multiDistrict++;
 for(const district of districts){
  const filtered=await readPublicSearchPages(q=>search(q+(q?"&":"?")+"district="+encodeURIComponent(district)));
  const expected=group.filter(e=>(e.district||e.area)===district);
  for(const event of expected)assert.ok(filtered.events.some(e=>e.id===event.id&&e.series_id===seriesId),"Missing cross-district session "+event.id);
 }
}
assert.ok(multiDistrict>0,"Expected verified cross-district series in current catalogue");
console.log("PASS: district search retains verified series membership for "+multiDistrict+" multi-district programmes");

for(const path of ["/","/today","/calendar","/events","/events/map","/favorites","/privacy","/terms","/contact","/api/health","/api/locale"]){const r=await response(path);assert.equal(r.status,200,path);assert.ok(!r.text.includes("Application error: a client-side exception"),path)}
for(const path of ["/merchant/account","/merchant-join","/tips","/planner","/login"]){const r=await response(path);assert.equal(r.status,503,path);assert.ok(r.text.includes("更多功能即將開放"),path);assert.match(r.headers.get("x-robots-tag")||"",/noindex/,path)}
for(const path of ["/api/tips/submit","/api/merchant/legal-acceptance","/api/import-event","/api/google-calendar/connect","/api/promotion-events"]){const r=await response(path,{method:"POST",headers:{"content-type":"application/json"},body:"{}"});assert.equal(r.status,503,path);assert.equal(JSON.parse(r.text).error,"feature_not_available",path)}
for(const [locale,label] of [["en","More features are coming"],["zh-Hans","更多功能即将开放"]]){const r=await response("/merchant/account",{headers:{cookie:"hkff_locale="+locale}});assert.equal(r.status,503,locale);assert.ok(r.text.includes(label),locale);assert.match(r.headers.get("cache-control")||"",/no-store/,locale);}
const head=await response("/merchant/account",{method:"HEAD"});assert.equal(head.status,503);assert.equal(head.text,"");
console.log("PASS: public HTTP routes, held pages and APIs, 3 locales, HEAD");
const home=await response("/");assert.ok(home.text.includes("data-discovery-home"));assert.ok(home.text.includes('name="q"'));assert.ok(!home.text.includes("更多精選親子活動即將推出"));assert.ok(!home.text.includes('href="/merchant/account?mode=register"'));
assert.ok(home.text.includes('data-editorial-placement="home_top"'));assert.ok(home.text.includes("非付費廣告"));assert.ok(!home.text.includes('href="/merchant-join"'));console.log("PASS: editorial promotion placement and hidden merchant CTA");
const svg=await response("/images/verified-event-placeholder.svg");assert.equal(svg.status,200);assert.match(svg.headers.get("content-type")||"",/svg/);assert.match(svg.text,/Not an official event photo/);
for(const path of ["/images/ai-event-covers/creative-chinese-characters.webp","/images/ai-event-covers/cambrian-party.webp","/images/ai-event-covers/conversing-colours.webp","/images/ai-event-covers/black-kites.webp","/images/ai-event-covers/everyday-wonders.webp","/images/ai-event-covers/unusual-drawing.webp","/images/ai-event-covers/sea-turtle.webp","/images/ai-event-covers/mini-figures.webp","/images/ai-event-covers/nature-palette.webp","/images/ai-event-covers/marine-biodiversity.webp","/images/ai-event-covers/ink-bamboo.webp","/images/ai-event-covers/prehistoric-life.webp","/images/ai-event-covers/library-storytime.webp"]){const r=await fetch(base+path);assert.equal(r.status,200,path);assert.match(r.headers.get("content-type")||"",/image\/webp/);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.toString("ascii",8,12),"WEBP");}
for(const asset of [{"path":"/images/ai-event-covers/winter-farm.webp","sha256":"4b67ef8d83f01216151c168976280f0a780823d259d28f7fdce402e987d63622"},{"path":"/images/ai-event-covers/chinese-writing-history.webp","sha256":"e81ffef04a137c3ee036af89f5e390db5aa4b7749d86ba99042889647d92f1e7"},{"path":"/images/ai-event-covers/west-kowloon-christmas.webp","sha256":"f6f77c477c932e3f7006fa744eff86e9252952edfcaf1f1f7e28850431d2e15d"},{"path":"/images/ai-event-covers/oi-art-garden.webp","sha256":"dd6f276cf16a7847f8f81348dbd20a808d389f2c5639ef6c1bb07b9cd4593c93"}]){const r=await fetch(base+asset.path);assert.equal(r.status,200,asset.path);assert.match(r.headers.get("content-type")||"",/image\/webp/);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.toString("ascii",8,12),"WEBP");const master=await readFile("assets/editorial-cover-source/legacy-webp/"+asset.path.split("/").pop());assert.equal(createHash("sha256").update(master).digest("hex"),asset.sha256,asset.path+" original integrity");const generated=await readFile("public"+asset.path);assert.equal(createHash("sha256").update(b).digest("hex"),createHash("sha256").update(generated).digest("hex"),asset.path+" served bytes must match generated asset");}
console.log("PASS: all 17 labelled AI cover assets, including 4 new SHA256-verified covers");
const sitemap=await response("/sitemap.xml");assert.equal(sitemap.status,200);assert.ok(sitemap.text.includes("/events/"+sample));assert.ok(!sitemap.text.includes("/merchant-join"));assert.ok(!sitemap.text.includes("/tips"));
const robots=await response("/robots.txt");assert.equal(robots.status,200);assert.ok(robots.text.includes("Allow: /events"));assert.ok(robots.text.includes("Sitemap:"));
console.log("PASS: generic image and SEO");
const browser=spawnSync("bash",["-lc","command -v google-chrome || command -v google-chrome-stable || command -v chromium || command -v chromium-browser"],{encoding:"utf8"}).stdout.trim();assert.ok(browser,"browser required");
const inspect=(path,size)=>{const r=spawnSync(browser,["--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--virtual-time-budget=12000","--window-size="+size,"--dump-dom",base+path],{encoding:"utf8",timeout:45000,maxBuffer:12*1024*1024});assert.equal(r.status,0,path+" browser failed");assert.ok(!r.stdout.includes("Application error: a client-side exception"),path);return r.stdout};
for(const size of ["390,844","1440,1000"]){const dom=inspect("/events/"+sample,size);const visibleDom=dom.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"");assert.match(visibleDom,/<img\b[^>]*src="(?:\/images\/ai-event-covers\/|https:\/\/)[^"]+"/,"eligible image not rendered "+size);assert.doesNotMatch(visibleDom,/<img\b[^>]*src="[^"]*(?:placeholder|fallback|generic)[^"]*"/i,"placeholder rendered "+size);assert.ok(!dom.includes("找不到此活動"),size);assert.ok(!dom.includes("/merchant/claim-event/"),"claim CTA visible");}
const aiSample=all.events.find(e=>String(e.cover_image_url||"").startsWith("/images/ai-event-covers/"));if(aiSample){const dom=inspect("/events/"+aiSample.id,"390,844");assert.ok(dom.includes('data-ai-cover-label="true"'),"AI disclosure not rendered");}
console.log("PASS: eligible event mobile and desktop DOM and AI disclosure");
const held=inspect("/events/5e59f970-0223-48a9-a2d6-5bc5b1885f4e","390,844");assert.ok(held.includes("找不到此活動"),"unapproved event visible");
console.log("PASS actual production-mode HTTP, browser mobile/desktop, allowlist, image, SEO, held event and API gates");
