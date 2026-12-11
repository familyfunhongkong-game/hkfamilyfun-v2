import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { programmeKey } from "./catalogue-programme-key.mjs";
import { storedAiCover, isEditorialAiCover } from "../lib/events/editorial-cover-location.mjs";

const source = await readFile(new URL("./audit-live-catalogue.mjs", import.meta.url), "utf8");
const start = source.indexOf("const request = async (path, allowStoredCover = false) => {");
const end = source.indexOf("\nconst healthResponse", start);
assert.ok(start >= 0 && end > start, "request implementation must be present");
const calls = [];
const request = vm.runInNewContext(source.slice(start, end) + "\nrequest", {
  URL, AbortSignal, storedAiCover,
  origin: new URL("https://www.hkfamilyfun.com"),
  fetch: async (url, options) => { calls.push({ url, options }); return { ok: true }; },
});
await request("/images/example.webp");
assert.equal(calls[0].url.href, "https://www.hkfamilyfun.com/images/example.webp");
assert.equal(calls[0].options.redirect, "error");
const blocked = ["https://example.org/cover.webp", "//example.org/cover.webp", "http://www.hkfamilyfun.com/cover.webp", "https://user:pass@www.hkfamilyfun.com/cover.webp", "file:///etc/passwd", "http://169.254.169.254/", "https://["];
const outcomes = await Promise.allSettled([...blocked.map(url => request(url)), request("/images/second.webp")]);
assert.ok(outcomes.slice(0, -1).every(result => result.status === "rejected"));
assert.equal(outcomes.at(-1).status, "fulfilled");
assert.equal(calls.length, 2, "blocked destinations must never reach fetch");
const sha = "a".repeat(64);
const good = "https://uiyrbqqvgnfhfdhedmav.supabase.co/storage/v1/object/public/event-images/editorial-ai/v1/"+sha+".webp";
const stage=good.replace("uiyrbqqvgnfhfdhedmav","gwoiocllrgdwuxzibcuu");
assert.equal(storedAiCover(good).sha256,sha);
assert.equal(isEditorialAiCover(stage),true);
assert.equal(isEditorialAiCover("/images/ai-event-covers/old-cover.webp"),true);
assert.equal(isEditorialAiCover("/images/verified-event-placeholder.svg"),false);
await assert.rejects(request(good)); // page and health requests remain same-origin
await request(good,true);
assert.equal(calls.at(-1).url.href,good);
assert.equal(calls.at(-1).options.redirect,"error");
const rejected=[good+"?download=1",good+"#fragment",good.replace(".co/",".co.evil.test/"),good.replace("https://","https://user@"),good.replace("https://","http://"),good.replace("/editorial-ai/","/merchant/"),good.replace(sha,"bad"),good.replace("/v1/","/v1/../v1/"),good.replace(".webp",".svg"),good+"\n",good.replace(".co/",".co:443/")];
for(const url of rejected){assert.equal(storedAiCover(url),null);assert.equal(isEditorialAiCover(url),false);await assert.rejects(request(url,true));}
await assert.rejects(request(stage,true));
assert.equal(calls.length,3,"only one exact storage image may cross origin");
console.log("Catalogue request isolation and content-addressed editorial cover URL policy passed");

const common = { organizer_name: "康樂及文化事務署", source_url: "https://www.lcsd.gov.hk/CE/CulturalService/Programme/tc/multi_arts/programs_2002.html" };
const showA = { ...common, title_tc: "冬日開懷集｜玩轉太空泡泡Show（香港大會堂）" };
const showB = { ...common, title_tc: "冬日開懷集｜玩轉太空泡泡Show（大埔）" };
assert.equal(programmeKey(showA), programmeKey(showB));
assert.notEqual(programmeKey(showA), programmeKey({ ...common, title_tc: "冬日開懷集｜親子泡泡體驗工作坊" }));
assert.notEqual(programmeKey(showA), programmeKey({ ...showB, source_url: "https://example.org/other-event" }));
assert.notEqual(programmeKey(showA), programmeKey({ ...showB, organizer_name: "Other organizer" }));
console.log("Verified touring show grouping; distinct workshop and unrelated source remain separate");
