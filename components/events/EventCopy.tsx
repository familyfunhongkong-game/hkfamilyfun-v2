import { isCoverCandidate } from "@/lib/events/cover-gate";
import { uiText, type AppLocale } from "@/lib/i18n/config";
import { eventCopyTokens } from "@/lib/events/event-copy.mjs";
import { Fragment } from "react";

/** React text only: native pasted Unicode, emoji, bullets and line breaks.
 * No raw HTML, Markdown execution or arbitrary pasted markup.
 */
export function EventCopy({ text }: { text: string }) {
  return <div data-event-copy className="min-w-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm font-medium leading-7 text-slate-700 sm:text-base sm:leading-8" dir="auto">{eventCopyTokens(text).map((part,index)=>part.href ? <a key={index} href={part.href} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all font-semibold text-purple-700 underline underline-offset-2">{part.text}</a> : <Fragment key={index}>{part.text}</Fragment>)}</div>;
}

export function EventOriginalImageLink({ src, locale = "zh-Hant" }: { src?: string | null; locale?: AppLocale }) {
  if (!isCoverCandidate(src)) return null;
  return <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5">
    {src === "/images/official-event-covers/canto-mas-on-the-beach-2026.webp" && <span className="text-xs font-medium text-slate-600">{uiText(locale,"主辦方提供海報","主办方提供海报","Organizer-supplied poster")}</span>}
    <a data-event-original-image href={src} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center rounded-xl bg-purple-50 px-3 text-sm font-bold text-purple-700 hover:bg-purple-100">{uiText(locale,"查看完整圖片","查看完整图片","View full image")} ↗</a>
  </div>;
}
