import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

const COOKIE = "hkff_admin_access";
const MAX_AGE_SECONDS = 15 * 60;

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    const url = new URL(origin);
    // NextRequest.nextUrl.origin may be rewritten to localhost behind a proxy.
    // Compare the browser Origin to the actual inbound Host instead.
    if (url.host.toLowerCase() !== host.toLowerCase()) return false;
    if (url.protocol === "https:") return true;
    // HTTP is acceptable only for the isolated local E2E server.
    return url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  } catch { return false; }
}

function cleanResponse(response: NextResponse, request: NextRequest) {
  response.cookies.set(COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !["localhost", "127.0.0.1"].includes(request.headers.get("host")?.split(":")[0] || ""),
    sameSite: "strict",
    path: "/admin",
    maxAge: 0,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token || token.length > 8192) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = await requireAdmin(token);
  if (!admin.ok) return NextResponse.json({ error: admin.error }, { status: admin.status });

  // The cookie is HttpOnly. The proxy checks live database admin membership
  // on *every* protected page request; the cookie itself never grants permission.
  const response = NextResponse.json({ ok: true });
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !["localhost", "127.0.0.1"].includes(request.headers.get("host")?.split(":")[0] || ""),
    sameSite: "strict",
    path: "/admin",
    maxAge: MAX_AGE_SECONDS,
  });
  return response;
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  return cleanResponse(NextResponse.json({ ok: true }), request);
}
