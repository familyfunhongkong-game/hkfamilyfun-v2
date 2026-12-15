/** Only localise official links with a verified one-to-one language prefix.
 * Do not invent translated URLs for other domains or generic organisers.
 * Preserve path, query and fragment; the event source data remains unchanged.
 */
export function preferTraditionalChineseOfficialUrl(
  value: string | null | undefined,
  locale: string,
): string | null {
  if (!value) return null;
  if (locale !== "zh-Hant") return value;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return value;
    if (
      url.hostname.toLowerCase() === "www.hkpl.gov.hk" &&
      url.pathname.startsWith("/en/extension-activities/")
    ) {
      url.pathname = "/tc/" + url.pathname.slice("/en/".length);
      return url.href;
    }
  } catch { /* Keep the original value, do not fabricate a URL. */ }
  return value;
}
