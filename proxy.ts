import { NextRequest, NextResponse } from "next/server";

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

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isReviewLink = pathname === "/event-review" || pathname.startsWith("/event-review/");
  const isPrivatePortal =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/merchant" ||
    pathname.startsWith("/merchant/");

  const withPrivatePortalHeaders = (response: NextResponse) => {
    if (isPrivatePortal || isReviewLink) {
      response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      if (isReviewLink) response.headers.set("Referrer-Policy", "no-referrer");
    }
    return response;
  };

  // Opt-in public-only release: fail closed for non-reviewed application routes.
  // Existing authentication and RLS remain mandatory; this is not an auth boundary.
  if (process.env.PUBLIC_FIRST_RELEASE === "true") {
    const publicPages = new Set(["/", "/today", "/calendar", "/events", "/events/map", "/about", "/contact", "/report", "/maintenance"]);
    const normalized = pathname.replace(/\/$/, "") || "/";
    const isPublicRead = request.method === "GET" || request.method === "HEAD";
    const isPublicEvent = /^\/events\/[^/]+$/.test(normalized);
    const isAdmin = normalized === "/admin" || normalized.startsWith("/admin/");
    const isAsset = PUBLIC_ASSET_PREFIXES.some(p => normalized === p || normalized.startsWith(p + "/")) || normalized.startsWith("/icons/") || normalized === "/api/brand/family-fun-logo";
    const isLocale = normalized === "/api/locale" && (isPublicRead || request.method === "POST");
    const isAnalytics = normalized === "/api/analytics/track" && request.method === "POST";
    if (!isAdmin && !isLocale && !isAnalytics && !(isPublicRead && (publicPages.has(normalized) || PUBLIC_LEGAL_PATHS.has(normalized) || isPublicEvent || isAsset))) {
      return new NextResponse("Temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
    }
  }

  if (process.env.MAINTENANCE_MODE !== "true") {
    return withPrivatePortalHeaders(NextResponse.next());
  }

  const host = request.headers.get("host")?.toLowerCase() || "";
  const isLiveHost =
    host === "hkfamilyfun.com" || host === "www.hkfamilyfun.com";

  if (!isLiveHost) {
    return withPrivatePortalHeaders(NextResponse.next());
  }

  if (
    pathname === "/maintenance" ||
    pathname.startsWith("/event-review/") ||
    PUBLIC_LEGAL_PATHS.has(pathname.endsWith("/") ? pathname.slice(0, -1) : pathname) ||
    INTERNAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/")) ||
    PUBLIC_ASSET_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))
  ) {
    return withPrivatePortalHeaders(NextResponse.next());
  }

  const url = request.nextUrl.clone();
  url.pathname = "/maintenance";
  url.search = "";
  return withPrivatePortalHeaders(NextResponse.rewrite(url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
