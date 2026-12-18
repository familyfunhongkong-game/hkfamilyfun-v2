/** Stable event programme identity for title + organiser matching.
 * Whitespace is ignored after Unicode NFKC normalization; venue/date are
 * deliberately NOT part of the identity because a programme may tour.
 * This is a candidate match only; editorial approval remains required.
 */
export function normalizeProgrammeIdentity(value: string | null | undefined): string {
  return String(value ?? "").normalize("NFKC").toLowerCase().replace(/[\s　]+/g, "").trim();
}
