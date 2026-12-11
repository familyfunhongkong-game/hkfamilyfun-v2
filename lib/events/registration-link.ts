/** Localize only organizer routes with a verified equivalent ticket page. */
export function localizeRegistrationLink(link: string | null, locale: string): string | null {
  if (!link) return link;

  const ticket = /^https:\/\/www\.hkpm\.org\.hk\/(?:en|tc)\/visit\/ticket\/?(?=[?#]|$)/;
  if (!ticket.test(link)) return link;

  const language = locale === "en" ? "en" : "tc";
  return link.replace(ticket, `https://www.hkpm.org.hk/${language}/visit/ticket/`);
}
