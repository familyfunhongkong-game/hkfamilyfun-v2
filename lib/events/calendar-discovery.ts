// Calendar query handling is pure, bounded and independent of the visitor time zone.
type QueryValue=string|string[]|undefined;
export type CalendarQuery=Record<string,QueryValue>;
export type CalendarFilters={q:string;district:string;category:string;price:string;sen:boolean;indoor:boolean};
const one=(v:QueryValue)=>typeof v==="string"?v:"";
export function validMonth(value:string){return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)&&Number(value.slice(0,4))>=1900&&Number(value.slice(0,4))<=2100;}
export function monthKey(value:QueryValue,today:string){const s=one(value);return validMonth(s)?s:today.slice(0,7);}
export function shiftMonth(key:string,delta:number){const [year,month]=key.split("-").map(Number);const d=new Date(Date.UTC(year,month-1+delta,1));const next=d.toISOString().slice(0,7);return validMonth(next)?next:key;}
export function selectedDay(value:QueryValue,month:string){const s=one(value);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.slice(0,7)!==month)return "";const [y,m,d]=s.split("-").map(Number);return d>=1&&d<=new Date(Date.UTC(y,m,0)).getUTCDate()?s:"";}
export function calendarFilters(q:CalendarQuery,districts:readonly string[],categories:readonly string[]):CalendarFilters{
 const district=one(q.district),category=one(q.category),price=one(q.price);
 return {q:one(q.q).trim().slice(0,120),district:districts.includes(district)?district:"",category:categories.includes(category)?category:"",price:["free","paid","mixed"].includes(price)?price:"",sen:one(q.sen)==="true",indoor:one(q.indoor)==="true"};
}
type FilterEvent={title:string;shortDescription?:string;description?:string;district:string;category:string;priceType:string;senFriendly:boolean;indoor?:boolean;venue?:string;organizer?:string;tags?:string[];mtrStation?:string;address?:string};
const normalize=(s:string)=>s.normalize("NFKC").toLowerCase();
export function matchesCalendarFilters(e:FilterEvent,f:CalendarFilters){const haystack=normalize([e.title,e.shortDescription,e.description,e.district,e.category,e.venue,e.organizer,e.mtrStation,e.address,...(e.tags??[])].filter(Boolean).join(" "));return (!f.q||haystack.includes(normalize(f.q)))&&(!f.district||e.district===f.district)&&(!f.category||e.category===f.category)&&(!f.price||e.priceType===f.price)&&(!f.sen||e.senFriendly)&&(!f.indoor||!!e.indoor);}
export function calendarHref(month:string,f:CalendarFilters,day="",anchor=false){const p=new URLSearchParams({month});if(f.q)p.set("q",f.q);if(f.district)p.set("district",f.district);if(f.category)p.set("category",f.category);if(f.price)p.set("price",f.price);if(f.sen)p.set("sen","true");if(f.indoor)p.set("indoor","true");if(day)p.set("day",day);return "/calendar?"+p.toString()+(anchor?"#calendar-results":"");}
