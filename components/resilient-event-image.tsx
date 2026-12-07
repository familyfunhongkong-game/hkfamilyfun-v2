"use client";

import { useState, type CSSProperties } from "react";
import EventImageFallback from "@/components/event-image-fallback";
import { usePublicCoverContext } from "@/components/events/PublicCoverGate";

export default function ResilientEventImage({
  src,
  alt,
  className,
  style,
  loading = "lazy",
  fetchPriority,
  compactFallback = false,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  style?: CSSProperties;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  compactFallback?: boolean;
}) {
  const normalizedSrc = String(src || "").trim();
  const publicCover = usePublicCoverContext();
  const verifiedCover = publicCover?.src === normalizedSrc;
  const aiIllustration = /^\/images\/ai-event-covers\/[a-z-]+\.webp$/.test(normalizedSrc);
  const [failedSrc, setFailedSrc] = useState("");

  const imageFailed = !normalizedSrc || failedSrc === normalizedSrc;


  if (imageFailed) {
    return publicCover ? null : <EventImageFallback compact={compactFallback} />;
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      <img
        key={normalizedSrc}
        src={normalizedSrc}
        alt={aiIllustration ? alt + " — AI illustration, not an event photograph" : alt}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        className={[
          "relative z-10 block",
          className || "",
        ].join(" ")}
        style={style}
        onError={() => {setFailedSrc(normalizedSrc);if(verifiedCover)publicCover?.fail();}}
      />
      {aiIllustration && <span data-ai-cover-label="true" className="pointer-events-none absolute bottom-2 right-2 z-30 text-right text-[11px] font-normal leading-snug tracking-normal text-white [text-shadow:0_1px_2px_#000,0_0_3px_#000,0_0_5px_#000] sm:bottom-3 sm:right-3 sm:text-xs" aria-label={publicCover?.locale==="en"?"AI illustration, not an event photograph":publicCover?.locale==="zh-Hans"?"AI 示意图，并非活动实拍":"AI 示意圖，並非活動實拍"} title="AI 示意圖／非活動實拍 · AI illustration, not an event photo">{publicCover?.locale==="en"?"AI illustration":publicCover?.locale==="zh-Hans"?"AI 示意图":"AI 示意圖"}</span>}
    </div>
  );
}
