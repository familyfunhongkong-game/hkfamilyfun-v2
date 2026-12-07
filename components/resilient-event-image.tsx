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
  const [loadedSrc, setLoadedSrc] = useState("");
  const imageFailed = !normalizedSrc || failedSrc === normalizedSrc;
  const imageLoaded = !imageFailed && (verifiedCover || loadedSrc === normalizedSrc);

  if (imageFailed) {
    return publicCover ? null : <EventImageFallback compact={compactFallback} />;
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!publicCover && <div className="absolute inset-0 z-0"><EventImageFallback compact={compactFallback} /></div>}
      <img
        key={normalizedSrc}
        src={normalizedSrc}
        alt={imageLoaded ? (aiIllustration ? alt + " — AI illustration, not an event photograph" : alt) : ""}
        aria-hidden={!imageLoaded}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        className={[
          "relative z-10 transition-opacity duration-150",
          imageLoaded ? "opacity-100" : "opacity-0",
          className || "",
        ].join(" ")}
        style={style}
        onLoad={() => setLoadedSrc(normalizedSrc)}
        onError={() => {setFailedSrc(normalizedSrc);if(verifiedCover)publicCover?.fail();}}
      />
      {aiIllustration && imageLoaded && <span data-ai-cover-label="true" className="pointer-events-none absolute right-1 top-1 z-30 max-w-[90%] rounded bg-slate-950/90 px-1.5 py-0.5 text-[9px] font-bold leading-tight text-white sm:text-[11px]" title="AI 示意圖／非活動實拍 · AI illustration, not an event photo">{publicCover?.locale==="en"?"AI illustration · Not an event photo":publicCover?.locale==="zh-Hans"?"AI示意图 · 非活动实景":"AI示意圖 · 非活動實景"}</span>}
    </div>
  );
}
