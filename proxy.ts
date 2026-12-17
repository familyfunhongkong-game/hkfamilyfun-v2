import { NextRequest, NextResponse } from "next/server";
import { publicFirstRelease, publicFirstRoute } from "@/lib/public-first-release";
import { LOCALE_COOKIE, normalizeLocale, localeHtmlLang, uiText } from "@/lib/i18n/config";

const INTERNAL_PREFIXES = ["/admin", "/merchant", "/api"];
const PUBLIC_ASSET_PREFIXES = ["/_next", "/favicon.ico", "/robots.txt", "/sitemap.xml"];
// Legal and account data deletion instructions must remain publicly accessible
// to visitors and OAuth provider reviewers even while the main site is offline.
const PUBLIC_LEGAL_PATHS = new Set([
  "/privacy",
  "/cookies",
  "/terms",
  "/data-deletion",
  "/merchant-terms",
  "/disclaimer",
]);

// A browser-held Supabase session alone cannot authorize a protected HTML route.
 // Validate the HttpOnly gate cookie against live PostgREST admin membership on
 // every request. API endpoints separately enforce bearer-token authorization.
async function adminPageAuthorized(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get("hkff_admin_access")?.value || "";
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!token || token.length > 8192 || !url || !key) return false;
  try {
    const check = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/is_platform_admin", {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!check.ok) return false;
    return (await check.json()) === true;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const host = request.headers.get("host")?.toLowerCase() || "";
  const isVercelAlias = host.endsWith(".vercel.app");
  const isReviewLink = pathname === "/event-review" || pathname.startsWith("/event-review/");
  const isPrivatePortal =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/merchant" ||
    pathname.startsWith("/merchant/");

  const withRobotsHeaders = (response: NextResponse) => {
    if (isVercelAlias || isPrivatePortal || isReviewLink) {
      response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      if (isPrivatePortal || isReviewLink) {
        response.headers.set("Cache-Control", "private, no-store, max-age=0");
        response.headers.set("X-Frame-Options", "DENY");
        response.headers.set("Referrer-Policy", "no-referrer");
      }
      if (isReviewLink) response.headers.set("Referrer-Policy", "no-referrer");
    }
    return response;
  };

  const protectedAdminPage =
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    pathname !== "/admin/login" && pathname !== "/admin/forgot-password";
  if (protectedAdminPage && !(await adminPageAuthorized(request))) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = "/admin/login";
    redirect.search = "";
    return withRobotsHeaders(NextResponse.redirect(redirect, 307));
  }

  if (publicFirstRelease) {
    const decision = publicFirstRoute(pathname, request.method);
    if (decision === "allow") return withRobotsHeaders(NextResponse.next());
    if (decision === "api-hold") return NextResponse.json({error:"feature_not_available",message:"Public catalogue only"}, {status:503,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"}});
    // A rewrite to a rendered App Router page can return HTTP 200 despite
    // the supplied status. Respond directly so held features are never
    // advertised as successful pages to browsers, caches, or crawlers.
    const locale = normalizeLocale(request.cookies.get(LOCALE_COOKIE)?.value);
    const heading = uiText(locale, "更多功能即將開放", "更多功能即将开放", "More features are coming");
    const description = uiText(locale, "現已開放活動查詢。會員、商戶投稿及社區功能將於驗收後開放。", "现已开放活动查询。会员、商户投稿及社区功能将在验收后开放。", "Event discovery is available now. Member accounts, merchant submissions and community features will open after verification.");
    const back = uiText(locale, "搜尋活動", "搜寻活动", "Explore events");
    // All interpolated strings are fixed translations, not raw request data.
    const html = `<!doctype html><html lang="${localeHtmlLang(locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>HK Family Fun | ${heading}</title><style>body{margin:0;background:#f8fafc;color:#0f172a;font:16px system-ui,sans-serif}main{max-width:38rem;margin:10vh auto;padding:2rem}article{background:#fff;border:1px solid #e2e8f0;border-radius:1.5rem;padding:2rem}a{color:#6d28d9;font-weight:700}p{line-height:1.7}h1{font-size:1.8rem}</style></head><body><main><article><p><a href="/">HK Family Fun</a></p><h1>${heading}</h1><p>${description}</p><p><a href="/events">${back}</a></p><p><a href="mailto:info@hkfamilyfun.com">info@hkfamilyfun.com</a></p></article></main></body></html>`;
    return new NextResponse(request.method === "HEAD" ? null : html, {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store, max-age=0",
        "X-Robots-Tag": "noindex, nofollow",
        "X-Content-Type-Options": "nosniff",
        "Vary": "Cookie",
      },
    });
  }

  if (process.env.MAINTENANCE_MODE !== "true") {
    return withRobotsHeaders(NextResponse.next());
  }

  const isLiveHost =
    host === "hkfamilyfun.com" || host === "www.hkfamilyfun.com";

  if (!isLiveHost) {
    return withRobotsHeaders(NextResponse.next());
  }

  if (
    pathname === "/maintenance" ||
    pathname.startsWith("/event-review/") ||
    PUBLIC_LEGAL_PATHS.has(pathname.endsWith("/") ? pathname.slice(0, -1) : pathname) ||
    INTERNAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/")) ||
    PUBLIC_ASSET_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))
  ) {
    return withRobotsHeaders(NextResponse.next());
  }

  const url = request.nextUrl.clone();
  url.pathname = "/maintenance";
  url.search = "";
  return withRobotsHeaders(NextResponse.rewrite(url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
