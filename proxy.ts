import { NextRequest, NextResponse } from "next/server";
import { publicFirstRelease, publicFirstRoute } from "@/lib/public-first-release";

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

  if (publicFirstRelease) {
    const decision = publicFirstRoute(pathname, request.method);
    if (decision === "allow") return withPrivatePortalHeaders(NextResponse.next());
    if (decision === "api-hold") return NextResponse.json({error:"feature_not_available",message:"Public catalogue only"}, {status:503,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"}});
    const destination=request.nextUrl.clone();
    destination.pathname="/coming-soon";
    destination.search="";
    const response=NextResponse.rewrite(destination,{status:503});
    response.headers.set("Cache-Control","no-store");
    response.headers.set("X-Robots-Tag","noindex, nofollow");
    return response;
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
