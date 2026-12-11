// Exact content-addressed editorial assets in existing HKFF storage only.
const localPattern = /^\/images\/ai-event-covers\/[a-z0-9-]+\.webp$/;
const storedPattern = /^https:\/\/(uiyrbqqvgnfhfdhedmav|gwoiocllrgdwuxzibcuu)\.supabase\.co\/storage\/v1\/object\/public\/event-images\/editorial-ai\/v1\/([a-f0-9]{64})\.webp$/;
export function storedAiCover(value) {
  if (typeof value !== "string" || value !== value.trim()) return null;
  const m = storedPattern.exec(value);
  return m ? { project: m[1], sha256: m[2] } : null;
}
export function isEditorialAiCover(value) {
  return typeof value === "string" && value === value.trim() && (localPattern.test(value) || storedAiCover(value) !== null);
}
