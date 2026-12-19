import { matchesDistrict, matchesEventQuery } from "@/lib/events/district-search";
import { classifyPublicPrice } from "@/lib/events/public-price";
import { loadSeriesMembership } from "@/lib/events/series-membership";
import { isCoverCandidate } from "@/lib/events/cover-gate";
import { NextRequest, NextResponse } from "next/server";
import { publicSupabase } from "@/lib/supabase/public-client";
import { eventOccursOn } from "@/lib/events/recurrence";
import type { EventRecord } from "@/lib/events/public-event-records";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"no-store, max-age=0", "X-Content-Type-Options":"nosniff"};
// Only fields already exposed by the anonymous catalogue view. No service role.
const fields = "id,title,title_tc,title_sc,title_en,short_description_tc,short_description_sc,short_description_en,description_tc,description_sc,description_en,organizer_name,merchant_name,cover_image_url,gallery_image_urls,cover_image_zoom,cover_image_offset_x,cover_image_offset_y,cover_image_focus_y,cover_image_rotate,cover_image_flip_x,cover_image_flip_y,cover_image_filter,cover_image_brightness,cover_image_contrast,cover_image_saturation,start_date,end_date,start_time,end_time,recurrence_type,recurrence_weekdays,recurrence_include_dates,recurrence_exclude_dates,recurrence_note,venue_name,venue_name_sc,venue_name_en,address,address_sc,address_en,area,district,mtr_station,price_type,price_display_mode,price_label,min_price,max_price,original_price,offer_price,quota_label,age_groups,age_min,age_max,activity_category,category,is_indoor,is_sen_friendly,is_free,is_full,registration_required,registration_url,booking_url,official_url,source_url,cta_type,cta_label,google_map_url,google_map_embed_url,source_type,created_at,updated_at,published_at,status,tags,highlights,terms,remarks";
const normalize = (v: unknown) => String(v ?? "").normalize("NFKC").toLowerCase().trim();
const bad = () => NextResponse.json({error:"invalid_search_parameters"},{status:400,headers});
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const q = normalize(p.get("q"));
  const district = normalize(p.get("district"));
  const price = p.get("price") ?? "all";
  const date = p.get("date") ?? "";
  const limitText = p.get("limit") ?? "50";
  const offsetText = p.get("offset") ?? "0";
  if (q.length>100 || district.length>60 || !["all","free","paid"].includes(price)
      || !/^\d{1,3}$/.test(limitText) || !/^\d{1,5}$/.test(offsetText)) return bad();
  const limit = Number(limitText), offset = Number(offsetText);
  if (limit<1 || limit>100 || offset>10000) return bad();
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date+"T00:00:00Z")) || new Date(date+"T00:00:00Z").toISOString().slice(0,10)!==date)) return bad();
  if (!publicSupabase) return NextResponse.json({error:"catalogue_unavailable"},{status:503,headers});
  try {
    const rows: (EventRecord & {is_free?: boolean | null})[] = [];
    // Bounded batches, stable ordering. RLS remains the only visibility authority.
    for (let from=0; from<10000; from+=500) {
      const {data,error} = await publicSupabase.from("public_events_i18n").select(fields).eq("status","published").order("start_date").order("id").range(from,from+499);
      if (error || !data) throw new Error("catalogue read failed");
      rows.push(...(data as unknown as typeof rows));
      if (data.length<500) break;
      if (from===9500) throw new Error("catalogue capacity exceeded");
    }
    const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
    const matches = rows.filter(e=>{
      if (e.status!=="published" || !isCoverCandidate(e.cover_image_url) || !e.start_date || ((e.end_date || e.start_date)<today)) return false;
      if (normalize(e.title_tc||e.title).startsWith("hkff e2e") || normalize(e.venue_name).includes("hkff e2e test")) return false;
      if (q && !matchesEventQuery(q, String(e.district || e.area || ""), [e.title,e.title_tc,e.title_sc,e.title_en,e.short_description_tc,e.short_description_sc,e.short_description_en,e.description_tc,e.description_sc,e.description_en,e.organizer_name,e.merchant_name,e.venue_name,e.venue_name_sc,e.venue_name_en,e.address,e.address_sc,e.address_en,e.district,e.area,e.mtr_station,e.activity_category,e.category,e.tags])) return false;
      if(district && district!=="all" && !matchesDistrict(String(e.district||e.area||""), district)) return false;
      const priceClass=classifyPublicPrice(e);
      if(price==="free"&&priceClass!=="free" || price==="paid"&&priceClass!=="paid"&&priceClass!=="mixed") return false;
      return !date || eventOccursOn({startDate:e.start_date,endDate:e.end_date,recurrenceType:e.recurrence_type,recurrenceWeekdays:e.recurrence_weekdays,recurrenceIncludeDates:e.recurrence_include_dates,recurrenceExcludeDates:e.recurrence_exclude_dates},date);
    });
    const membership=await loadSeriesMembership();
    const byId=new Map((membership||[]).map(m=>[m.event_id,m]));
    return NextResponse.json({events:matches.slice(offset,offset+limit).map(event=>({...event,series_id:byId.get(event.id)?.series_id,series_order:byId.get(event.id)?.sort_order,series_membership_loaded:membership!==null})),total:matches.length,nextOffset:offset+limit<matches.length?offset+limit:null},{headers});
  } catch {
    return NextResponse.json({error:"catalogue_unavailable"},{status:503,headers});
  }
}
