// Compile owned static editorial artwork to WebP. No external image APIs.
import {mkdir,readFile} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import sharp from "sharp";
const root=process.cwd();
const manifest=JSON.parse(await readFile("assets/editorial-cover-source/manifest.json","utf8"));
const seen=new Set();
for(const entry of manifest){
 if(seen.has(entry.cover))continue;
 seen.add(entry.cover);
 const out=resolve(root,"public"+entry.cover);
 if(entry.source){
  await mkdir(dirname(out),{recursive:true});
  await sharp(await readFile(entry.source)).webp({quality:85}).toFile(out);
 }
 const meta=await sharp(out).metadata();
 if(meta.format!=="webp"||meta.width<480||meta.height<250)throw Error("Invalid cover "+entry.cover);
 console.log("PASS artwork",entry.cover,meta.width,meta.height);
}
