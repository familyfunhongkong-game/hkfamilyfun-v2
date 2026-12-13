import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, serviceClient } from "@/lib/admin-auth";
export const runtime = "nodejs";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
async function authorized(request:NextRequest){
 return requireAdmin((request.headers.get("authorization")||"").replace(/^Bearer\s+/i,"").trim());
}
export async function GET(request:NextRequest){
 const admin=await authorized(request);if(!admin.ok)return reply({error:admin.error},admin.status);
 const id=request.nextUrl.searchParams.get("id")||"";if(!uuid.test(id))return reply({error:"Invalid event ID"},400);
 const client=serviceClient();if(!client)return reply({error:"Service unavailable"},503);
 const current=await client.from("event_series_members").select("series_id").eq("event_id",id).maybeSingle();
 if(current.error)return reply({error:"Unable to read membership"},500);
 const event=await client.from("events").select("id,title_tc,organizer_name,merchant_id,venue_name,start_date,status").eq("id",id).maybeSingle();
 if(event.error||!event.data)return reply({error:"Event not found"},404);
 const members=current.data?await client.from("event_series_members").select("event_id,series_id,sort_order").eq("series_id",current.data.series_id).order("sort_order"):null;
 if(members?.error)return reply({error:"Unable to read series"},500);
 const ids=members?.data?.map(m=>m.event_id)||[id];
 const records=await client.from("events").select("id,title_tc,organizer_name,venue_name,start_date,status").in("id",ids);
 if(records.error)return reply({error:"Unable to read sessions"},500);
 let candidates=client.from("events").select("id,title_tc,organizer_name,venue_name,start_date,status").eq("title_tc",event.data.title_tc||"").neq("id",id).limit(100);
 candidates=event.data.merchant_id?candidates.eq("merchant_id",event.data.merchant_id):candidates.is("merchant_id",null).eq("organizer_name",event.data.organizer_name||"");
 const available=await candidates;
 if(available.error)return reply({error:"Unable to read candidates"},500);
 return reply({members:records.data||[],candidates:available.data||[],seriesId:current.data?.series_id||null});
}
export async function POST(request:NextRequest){
 const admin=await authorized(request);if(!admin.ok)return reply({error:admin.error},admin.status);
 const body=await request.json().catch(()=>null);
 if(!body||!uuid.test(String(body.id))||!uuid.test(String(body.targetId))||body.id===body.targetId||!["attach","detach"].includes(body.action))return reply({error:"Invalid request"},400);
 const result=await admin.client.rpc("admin_change_event_series",{p_anchor:body.id,p_target:body.targetId,p_action:body.action});
 if(result.error)return reply({error:"未能更新場次：請核對主辦單位、活動名稱及現有分組。"},409);
 return reply({ok:true});
}
