import { isEditorialAiCover } from "./editorial-cover-location.mjs";

/** Structural check; the public revision gate still requires reviewed content. */
export function isCoverCandidate(value: unknown): value is string {
  if (typeof value !== "string" || !value || value !== value.trim() || /[\s\\\u0000-\u001f\u007f]/.test(value) || /placeholder|generic|fallback/i.test(value)) return false;
  if (/^\/images\/ai-event-covers\/[a-z0-9-]+\.webp$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && url.pathname !== "/";
  } catch { return false; }
}
export function isAiEventCover(value: unknown): boolean {
  return isEditorialAiCover(value);
}
