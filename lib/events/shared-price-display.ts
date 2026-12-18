import { uiText, type AppLocale } from "@/lib/i18n/config";

type PriceFields = {
  price_display_mode?: unknown; price_type?: unknown; is_free?: unknown;
  show_price_on_public?: unknown; price_label?: unknown; price_text?: unknown;
  min_price?: unknown; max_price?: unknown; price_min?: unknown; price_max?: unknown;
  offer_price?: unknown; original_price?: unknown; quota_label?: unknown;
};
const text = (v: unknown) => typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : "";
const amount = (v: unknown): number | null => {
  const s = text(v); if (!s) return null;
  const n = Number(s); return Number.isFinite(n) && n >= 0 ? n : null;
};
export function formatSharedEventPrice(event: PriceFields, locale: AppLocale = "zh-Hant", editor = false): string {
  const t = (tc: string, sc: string, en: string) => uiText(locale,tc,sc,en);
  const mode = text(event.price_display_mode).toLowerCase();
  const type = text(event.price_type).toLowerCase();
  const label = text(event.price_label) || text(event.price_text);
  const min = amount(event.min_price) ?? amount(event.price_min);
  const max = amount(event.max_price) ?? amount(event.price_max);
  const offer = amount(event.offer_price), original = amount(event.original_price);
  const money = (n:number) => "HK$"+n;
  const from = (n:number) => t(money(n)+" 起",money(n)+" 起","From "+money(n));
  const unknown = t("收費待確認","收费待确认","Price TBC");
  if (mode === "hidden" || event.show_price_on_public === false) return t("不顯示價錢","不显示价格","Price hidden");
  if (mode === "free" || (!mode || mode === "unknown") && (type === "free" || event.is_free === true)) return t("免費","免费","Free");
  if (mode === "mixed" || type === "mixed" && (!mode || mode === "unknown")) {
    if (label) return label;
    return t("部分免費；部分收費","部分免费；部分收费","Free and paid activities");
  }
  if (mode === "quota") return text(event.quota_label) || t("名額有限","名额有限","Limited places");
  if (!editor && label) return label;
  if (mode === "early_bird") {
    if (offer !== null && original !== null) return t("早鳥優惠 "+money(offer)+"（原價 "+money(original)+"）","早鸟优惠 "+money(offer)+"（原价 "+money(original)+"）","Early bird "+money(offer)+" (regular "+money(original)+")");
    if (offer !== null) return t("早鳥優惠 "+money(offer),"早鸟优惠 "+money(offer),"Early bird "+money(offer));
    return label || t("早鳥優惠待確認","早鸟优惠待确认","Early-bird price TBC");
  }
  if (mode === "fixed") return min !== null ? money(min) : label || t("固定收費待確認","固定收费待确认","Fixed price TBC");
  if (mode === "range") {
    if (min !== null && max !== null && max >= min) return min===max ? money(min) : money(min)+"–"+money(max);
    return min !== null && max === null ? from(min) : label || t("價錢範圍待確認","价格范围待确认","Price range TBC");
  }
  if (mode === "from" || mode === "paid") return min !== null ? from(min) : label || t("收費活動","收费活动","Paid event");
  if (label) return label;
  if (min !== null && max !== null && max > min) return money(min)+" - "+money(max);
  if (min !== null) return money(min);
  return !mode && type==="paid" ? t("詳情請參閱官方網站","详情请参阅官方网站","See official website for details") : unknown;
}
