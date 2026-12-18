import { AVAILABLE_AI_COVERS } from "./available-ai-covers";

/** Structural check; the public revision gate still requires reviewed content. */
export function isCoverCandidate(value: unknown): value is string {
  if (typeof value !== "string" || !value || value !== value.trim() || /[\s\\\u0000-\u001f\u007f]/.test(value) || /placeholder|generic|fallback/i.test(value)) return false;
  if (/^\/images\/ai-event-covers\/[a-z0-9-]+\.webp$/.test(value)) return AVAILABLE_AI_COVERS.has(value);
  if (value === "/images/editorial-event-covers/canto-mas-on-the-beach-2026.svg") return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && url.pathname !== "/";
  } catch { return false; }
}
export function isAiEventCover(value: unknown): boolean {
  return typeof value === "string" && /^\/images\/ai-event-covers\/[a-z0-9-]+\.webp$/.test(value);
}


/** Reject obvious non-event web assets without making network requests. */
export function eventImageCandidate(value: unknown, baseUrl: string): string {
  const raw = typeof value === "string" ? value : value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>).url || (value as Record<string, unknown>).contentUrl : "";
  if (typeof raw !== "string" || !raw.trim() || raw.length > 4096) return "";
  try {
    const url = new URL(raw.trim(), baseUrl);
    if (!isCoverCandidate(url.href) || url.port && url.port !== "443") return "";
    const path = decodeURIComponent(url.pathname).toLowerCase();
    if (/\.(?:svg|ico|gif)(?:$|[;/])/.test(path) ||
        /(?:^|[\/_.-])(?:favicon|logo|icons?|sprite|avatar|spinner|loading|tracking|pixel|badge|placeholder|fallback|generic|fa-[a-z-]+)(?:[\/_.-]|$)/.test(path)) return "";
    return url.href;
  } catch { return ""; }
}
