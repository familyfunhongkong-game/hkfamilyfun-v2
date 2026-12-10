// Read-only launch gate; uses anonymous access, never service-role credentials.
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Public Supabase URL and key required");
const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Hong_Kong",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const rows=[];
for(let offset=0;;offset+=500){
 const {data,error}=await db.from("public_events_i18n").select("id,title_tc,start_date,end_date,cover_image_url").order("id").range(offset,offset+499);
 if(error) throw error;
 rows.push(...data);
 if(data.length<500)break;
}
const active=rows.filter(r=>!r.end_date||r.end_date>=today);
const generic=active.filter(r=>!r.cover_image_url?.trim()||/placeholder|default-cover/i.test(r.cover_image_url));
const groups=new Map();
for(const r of active){if(!r.cover_image_url||generic.includes(r))continue;const list=groups.get(r.cover_image_url)||[];list.push({id:r.id,title:r.title_tc});groups.set(r.cover_image_url,list);}
const repeated=[...groups].filter(([,list])=>list.length>1).map(([cover,events])=>({cover,events}));
const report={today,publicActive:active.length,nonGeneric:active.length-generic.length,generic:generic.map(({id,title_tc})=>({id,title:title_tc})),repeated};
console.log(JSON.stringify(report,null,2));
if(report.nonGeneric<100||generic.length>0){console.error("Launch cover gate FAIL: require >=100 non-generic active events and zero generic covers.");process.exitCode=1;}
else console.log("Cover count gate PASS; source rights, image relevance, duplicate sessions and browser QA still required.");
