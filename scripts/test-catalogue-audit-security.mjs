import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("./audit-live-catalogue.mjs", import.meta.url), "utf8");
const start = source.indexOf("const request = async (path) => {");
const end = source.indexOf("\nconst healthResponse", start);
assert.ok(start >= 0 && end > start, "request implementation must be present");
const calls = [];
const request = vm.runInNewContext(source.slice(start, end) + "\nrequest", {
  URL, AbortSignal,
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
console.log("Catalogue request isolation and URL policy regression passed");
