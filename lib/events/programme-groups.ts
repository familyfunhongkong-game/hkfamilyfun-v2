// Verified touring programmes: group presentation only. Original venue rows remain
// the authority for dates, tickets, recurrence, public visibility and map pins.
type Identity = {id:string;title_tc?:string|null;organizer_name?:string|null;source_url?:string|null};
const groups = [
 {key:"hkpl-poetry-36",ids:["581bb912-ef4f-4984-a35e-e624869db922","d38b2ed6-fe3a-46fb-9c13-c7ccf64e412a","4c9e904e-a31d-4cd1-9728-0b077141d331"],organizer:"香港公共圖書館（康樂及文化事務署）",source:"https://www.hkpl.gov.hk/en/extension-activities/event/304369/roving-exhibition-on-the-winning-entries-of-the-36th-chinese-poetry-writing-competition-2026",titles:["第36屆中文詩詞創作比賽得獎作品巡迴展覽"]},
 {key:"hkpl-reading-supernova",ids:["c4264fa8-7fe0-4189-a088-6448f689f0cb","d089551c-8871-44d0-aea5-f75b90b57521","1bb744e8-c6e1-40c5-913d-a9fd9a19ff61"],organizer:"香港公共圖書館（康樂及文化事務署）",source:"https://www.hkpl.gov.hk/en/extension-activities/event/306433/roving-exhibition-on-reading-supernova-of-reading-programme-for-children-and-youth-in-2025-2026",titles:["2025–2026年度兒童及青少年閱讀計劃「閱讀超新星」獲獎作品巡迴展覽"]},
 {key:"lcsd-space-bubble",ids:["520d7f63-c470-48d9-9069-ddbfdd921b92","0e094bcd-39f0-4020-b10c-75e87d8acef6"],organizer:"康樂及文化事務署",source:"https://www.lcsd.gov.hk/CE/CulturalService/Programme/tc/multi_arts/programs_2002.html",titles:["冬日開懷集｜玩轉太空泡泡Show（香港大會堂）","冬日開懷集｜玩轉太空泡泡Show（大埔）"]},
 {"key":"mplus-building-fantasia","ids":["f2e718fc-695f-4014-901a-f57bcf7b6c01","b9ff09b5-8498-43b0-a7bc-602a9bc2ce2e","0c7f2c60-0ca5-42fb-9e42-a641080ee853","c06c4fc4-8713-4260-b669-8298fa4aa235"],"organizer":"M+ 博物館","source":"https://www.mplus.org.hk/en/events/family-drop-in-building-fantasia","titles":["M+｜親子隨玩現場：奇幻創世記"]},
 {"key":"mplus-life-as-monster","ids":["ddfa5f8b-7895-403e-9d8e-aad0487663fd","8335d32f-f176-4bd0-a61c-f311615661e6","88f5f2b9-6707-42ae-8daf-fb4d894bc922","490a06c5-b56f-455a-9da6-ff48c1feffab"],"organizer":"M+ 博物館","source":"https://www.mplus.org.hk/en/events/family-drop-in-life-of-being-a-monster","titles":["M+｜親子隨玩現場：怪獸也有生活"]},
 {"key":"mplus-everyday-wonders","ids":["7b7bf3c8-2fae-49cf-952f-bddecdc1372a","c6e0ae68-ffa0-4c33-ac19-84f43091b9be"],"organizer":"M+ 博物館","source":"https://www.mplus.org.hk/en/events/family-drop-in-story-time-with-everyday-wonders","titles":["M+｜親子隨玩現場：日常的奇妙時刻"]},
 {"key":"mplus-unusual-drawing","ids":["fa3bfeab-30af-42e2-874c-e43ef007e8d4","0679e771-67e3-4104-878d-a85efcd4d47b"],"organizer":"M+ 博物館","source":"https://www.mplus.org.hk/en/events/family-drop-in-unusual-drawing","titles":["M+｜親子隨玩現場：畫畫不尋常"]},
];
const norm=(value:unknown)=>String(value??"").normalize("NFKC").trim().toLowerCase();
function sourcePath(value:unknown){try{const url=new URL(String(value));if(url.protocol!=="https:"||url.username||url.password)return "";return url.origin+url.pathname.replace(/\/$/,"");}catch{return "";}}
export function verifiedProgramme(event:Identity){
 return groups.find(g=>g.ids.includes(event.id)&&norm(g.organizer)===norm(event.organizer_name)&&sourcePath(event.source_url)===g.source&&g.titles.some(t=>norm(t)===norm(event.title_tc)));
}
export function groupProgrammeCards<T extends {id:string}>(matches:readonly T[],all:readonly T[],keyOf:(row:T)=>string|undefined){
 const peers=new Map<string,T[]>();for(const row of all){const key=keyOf(row);if(!key)continue;const list=peers.get(key)??[];if(!list.some(r=>r.id===row.id))list.push(row);peers.set(key,list);}
 const seen=new Set<string>();const result:{event:T;sessions:T[]}[]=[];
 for(const event of matches){const key=keyOf(event);const identity=key?"programme:"+key:"row:"+event.id;if(seen.has(identity))continue;seen.add(identity);const sessions=key?peers.get(key)??[event]:[event];result.push({event,sessions});}return result;
}
export function multiDistrictLabel(districts:readonly (string|null|undefined)[],locale:string){
 const unique=[...new Set(districts.map(x=>String(x??"").trim()).filter(Boolean))];
 if(unique.length<2)return unique[0]??"";
 return locale==="en"?`Multiple districts · ${unique.length}`:locale==="zh-Hans"?`多区举办 · ${unique.length}区`:`多區舉辦 · ${unique.length}區`;
}
export function currentProgrammeSession(row:{status?:string|null;start_date?:string|null;end_date?:string|null},today:string){return row.status==="published"&&!!row.start_date&&(row.end_date||row.start_date)>=today;}

export function programmeScheduleLabel(count:number,locale:string){return locale==="en"?`Multiple dates · ${count} schedules`:locale==="zh-Hans"?`多场次 · ${count}个日期安排`:`多場次 · ${count}個日期安排`;}
