/** Structural check only. Actual artwork rights, image decode and source facts
 * must also pass editorial QA before an event can be published. */
const ownedCover = /^\/images\/(?:ai-event-covers|official-event-covers)\/[a-z0-9-]+\.webp$/;
const obviousInterfaceAsset = /(?:^|\/)(?:fa-eye|favicon|logo|icon)(?:[._-]|$)/i;
export function isCoverCandidate(value: unknown): value is string {
  if (typeof value !== "string" || !value || value !== value.trim() ||
      /[\s\\\u0000-\u001f\u007f]/.test(value) ||
      /placeholder|generic|fallback/i.test(value)) return false;
  if (ownedCover.test(value)) return true;
  // Do not allow arbitrary relative paths, especially internal UI icons.
  if (value.startsWith("/")) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname === "/") return false;
    if (obviousInterfaceAsset.test(url.pathname) || /\.(svg|ico|pdf)$/i.test(url.pathname)) return false;
    return true;
  } catch { return false; }
}
export function isAiEventCover(value: unknown): boolean {
  return typeof value === "string" && /^\/images\/ai-event-covers\/[a-z0-9-]+\.webp$/.test(value);
}
