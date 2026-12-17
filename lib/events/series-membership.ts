import { publicSupabase } from "@/lib/supabase/public-client";
export type SeriesMember={event_id:string;series_id:string;sort_order:number};
export async function loadSeriesMembership():Promise<SeriesMember[]|null>{
 if(!publicSupabase)return null;
 const rows:SeriesMember[]=[];
 for(let from=0;from<10000;from+=500){
 const {data,error}=await publicSupabase.from("event_series_members").select("event_id,series_id,sort_order").order("event_id").range(from,from+499);
 if(error||!data)return null;
 rows.push(...data as SeriesMember[]);
 if(data.length<500)return rows;
 }
 return null;
}
