"use client";

import { useState, type CSSProperties } from "react";
import { isAiEventCover } from "@/lib/events/cover-gate";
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
  fullImage = false,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  style?: CSSProperties;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  compactFallback?: boolean;
  fullImage?: boolean;
}) {
  const normalizedSrc = String(src || "").trim();
  const publicCover = usePublicCoverContext();
  const verifiedCover = publicCover?.src === normalizedSrc;
  const aiIllustration = isAiEventCover(normalizedSrc);
  const aiDisclosure = publicCover?.locale === "en"
    ? "AI-generated illustration, not an actual event photograph."
    : publicCover?.locale === "zh-Hans"
      ? "AI 示意图，非活动实景。"
      : "AI 示意圖，非活動實景。";
  // Keep the visual disclosure short while retaining the full accessible explanation.
  const aiLabel = publicCover?.locale === "en"
    ? "AI Illustration"
    : publicCover?.locale === "zh-Hans"
      ? "AI示意图"
      : "AI示意圖";
  const [failedSrc, setFailedSrc] = useState("");

  const imageFailed = !normalizedSrc || failedSrc === normalizedSrc;


  if (imageFailed) {
    return publicCover ? null : <EventImageFallback compact={compactFallback} />;
  }

  return (
    <div className={fullImage ? "relative w-full" : "relative h-full w-full overflow-hidden"} style={fullImage ? { height: "auto", overflow: "visible" } : undefined}>
      <img
        key={normalizedSrc}
        src={normalizedSrc}
        alt={aiIllustration ? `${alt} — ${aiDisclosure}` : alt}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        className={[
          "relative z-10 block",
          className || "",
        ].join(" ")}
        style={fullImage ? { width: '100%', height: 'auto', maxHeight: 'none', objectFit: 'contain', transform: 'none', display: 'block' } : style}
        onError={() => {setFailedSrc(normalizedSrc);if(verifiedCover)publicCover?.fail();}}
      />
      {aiIllustration && <span data-ai-cover-label="true" className="pointer-events-none absolute bottom-1.5 right-2 z-30 m-0 border-0 bg-transparent p-0 text-right text-[10px] font-normal leading-tight tracking-normal text-white [text-shadow:0_1px_2px_#000,0_0_3px_#000]" title={aiDisclosure} aria-label={aiDisclosure}>{aiLabel}</span>}
    </div>
  );
}
