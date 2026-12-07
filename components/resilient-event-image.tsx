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
    <div className={`relative h-full w-full overflow-hidden${aiIllustration ? " flex flex-col" : ""}`}>
      <div className={aiIllustration ? "relative min-h-0 flex-1 overflow-hidden" : "contents"}>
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
      </div>
      {aiIllustration && <span data-ai-cover-label="true" className="block shrink-0 bg-white px-2 py-1 text-right text-[10px] font-normal leading-tight text-slate-600 sm:text-[11px]" title="AI 示意圖／非活動實拍 · AI illustration, not an event photo">{publicCover?.locale==="en"?"AI illustration · Not an event photo":publicCover?.locale==="zh-Hans"?"AI示意图 · 非活动实景":"AI示意圖 · 非活動實景"}</span>}
    </div>
  );
}
