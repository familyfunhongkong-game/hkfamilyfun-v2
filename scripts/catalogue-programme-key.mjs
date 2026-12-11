// Only explicit organizer-confirmed equivalences. Never group by shared cover or source URL alone:
// the same LCSD page also lists a separate hands-on workshop.
export function programmeKey(event) {
  const normalize = value => String(value ?? "").normalize("NFKC").trim().toLowerCase();
  const bubbleTitles = new Set([
    "冬日開懷集|玩轉太空泡泡show(香港大會堂)",
    "冬日開懷集|玩轉太空泡泡show(大埔)",
  ]);
  if (bubbleTitles.has(normalize(event.title_tc)) &&
      normalize(event.organizer_name) === "康樂及文化事務署" &&
      event.source_url === "https://www.lcsd.gov.hk/CE/CulturalService/Programme/tc/multi_arts/programs_2002.html") {
    return "verified:lcsd:programs_2002:stage-show";
  }
  return JSON.stringify([normalize(event.title_tc), normalize(event.organizer_name)]);
}
