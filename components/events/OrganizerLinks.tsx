import { Globe, Facebook, Instagram, Youtube, MessageCircle, Mail, Phone, ExternalLink } from "lucide-react";
import { uiText, type AppLocale } from "@/lib/i18n/config";
export type OrganizerFields = {
 organizer_name?: unknown; merchant_name?: unknown; organizer_website?: unknown; official_website_url?: unknown; official_url?: unknown;
 organizer_facebook_url?: unknown; organizer_instagram_url?: unknown; organizer_youtube_url?: unknown;
 organizer_public_email?: unknown; organizer_public_whatsapp?: unknown; organizer_public_phone?: unknown;
};
const clean=(x:unknown)=>typeof x==="string"?x.trim():"";
function web(value:unknown,domains?:string[]){try{const u=new URL(clean(value));if(u.protocol!=="https:"||u.username||u.password||!u.hostname||domains&&!domains.some(d=>u.hostname===d||u.hostname.endsWith("."+d)))return "";return u.href;}catch{return "";}}
export default function OrganizerLinks({event,locale="zh-Hant"}:{event:OrganizerFields;locale?:AppLocale}){
 const t=(tc:string,sc:string,en:string)=>uiText(locale,tc,sc,en);
 const name=clean(event.organizer_name)||clean(event.merchant_name);
 const website=web(event.organizer_website)||web(event.official_website_url)||web(event.official_url);
 const email=clean(event.organizer_public_email), phone=clean(event.organizer_public_phone).replace(/[^+\d]/g,""), wa=clean(event.organizer_public_whatsapp).replace(/\D/g,"");
 const links=[
 {label:"Facebook",href:web(event.organizer_facebook_url,["facebook.com","fb.com"]),Icon:Facebook,tone:"text-blue-700"},
 {label:"Instagram",href:web(event.organizer_instagram_url,["instagram.com"]),Icon:Instagram,tone:"text-pink-700"},
 {label:"YouTube",href:web(event.organizer_youtube_url,["youtube.com","youtu.be"]),Icon:Youtube,tone:"text-red-700"},
 {label:"WhatsApp",href:wa.length>=8&&wa.length<=15?"https://wa.me/"+(wa.length===8?"852"+wa:wa):"",Icon:MessageCircle,tone:"text-emerald-700"},
 {label:"Email",href:/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)?"mailto:"+email:"",Icon:Mail,tone:"text-slate-700"},
 {label:t("電話","电话","Phone"),href:/^\+?\d{8,15}$/.test(phone)?"tel:"+phone:"",Icon:Phone,tone:"text-slate-700"}
 ].filter(x=>x.href);
 if(!name&&!website&&!links.length)return null;
 return <section data-organizer-links className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
 <h2 className="text-base font-black text-slate-950">{t("主辦單位及官方連結","主办单位及官方链接","Organizer & official links")}</h2>
 {name&&<p className="mt-2 text-sm font-bold text-slate-800">{name}</p>}
 {website&&<a href={website} target="_blank" rel="noopener noreferrer" className="mt-3 flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-3 text-purple-700 hover:bg-purple-50"><Globe size={20} className="shrink-0"/><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{t("官方網站／活動頁","官方网站／活动页","Official website / event page")}</span><span className="block text-xs [overflow-wrap:anywhere]">{new URL(website).hostname}</span></span><ExternalLink size={15} className="shrink-0"/></a>}
 {links.length>0&&<div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{links.map(({label,href,Icon,tone})=><a key={label} href={href} target={href.startsWith("https:")?"_blank":undefined} rel="noopener noreferrer" className={"flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold hover:bg-slate-50 "+tone}><Icon size={18} className="shrink-0"/><span>{label}</span></a>)}</div>}
 </section>;
}
