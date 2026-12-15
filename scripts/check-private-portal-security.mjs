import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const admin = readFileSync("app/admin/layout.tsx", "utf8");
const proxy = readFileSync("proxy.ts", "utf8");
assert.match(admin, /await supabase\.auth\.signOut\(\{ scope: "local" \}\)/);
assert.match(admin, /window\.location\.replace\("\/admin\/login"\)/);
assert.match(admin, /已驗證管理員/);
assert.match(admin, /accessState === "allowed"/);
assert.match(admin, /client\.rpc\("is_platform_admin"\)/);
assert.match(proxy, /response\.headers\.set\("Cache-Control", "private, no-store, max-age=0"\)/);
assert.match(proxy, /response\.headers\.set\("X-Frame-Options", "DENY"\)/);
assert.match(proxy, /response\.headers\.set\("Referrer-Policy", "no-referrer"\)/);
assert.match(proxy, /isPrivatePortal \|\| isReviewLink/);
console.log("Private portal security contracts PASS");
