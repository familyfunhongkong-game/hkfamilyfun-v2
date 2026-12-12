import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source=await readFile("components/events/OrganizerLinks.tsx","utf8");
assert(source.includes("if(!website&&!links.length)return null;"));
assert(source.includes("const website=web(event.organizer_website);"));
assert(source.includes(".filter(x=>x.href)"));
assert(!source.includes("web(event.official_url)"));
assert(!source.includes("web(event.official_website_url)"));
assert(!source.includes("event.contact_email"));
for(const file of ["app/events/[id]/page.tsx","app/admin/events/[id]/page.tsx","app/merchant/events/[id]/preview/page.tsx","app/merchant/events/[id]/edit/page.tsx"]){
 const s=await readFile(file,"utf8");
 assert(s.includes('import OrganizerLinks from "@/components/events/OrganizerLinks"'),file);
 assert(s.includes("<OrganizerLinks"),file);
}
console.log("PASS organizer opt-in visibility source contract across public, admin and merchant surfaces");
