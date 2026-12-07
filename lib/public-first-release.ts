// A public, non-secret build flag. Keep MAINTENANCE_MODE available for emergency rollback.
export const publicFirstRelease = process.env.NEXT_PUBLIC_PUBLIC_FIRST_RELEASE === "true";
const PUBLIC_PAGES = new Set(["/","/today","/calendar","/events","/events/map","/favorites","/about","/contact","/report","/report/ip-complaint","/privacy","/cookies","/terms","/data-deletion","/merchant-terms","/disclaimer","/coming-soon"]);
const PUBLIC_API = new Set(["/api/health","/api/brand/family-fun-logo","/api/locale","/api/privacy/cookie-choice","/api/analytics/track"]);
const PUBLIC_ASSETS = new Set(["/favicon.ico","/logo.png","/robots.txt","/sitemap.xml","/images/verified-event-placeholder.svg"]);
for (const asset of ["/images/ai-event-covers/creative-chinese-characters.webp","/images/ai-event-covers/cambrian-party.webp","/images/ai-event-covers/conversing-colours.webp","/images/ai-event-covers/black-kites.webp","/images/ai-event-covers/everyday-wonders.webp","/images/ai-event-covers/unusual-drawing.webp","/images/ai-event-covers/sea-turtle.webp","/images/ai-event-covers/mini-figures.webp","/images/ai-event-covers/nature-palette.webp","/images/ai-event-covers/marine-biodiversity.webp","/images/ai-event-covers/ink-bamboo.webp","/images/ai-event-covers/prehistoric-life.webp","/images/ai-event-covers/library-storytime.webp"]) PUBLIC_ASSETS.add(asset);
for (const asset of ["/images/ai-event-covers/winter-farm.webp","/images/ai-event-covers/chinese-writing-history.webp","/images/ai-event-covers/west-kowloon-christmas.webp","/images/ai-event-covers/oi-art-garden.webp"]) PUBLIC_ASSETS.add(asset);
for (const name of ["hong-kong-jelly","children-book-fair","discovery-bay-christmas-market","wetland-discovery","plastic-recycling-carnival","disaster-preparedness"]) PUBLIC_ASSETS.add("/images/ai-event-covers/"+name+".webp");
// Exact catalogue illustration paths; exposing an illustration does not approve an event record.
for (const name of ["reading-superstars","harbour-carnival","air-science","winter-story-books","creative-craft-books","natural-science-books","legends-biography-books","dinosaur-books","imperial-workshops","ice-dance","explore-3d","organ-recital","heavenly-horses","gifts-of-joy","bounce-fest","ceramics-camp","rose-window-camp","ink-calligraphy-camp","renaissance-camp","christmas-picture-book","oil-landscape-camp","nature-atelier","young-painter","house-of-swans","fantasy-world-workshop","monster-life-workshop","magic-academy","qing-court-seasons","tiangong-exhibition","shenzhou-space-travel","children-storytelling","city-through-time","nutcracker-ballet","deep-space-another-world","deep-space-game-on","deep-space-islands","deep-space-monuments","deep-space-natural-science","wild-asia","horn-piano-fairytale","picture-book-joy","ngong-ping-christmas","ocean-park-winter","chinese-poetry","winter-trade-fair","silk-road-art","theme-park-christmas","christmas-keychain","santa-happiness-lab"]) PUBLIC_ASSETS.add("/images/ai-event-covers/"+name+".webp");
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
