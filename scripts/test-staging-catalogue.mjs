// Read-only catalogue QA against the disposable app and actual isolated staging DB.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { readPublicSearchPages } from "./read-public-search-pages.mjs";
import { groupMatched } from "../lib/events/verified-series.ts";
import { eventOccursOn, addCalendarDays } from "../lib/events/recurrence.ts";
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,"https://gwoiocllrgdwuxzibcuu.supabase.co","STAGING ONLY");
assert.ok(!process.env.HKFF_STAGING_SERVICE_KEY,"Catalogue audit must not access service-role key");
const base="http://127.0.0.1:3001";
const manifest=JSON.parse(await readFile("docs/relaunch-v4-staging-catalogue.json","utf8"));
const provenance=JSON.parse(await readFile("docs/relaunch-v4-restored-provenance-20261221.json","utf8"));
const proofs=new Map(provenance.map(p=>[p.cover,p]));
const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
let ready=false;
for(let i=0;i<120;i++){try{const r=await fetch(base+"/api/public/events/search?limit=1");if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}
assert.ok(ready,"Staging catalogue API unavailable");
const {events,total}=await readPublicSearchPages(async q=>{const r=await fetch(base+"/api/public/events/search"+q,{signal:AbortSignal.timeout(30000)});assert.equal(r.status,200);return r.json();});
const byId=new Map(events.map(e=>[e.id,e]));
const active=manifest.rows.filter(e=>e.end_date>=today);
const failures=[];
for(const row of active){const event=byId.get(row.id);if(!event||event.cover_image_url!==row.cover||event.start_date!==row.start_date||event.end_date!==row.end_date||event.title_tc!==row.title_tc)failures.push({id:row.id,error:"Candidate missing or changed"});}
// Compare exact weekly recurrence fields for the new source-reconciled batch.
const normalizeDays = v => [...(v || [])].map(String).sort();
for (const row of active.filter(e => e.official_review)) {
 const event = byId.get(row.id);
 if (!event) continue;
 if ((event.recurrence_type || "none") !== (row.recurrence_type || "none") ||
     ["recurrence_weekdays","recurrence_include_dates","recurrence_exclude_dates"].some(k => JSON.stringify(normalizeDays(event[k])) !== JSON.stringify(normalizeDays(row[k])))) failures.push({id:row.id,error:"Recurrence rule differs from verified candidate"});
}
// Exact scheduled days: run the application's actual recurrence matcher on each day, not just compare arrays.
for(const row of active.filter(e=>e.recurrence_type==="weekly"&&provenance.some(p=>p.id===e.id))){const event=byId.get(row.id);if(!event)continue;const actual=[];for(let day=row.start_date;day<=row.end_date;day=addCalendarDays(day,1)){if(eventOccursOn({startDate:event.start_date,endDate:event.end_date,recurrenceType:event.recurrence_type,recurrenceWeekdays:event.recurrence_weekdays,recurrenceIncludeDates:event.recurrence_include_dates,recurrenceExcludeDates:event.recurrence_exclude_dates},day))actual.push(day);}if(JSON.stringify(normalizeDays(actual))!==JSON.stringify(normalizeDays(row.recurrence_include_dates)))failures.push({id:row.id,error:"Actual occurrence days differ from official exact schedule",actual});}
for(const alias of manifest.hidden_aliases){if(byId.has(alias.id))failures.push({id:alias.id,error:"Hidden duplicate visible"});}
for(const row of manifest.pending_candidates||[]){if(byId.has(row.id))failures.push({id:row.id,error:"Unapproved candidate visible"});}
for(const row of manifest.corrected_hidden_drafts||[]){if(byId.has(row.id))failures.push({id:row.id,error:"Unapproved corrected draft visible"});}
const eligible=events.filter(e=>!e.is_full && e.start_date && (e.end_date||e.start_date)>=today);
const covers=new Map();
for(const event of eligible){const ids=covers.get(event.cover_image_url)||[];ids.push(event.id);covers.set(event.cover_image_url,ids);}
const publicPaths=[...covers.keys()];
const pendingPaths=(manifest.pending_candidates||[]).filter(e=>e.end_date>=today).map(e=>e.cover);
const paths=[...new Set([...publicPaths,...pendingPaths])];
let decoded=0;
for(let i=0;i<paths.length;i+=6){await Promise.all(paths.slice(i,i+6).map(async path=>{try{
 const local=/^\/images\/ai-event-covers\/[a-z0-9-]+\.webp$/.test(path);
 const firstParty=/^https:\/\/www\.hkfamilyfun\.com\/images\/official-event-covers\/[a-z0-9-]+\.webp$/.test(path);
 assert.ok(local||firstParty,"Unreviewed external/placeholder cover");
 const res=await fetch(base+(local?path:new URL(path).pathname),{signal:AbortSignal.timeout(20000),redirect:"manual"});
 assert.equal(res.status,200);assert.match(res.headers.get("content-type")||"",/image\/webp/i);
 const bytes=Buffer.from(await res.arrayBuffer());const proof=proofs.get(path);if(proof?.sha256)assert.equal(createHash("sha256").update(bytes).digest("hex"),proof.sha256,"Restored original artwork SHA-256 differs");if(proof?.git_blob)assert.equal(createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex"),proof.git_blob,"Original Git blob differs");const m=await sharp(bytes).metadata();assert.ok(m.width>=480&&m.height>=250);await sharp(bytes).raw().toBuffer();decoded++;
 }catch(e){failures.push({path,ids:covers.get(path),error:e.message});}}));}
const members=eligible.every(e=>e.series_membership_loaded)?eligible.filter(e=>e.series_id).map(e=>({event_id:e.id,series_id:e.series_id,sort_order:e.series_order||0})):null;
const grouped=groupMatched(eligible,eligible,members);
if (members === null) failures.push({error:"Staging public series membership not loaded"});
const bubbleIds=["520d7f63-c470-48d9-9069-ddbfdd921b92","0e094bcd-39f0-4020-b10c-75e87d8acef6"];
if(bubbleIds.every(id=>eligible.some(e=>e.id===id))){const cards=grouped.filter(g=>bubbleIds.includes(g.event.id));if(cards.length!==1||!bubbleIds.every(id=>cards[0]?.sessions.some(s=>s.id===id)))failures.push({ids:bubbleIds,error:"Bubble show must have one card and both venues"});}
const festivalIds=["885d57f0-44a9-448c-aea9-737619e4302c","80548543-f597-498e-a484-ae5d69313a3c"];
if (festivalIds.every(id=>eligible.some(e=>e.id===id))) {
 const cards=grouped.filter(g=>festivalIds.includes(g.event.id));
 if(cards.length!==1 || !festivalIds.every(id=>cards[0]?.sessions.some(s=>s.id===id))) failures.push({ids:festivalIds,error:"Festival series must have one card and both real branches"});
}
console.log("STAGING CATALOGUE AUDIT",JSON.stringify({apiRecords:total,activeCandidateRows:active.length,matchedCandidates:active.filter(e=>byId.has(e.id)).length,eligibleRows:eligible.length,groupedCards:grouped.length,distinctCoverPaths:publicPaths.length,privateCandidateCoverPaths:pendingPaths.length,totalDecodedCoverPaths:decoded,seriesMembershipLoaded:members!==null,failures,launchQualified:false,reason:"Count is technical readiness only; official facts, rights and complete browser card verification still required"}));
assert.deepEqual(failures,[],"Staging technical catalogue checks failed");
