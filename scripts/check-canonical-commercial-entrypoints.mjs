import assert from "node:assert/strict";

const [expectedBuild] = process.argv.slice(2);
assert.match(expectedBuild ?? "", /^[a-f0-9]{40}$/, "Pass the exact approved production SHA");

const origin = "https://www.hkfamilyfun.com";
const request = (path) => fetch(new URL(path, origin), {
  cache: "no-store",
  redirect: "error",
  signal: AbortSignal.timeout(15_000),
});

const paths = [
  "/login",
  "/member/account",
  "/merchant/account?mode=login",
  "/merchant/account?mode=register",
  "/merchant/advertising",
  "/community",
  "/tips",
];
const [health, ...routes] = await Promise.allSettled([
  request("/api/health").then(async (response) => {
    assert.equal(response.status, 200);
    return response.json();
  }),
  ...paths.map(async (path) => {
    const response = await request(path);
    const body = await response.text();
    return {
      path,
      status: response.status,
      ok: response.ok &&
        response.headers.get("content-type")?.includes("text/html") &&
        !/更多功能即將開放|data-maintenance-page|Application error: a client-side exception/.test(body),
    };
  }),
]);

const deployment = health.status === "fulfilled" ? health.value : null;
const entrypoints = routes.map((result, index) => result.status === "fulfilled"
  ? result.value
  : { path: paths[index], ok: false, error: result.reason.message });
const modeVerified = deployment?.ok === true &&
  deployment.buildSha === expectedBuild && deployment.releaseMode === "full";
console.log(JSON.stringify({ modeVerified, deployment, entrypoints }, null, 2));
if (!modeVerified || entrypoints.some((route) => !route.ok)) process.exitCode = 1;
