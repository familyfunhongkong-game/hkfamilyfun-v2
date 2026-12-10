// A public, non-secret build flag. Keep MAINTENANCE_MODE available for emergency rollback.
export const publicFirstRelease = process.env.NEXT_PUBLIC_PUBLIC_FIRST_RELEASE === "true";
const PUBLIC_PAGES = new Set(["/","/today","/calendar","/events","/events/map","/favorites","/about","/contact","/report","/report/ip-complaint","/privacy","/cookies","/terms","/data-deletion","/merchant-terms","/disclaimer","/coming-soon"]);
const PUBLIC_API = new Set(["/api/health","/api/brand/family-fun-logo","/api/locale","/api/privacy/cookie-choice","/api/analytics/track"]);
const PUBLIC_ASSETS = new Set(["/favicon.ico","/logo.png","/robots.txt","/sitemap.xml","/images/verified-event-placeholder.svg"]);
for (const asset of ["/images/ai-event-covers/creative-chinese-characters.webp","/images/ai-event-covers/cambrian-party.webp","/images/ai-event-covers/conversing-colours.webp","/images/ai-event-covers/black-kites.webp","/images/ai-event-covers/everyday-wonders.webp","/images/ai-event-covers/unusual-drawing.webp","/images/ai-event-covers/sea-turtle.webp","/images/ai-event-covers/mini-figures.webp","/images/ai-event-covers/nature-palette.webp","/images/ai-event-covers/marine-biodiversity.webp","/images/ai-event-covers/ink-bamboo.webp","/images/ai-event-covers/prehistoric-life.webp","/images/ai-event-covers/library-storytime.webp"]) PUBLIC_ASSETS.add(asset);
// Exact owned artwork routes; publication remains gated by the verified database revision.
for (const asset of ["/images/ai-event-covers/chinese-writing-history.webp","/images/ai-event-covers/hong-kong-jelly.webp","/images/ai-event-covers/winter-farm.webp","/images/ai-event-covers/discovery-bay-christmas-market.webp","/images/ai-event-covers/oi-art-garden.webp","/images/ai-event-covers/children-book-fair.webp","/images/ai-event-covers/plastic-recycling-carnival.webp","/images/ai-event-covers/west-kowloon-christmas.webp","/images/ai-event-covers/wetland-discovery.webp","/images/ai-event-covers/disaster-preparedness.webp"]) PUBLIC_ASSETS.add(asset);
PUBLIC_ASSETS.add("/images/ai-event-covers/hong-kong-park-bird-watching.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/lcsd-fantasy-space.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/lcsd-four-days.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hong-kong-park-arts-corner.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/amazing-toy-show-2026.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/mplus-design-ah.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/central-christmas-town.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hkpm-silk-roads.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/library-dinosaur-books.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/library-creative-arts-crafts.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/library-winter-stories.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/library-natural-science.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/library-little-athletes.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/library-chinese-poetry.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/lcsd-puppet-workshop.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/lcsd-clown-movement-workshop.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/library-reading-supernova.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hkpm-silk-roads-exhibition.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/space-shenzhou13.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/space-wild-asia.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/space-explore-3d.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/space-astronaut-log.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/mplus-life-as-monster.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/mplus-building-fantasia.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hong-kong-flower-show-2027.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/lcsd-bubble-show-space.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/lcsd-bubble-workshop.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hkac-starry-night-window.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hkac-ink-calligraphy.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hkac-renaissance-art.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hkac-christmas-picture-book.webp");
for (const asset of ["/favicon-32.png","/apple-touch-icon.png","/family-fun-192.png","/family-fun-512.png","/family-fun-maskable-512.png","/manifest.webmanifest"]) PUBLIC_ASSETS.add(asset);
PUBLIC_ASSETS.add("/images/ai-event-covers/hkac-landscape-oil.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hkac-nature-atelier.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/hkac-young-painter.webp");
PUBLIC_ASSETS.add("/images/ai-event-covers/science-microorganisms.webp");
const isPrefix = (p:string,prefix:string) => p===prefix || p.startsWith(prefix+"/");
const eventDetail = /^\/(events|featured)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function publicFirstRoute(pathname:string,method:string): "allow"|"api-hold"|"page-hold" {
 const path=pathname.replace(/\/+$/,"")||"/";
 // Existing protected admin operations and token-scoped review routes retain their own auth.
 if(isPrefix(path,"/admin")||isPrefix(path,"/api/admin")||isPrefix(path,"/event-review")||path==="/api/event-review"||path==="/api/cron/archive-expired-events")return "allow";
 if(path==="/api/public/events/search")return method==="GET"||method==="HEAD"?"allow":"api-hold";
 if(isPrefix(path,"/api"))return PUBLIC_API.has(path)?"allow":"api-hold";
 if(method!=="GET"&&method!=="HEAD")return "api-hold";
 if(PUBLIC_PAGES.has(path)||PUBLIC_ASSETS.has(path)||isPrefix(path,"/_next/static")||path==="/_next/image"||eventDetail.test(path))return "allow";
 return "page-hold";
}
