// Imported images are review candidates only. Publication still requires rights checks.
export function eventImageCandidate(value, baseUrl) {
  const raw = typeof value === "string" ? value : value?.url || value?.contentUrl;
  if (typeof raw !== "string" || !raw.trim() || raw.length > 4096) return "";
  try {
    const url = new URL(raw.trim(), baseUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.pathname === "/") return "";
    const path = decodeURIComponent(url.pathname).toLowerCase();
    if (/\.(?:svgz?|ico|gif|html?|pdf)(?:$|[;/])/.test(path) ||
        /(?:^|[/_.-])(?:favicon|logo|icons?|sprite|avatar|spinner|loading|tracking|pixel|badge|placeholder|fallback|generic|fa-[a-z-]+)(?:[/_.-]|$)/.test(path)) return "";
    return url.href;
  } catch { return ""; }
}

export function importedOfferPrice(value) {
  if (typeof value !== "number" && !(typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value.trim()))) return NaN;
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? price : NaN;
}
