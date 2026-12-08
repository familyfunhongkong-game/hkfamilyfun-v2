"use client";

import { useState } from "react";
import Link from "next/link";
import { isAiEventCover } from "@/lib/events/cover-gate";
import type { Event } from "@/lib/types";
import { getCalendarEventIcon, getCalendarThumbnailUrl } from "@/lib/events/calendar-icons";

/** A separate focusable link for each visible event, never nested in a date link. */
export default function CalendarEventIcon({ event }: { event: Event }) {
  const icon = getCalendarEventIcon({ category: event.category, title: event.title });
  const thumbnail = getCalendarThumbnailUrl(event.image);
  const aiCover = isAiEventCover(thumbnail);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const showImage = Boolean(thumbnail && failedImage !== thumbnail);

  return (
    <Link
      href={`/events/${encodeURIComponent(event.id)}`}
      title={aiCover ? `${event.title} — AI 示意圖 / AI illustration` : event.title}
      aria-label={`${event.title} — ${icon.label}${aiCover ? " — AI 示意圖 / AI illustration, not an event photo" : ""}`}
      className="inline-flex shrink-0 rounded-lg outline-offset-2 transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-600"
    >
      <span
        className="relative inline-flex h-6 w-6 items-center justify-center overflow-hidden rounded-lg ring-1 ring-slate-200 sm:h-8 sm:w-8"
        style={{ backgroundColor: `${icon.color}1A` }}
      >
        <span aria-hidden="true" className="text-sm leading-none sm:text-lg">{icon.emoji}</span>
        {showImage && thumbnail ? (
          <img
            src={thumbnail}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setFailedImage(thumbnail)}
          />
        ) : null}
        {showImage && aiCover && <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 text-[10px] leading-none text-white [text-shadow:0_1px_2px_#000,0_0_3px_#000]">AI</span>}
      </span>
    </Link>
  );
}
