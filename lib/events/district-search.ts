import { DISTRICT_SELECT_OPTIONS } from "../locationOptions.ts";

const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
const simplified: Record<string,string> = {
  "區":"区","灣":"湾","東":"东","黃":"黄","觀":"观","龍":"龙","門":"门","貢":"贡","離":"离","島":"岛"
};
const simplify = (name:string) => name.replace(/[區灣東黃觀龍門貢離島]/g, ch => simplified[ch]);
const districts = DISTRICT_SELECT_OPTIONS.filter(d => d.zh.endsWith("區") && d.zh !== "多區").map(d => ({
  ...d, sc: simplify(d.zh),
  names: [d.zh, simplify(d.zh), d.en, d.en.replace(/ District$/, ""), ...(d.zh.length > 2 ? [d.zh.slice(0,-1),simplify(d.zh.slice(0,-1))] : [])].map(normalize)
}));
function lookup(value: string) {
  const key = normalize(value);
  return districts.find(d => d.names.includes(key));
}
export function districtLabel(value:string, locale:string) {
  const d = lookup(value);
  return !d ? value : locale === "en" ? d.en : locale === "zh-Hans" ? d.sc : d.zh;
}
export function districtKey(value:string) {
  return lookup(value)?.zh ?? value.trim();
}
export function matchesDistrict(value:string, filter:string) {
  return normalize(districtKey(value)) === normalize(districtKey(filter));
}
// Match all words on one occurrence before grouping, never across unrelated venues.
export function matchesEventQuery(query:string, district:string, fields:unknown[]) {
  const words = normalize(query).split(" ");
  const aliases = lookup(district)?.names || [];
  const text = normalize([...fields, district, ...aliases].join(" "));
  return words.every(word => text.includes(word));
}
