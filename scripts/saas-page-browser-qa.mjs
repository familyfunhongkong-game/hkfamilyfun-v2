// Anonymous, isolated local-build browser QA. No admin or merchant credentials.
import assert from "node:assert/strict";
import { readdir, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const base = "http://127.0.0.1:3100";
const staging = "https://gwoiocllrgdwuxzibcuu.supabase.co";
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, staging, "Use only isolated staging database");
const output = "qa-artifacts";
await mkdir(output, { recursive: true });
const dynamic = [];
const staticRoutes = new Set();
async function scan(dir, segments = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  if (entries.some(e => e.isFile() && /^page\.(tsx|ts|jsx|js)$/.test(e.name))) {
    const path = "/" + segments.join("/");
    if (segments.some(s => s.includes("["))) dynamic.push(path);
    else staticRoutes.add(path);
  }
  for (const e of entries) {
    if (!e.isDirectory() || e.name.startsWith("_") || e.name.startsWith("@") || /^\(\.{1,3}\)/.test(e.name)) continue;
    await scan(join(dir, e.name), /^\([^)]*\)$/.test(e.name) ? segments : [...segments, e.name]);
  }
}
await scan("app");
const routes = [...staticRoutes].sort();
assert.ok(routes.includes("/") && routes.includes("/events") && routes.includes("/merchant/account"), "Route inventory incomplete");
const outcomes = [];
const browser = await chromium.launch({ headless: true });
const profiles = [
  { name: "mobile-320", viewport: { width: 320, height: 800 }, locale: "zh-HK", cookie: "zh-Hant" },
  { name: "desktop-1440", viewport: { width: 1440, height: 900 }, locale: "zh-HK", cookie: "zh-Hant" },
  { name: "tablet-768-en", viewport: { width: 768, height: 1024 }, locale: "en-CA", cookie: "en" },
];
async function inspect(context, profile, path) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const issues = [];
  try {
    const response = await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.waitForLoadState("load", { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(250);
    const details = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      title: document.title,
      heading: document.querySelector("h1")?.textContent?.trim() || "",
      lang: document.documentElement.lang,
      text: document.body?.innerText?.trim() || "",
      robots: document.querySelector('meta[name="robots"]')?.content || "",
    }));
    const status = response?.status() || 0;
    if (status < 200 || status >= 400) issues.push("HTTP " + status);
    if (!page.url().startsWith(base + "/")) issues.push("Unexpected external navigation");
    if (!details.title) issues.push("Missing page title");
    if (!details.lang) issues.push("Missing document language");
    if (!details.text) issues.push("Empty body");
    if (details.width > details.viewport + 3) issues.push("Horizontal overflow: " + details.width + "/" + details.viewport);
    if (/Application error: a (client|server)-side exception|Internal Server Error|This deployment is protected/i.test(details.text)) issues.push("Application or deployment error");
    if (!/noindex/i.test(details.robots) && !/noindex/i.test(response?.headers()["x-robots-tag"] || "")) issues.push("Non-production page missing noindex");
    if (errors.length) issues.push("Page exceptions: " + errors.slice(0, 3).join("; "));
    if (path === "/events") {
      const category = page.getByRole("combobox", { name: /活動分類|活动分类|Activity category/ });
      await category.waitFor({ state: "visible", timeout: 8000 });
      assert.equal(await category.inputValue(), "all", "Missing category must default to all");
      const search = page.getByRole("textbox", { name: /搜尋活動|搜索活动|Search activities/ });
      await search.fill("qa-no-result-7a8b2c");
      const count = page.getByTestId("event-result-count");
      await count.waitFor({ state: "visible", timeout: 8000 });
      const clear = page.getByRole("button", { name: /清除篩選|清除筛选|Clear filters/i }).first();
      await clear.click({ timeout: 5000 });
      assert.equal(await search.inputValue(), "", "Clear filters must reset search input");
      assert.equal(await category.inputValue(), "all", "Clear filters must reset category");
    }
    outcomes.push({ profile: profile.name, path, status, final: new URL(page.url()).pathname, heading: details.heading, issues });
  } catch (error) {
    issues.push(String(error.message || error));
    outcomes.push({ profile: profile.name, path, issues });
  } finally {
    if (issues.length) {
      const file = profile.name + "-" + (path.replace(/[^a-z0-9]+/gi, "-") || "home") + ".png";
      await page.screenshot({ path: join(output, file), timeout: 5000 }).catch(() => {});
    }
    await page.close();
  }
}

try {
  await Promise.all(profiles.map(async profile => {
    const context = await browser.newContext({ viewport: profile.viewport, locale: profile.locale });
    await context.addCookies([{ name: "hkff_locale", value: profile.cookie, url: base }]);
    try {
      // Do not navigate outside the local app or perform form submission.
      await context.route("**/*", route => {
        const request = route.request();
        if (request.isNavigationRequest() && request.frame() === request.frame().page().mainFrame() && !request.url().startsWith(base + "/")) return route.abort();
        return route.continue();
      });
      for (const path of routes) await inspect(context, profile, path);
      const page = await context.newPage();
      try {
        await page.goto(base + "/events", { waitUntil: "domcontentloaded" });
        const hrefs = await page.locator('a[href^="/events/"]').evaluateAll(links => links.map(a => a.getAttribute("href")));
        const detail = hrefs.find(h => /^\/events\/[0-9a-f-]{36}$/i.test(h || ""));
        if (detail) await inspect(context, profile, detail);
        else outcomes.push({ profile: profile.name, path: "/events/[id]", skipped: "No public staging fixture linked" });
      } finally {
        await page.close();
      }
    } finally {
      await context.close();
    }
  }));
} finally {
  await browser.close();
  const failed = outcomes.filter(r => r.issues?.length);
  await writeFile(join(output, "report.json"), JSON.stringify({ staticRoutes: routes, dynamicRoutesRequiringFixtures: dynamic, outcomes }, null, 2));
  for (const row of outcomes) console.log(JSON.stringify(row));
  console.log(JSON.stringify({ staticRouteCount: routes.length, dynamicRoutesRequiringFixtures: dynamic, tested: outcomes.filter(r => !r.skipped).length, failed: failed.length, skipped: outcomes.filter(r => r.skipped).length }));
  if (failed.length) process.exitCode = 1;
}
