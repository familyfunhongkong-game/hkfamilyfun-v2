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
      {aiIllustration && <span data-ai-cover-label="true" className="pointer-events-none absolute bottom-0 right-0 z-30 bg-gradient-to-tl from-black/75 via-black/45 to-transparent pb-1.5 pl-5 pr-2 pt-3 text-right text-[10px] font-normal leading-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.85)] sm:text-[11px]" title="AI 示意圖／非活動實拍 · AI illustration, not an event photo">{publicCover?.locale==="en"?"AI illustration":publicCover?.locale==="zh-Hans"?"AI 示意图":"AI 示意圖"}</span>}
    </div>
  );
}
