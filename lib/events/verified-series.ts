// Approved database membership is authoritative. The six previously reviewed groups are a fallback only when the lookup fails.
import type { SeriesMember } from "./series-membership";
// Explicit reviewed programme membership; never merge merely by title or organizer.
export const verifiedSeries = [
  [
    "c4264fa8-7fe0-4189-a088-6448f689f0cb",
    "d089551c-8871-44d0-aea5-f75b90b57521",
    "1bb744e8-c6e1-40c5-913d-a9fd9a19ff61"
  ],
  [
    "d38b2ed6-fe3a-46fb-9c13-c7ccf64e412a",
    "581bb912-ef4f-4984-a35e-e624869db922",
    "4c9e904e-a31d-4cd1-9728-0b077141d331"
  ],
  [
    "f2e718fc-695f-4014-901a-f57bcf7b6c01",
    "b9ff09b5-8498-43b0-a7bc-602a9bc2ce2e",
    "0c7f2c60-0ca5-42fb-9e42-a641080ee853",
    "c06c4fc4-8713-4260-b669-8298fa4aa235"
  ],
  [
    "ddfa5f8b-7895-403e-9d8e-aad0487663fd",
    "8335d32f-f176-4bd0-a61c-f311615661e6",
    "88f5f2b9-6707-42ae-8daf-fb4d894bc922",
    "490a06c5-b56f-455a-9da6-ff48c1feffab"
  ],
  [
    "7b7bf3c8-2fae-49cf-952f-bddecdc1372a",
    "c6e0ae68-ffa0-4c33-ac19-84f43091b9be"
  ],
  [
    "fa3bfeab-30af-42e2-874c-e43ef007e8d4",
    "0679e771-67e3-4104-878d-a85efcd4d47b"
  ]
];
export function seriesIds(id:string,members:SeriesMember[]|null=null):string[]{
 if(members===null)return verifiedSeries.find(g=>g.includes(id))||[id];
 const key=members.find(m=>m.event_id===id)?.series_id;
 return key?members.filter(m=>m.series_id===key).sort((a,b)=>a.sort_order-b.sort_order||a.event_id.localeCompare(b.event_id)).map(m=>m.event_id):[id];
}
export function seriesKey(id:string,members:SeriesMember[]|null=null):string{return seriesIds(id,members)[0]||id;}
export function groupMatched<T extends {id:string}>(matched:T[],all:T[]=matched,members:SeriesMember[]|null=null):{event:T;sessions:T[]}[]{
 const seen=new Set<string>();
 return matched.flatMap(event=>{const key=seriesKey(event.id,members);if(seen.has(key))return [];seen.add(key);
 const ids=seriesIds(event.id,members);const sessions=ids.flatMap(id=>all.filter(x=>x.id===id));
 return [{event,sessions:sessions.length?sessions:[event]}];});
}
