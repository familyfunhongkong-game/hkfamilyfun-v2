// Read-only editorial release preflight. Never connects to Supabase or writes events.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const editable = new Set(["title_tc","official_url","source_url","price_label","recurrence_include_dates","recurrence_exclude_dates"]);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const iso = /^\d{4}-\d{2}-\d{2}$/;
const safeHttps = value => { try {const u = new URL(value); return u.protocol==="https:" && !u.username && !u.password;} catch {return false;} };
const equals = (a,b) => JSON.stringify(a) === JSON.stringify(b);
export function preflightEditorialReview(manifest, snapshot, today) {
  if (manifest.state !== "review_only_not_applied" || !iso.test(today)) throw new Error("Review-only state and Hong Kong date required");
  if (!Array.isArray(manifest.corrections) || !Array.isArray(snapshot)) throw new Error("Expected correction and snapshot arrays");
  const ids=new Set(), covers=new Set(), excluded=new Set((manifest.excluded||[]).map(x=>x.id));
  const current=new Map();
  for (const row of snapshot) { if(!uuid.test(row.id)||current.has(row.id))throw new Error("Duplicate or invalid snapshot id");current.set(row.id,row); }
  const results=[];
  for(const edit of manifest.corrections){
    if(!uuid.test(edit.id)||ids.has(edit.id)||excluded.has(edit.id))throw new Error("Duplicate, invalid or excluded correction id: "+edit.id);
    ids.add(edit.id);
    if(edit.publication!=="awaiting review" || !edit.expected?.updated_at || !edit.expected?.cover_image_url)throw new Error("Missing revision guard or review state: "+edit.id);
    for(const key of Object.keys(edit.patch||{}))if(!editable.has(key))throw new Error("Disallowed patch field: "+key);
    if(!edit.sources?.length || !edit.sources.every(safeHttps))throw new Error("Missing safe source evidence: "+edit.id);
    for(const key of ["official_url","source_url"])if(key in edit.patch && !safeHttps(edit.patch[key]))throw new Error("Unsafe URL: "+edit.id);
    for(const key of ["recurrence_include_dates","recurrence_exclude_dates"])if(key in edit.patch && (!Array.isArray(edit.patch[key])||edit.patch[key].some(d=>!iso.test(d))))throw new Error("Invalid recurrence dates: "+edit.id);
    const c=edit.cover_candidate;
    if(!c || !/^\/images\/ai-event-covers\/[a-z0-9-]+\.webp$/.test(c.path)||covers.has(c.path)||!/^([0-9a-f]{64})$/.test(c.sha256)||c.width<480||c.height<250||c.format!=="webp"||c.review!=="private_pending"||c.required_label_tc!=="AI示意圖"||c.required_label_en!=="AI illustration"||!c.provenance)throw new Error("Missing, duplicate or invalid art provenance: "+edit.id);
    covers.add(c.path);
    const actual=current.get(edit.id);
    const issues=[];
    if(!actual)issues.push("missing row");
    else{
      for(const [key,value] of Object.entries(edit.expected))if(!equals(actual[key],value))issues.push("stale "+key);
      if(actual.status!=="published"||actual.is_full!==false||actual.hidden_pending_confirmation!==false)issues.push("not eligible for this existing-public review batch");
      if(!iso.test(actual.start_date)||!iso.test(actual.end_date)||actual.start_date>actual.end_date||actual.end_date<today)issues.push("expired or invalid dates");
      if(!/placeholder|generic|fallback/i.test(actual.cover_image_url||""))issues.push("cover is not a placeholder");
    }
    results.push({id:edit.id,issues,readyForEditorialReview:issues.length===0,proposedCover:c.path});
  }
  return {mode:"read-only; not approved, applied, published or counted toward launch",total:results.length,revisionMatched:results.filter(r=>r.readyForEditorialReview).length,results};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const [manifestFile,snapshotFile,today]=process.argv.slice(2);
 if(!manifestFile||!snapshotFile||!today)throw new Error("Usage: node scripts/relaunch-editorial-preflight.mjs manifest.json read-only-snapshot.json YYYY-MM-DD");
 const result=preflightEditorialReview(JSON.parse(readFileSync(manifestFile,"utf8")),JSON.parse(readFileSync(snapshotFile,"utf8")),today);
 console.log(JSON.stringify(result,null,2));
 if(result.revisionMatched!==result.total)process.exitCode=1;
}
