/** Public discovery classification uses explicit pricing fields, not marketing copy.
 *  Mixed means some visitors or parts of the event may pay.
 *  Unknown and hidden prices must not be presented as either confirmed free or paid.
 */
type PriceFields = { price_type?: string | null; price_display_mode?: string | null };
type PriceClass = "free" | "paid" | "mixed" | "unknown";

function modeClass(value?: string | null): PriceClass {
  const mode = (value ?? "").trim().toLowerCase();
  if (mode === "free") return "free";
  if (mode === "mixed") return "mixed";
  if (["paid", "fixed", "range", "from", "early_bird"].includes(mode)) return "paid";
  return "unknown";
}

export function classifyPublicPrice(event: PriceFields): PriceClass {
  const display = (event.price_display_mode ?? "").trim().toLowerCase();
  if (display === "hidden") return "unknown";
  const type = modeClass(event.price_type);
  const mode = modeClass(display);
  // Explicit mixed / chargeable information wins over an inconsistent free flag.
  if (type === "mixed" || mode === "mixed") return "mixed";
  if (type === "paid" || mode === "paid") return "paid";
  if (type === "free" || mode === "free") return "free";
  return "unknown";
}
