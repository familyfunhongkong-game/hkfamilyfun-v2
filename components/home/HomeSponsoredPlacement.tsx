import type { PublicPromotionBanner } from "@/lib/content/public";
import { uiText, type AppLocale } from "@/lib/i18n/config";

function safeHttps(value: string) {
  try { const u = new URL(value); return u.protocol === "https:" && !u.username && !u.password ? u.href : ""; } catch { return ""; }
}
function imageUrl(value: string) {
  return safeHttps(value);
}

export default function HomeSponsoredPlacement({ banners, locale, placement }: {
  banners: PublicPromotionBanner[];
  locale: AppLocale;
  placement: "home_top" | "home_middle";
}) {
  // Public recovery remains editorial-only until advertising QA and approval.
  if (process.env.HKFF_HOME_PAID_PROMOTIONS !== "true") return null;
  const t = (tc: string, sc: string, en: string) => uiText(locale, tc, sc, en);
  const approved = banners.filter(b => b.placement === placement && b.isPaid && b.sponsorName.trim() && b.headline.trim() && safeHttps(b.targetUrl)).slice(0, placement === "home_top" ? 1 : 2);
  if (!approved.length) return null;
  return <section data-sponsored-placement={placement} aria-label={t("贊助合作","赞助合作","Sponsored promotions")} className="mx-auto max-w-[var(--hkff-content-width)] px-4 pb-7 sm:px-6 lg:px-8">
    <h2 className="hkff-display mb-3 text-xl font-extrabold text-violet-950">{t("品牌優惠及贊助推廣","品牌优惠及赞助推广","Brand offers & sponsored promotions")}</h2>
    <div className={"grid gap-4 " + (placement === "home_middle" ? "sm:grid-cols-2" : "")}>
      {approved.map(b => {
        const image = imageUrl(b.imageUrl) || imageUrl(b.mobileImageUrl);
        const mobileImage = imageUrl(b.mobileImageUrl);
        return <article key={b.id} className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm">
          {image && <picture>{mobileImage && <source media="(max-width: 639px)" srcSet={mobileImage}/>}<img src={image} alt={b.headline} loading="lazy" decoding="async" className="aspect-[16/7] w-full bg-slate-100 object-cover"/></picture>}
          <div className="p-5"><p className="text-xs font-bold text-amber-900">{t("付費廣告","付费广告","Paid advertisement")} · {b.sponsorName}</p><h3 className="hkff-display mt-2 text-xl font-extrabold">{b.headline}</h3>{b.subheadline && <p className="mt-2 text-sm leading-6 text-slate-600">{b.subheadline}</p>}<a href={safeHttps(b.targetUrl)} rel="sponsored noopener noreferrer" target="_blank" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-violet-800 px-4 py-2 text-sm font-bold text-white">{b.ctaLabel}</a></div>
        </article>;
      })}
    </div>
  </section>;
}
