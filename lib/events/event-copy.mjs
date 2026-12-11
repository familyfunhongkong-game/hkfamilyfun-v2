// Shared text-only event copy pipeline. Never fetch pasted image URLs.
export function safeEventCopyUrl(value) {
  if(typeof value!=="string" || /[\s\\\u0000-\u001f\u007f]/.test(value))return null;
  try {
    const url=new URL(value);
    return (url.protocol==="https:"||url.protocol==="http:") && !url.username && !url.password ? url.href : null;
  }catch{return null;}
}
export function notoEmojiFromUrl(value) {
  if(typeof value!=="string")return null;
  const match=/^https:\/\/fonts\.gstatic\.com\/s\/e\/notoemoji\/\d+(?:\.\d+)*\/([0-9a-f]+(?:_[0-9a-f]+){0,15})\/(?:32|48|64|72|128|512)\.png$/i.exec(value);
  if(!match || match[0]!==value)return null;
  const codes=match[1].split("_").map(v=>Number.parseInt(v,16));
  if(codes.some(v=>v>0x10ffff || v<0x20 || (v>=0xd800&&v<=0xdfff)))return null;
  const emoji=String.fromCodePoint(...codes);
  // Only pictographic/keycap/flag sequences; never turn arbitrary URL text into content.
  if(!/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(emoji))return null;
  if(!/^[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0e\ufe0f\u20e3#*0-9\u{e0020}-\u{e007f}]+$/u.test(emoji))return null;
  return emoji;
}
export function normalizeEventCopy(value) {
  if(typeof value!=="string")return "";
  let text=value.replace(/\r\n?/g,"\n");
  // Exported e-mail copy sometimes contains explicit Markdown emoji image links and soft line breaks.
  const hadEmailEmoji=/\[[^\]\n]+\]\(https:\/\/fonts\.gstatic\.com\/s\/e\/notoemoji\//i.test(text);
  text=text.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,(whole,label,url)=>{
    const emoji=notoEmojiFromUrl(url);
    if(emoji)return emoji;
    if(!safeEventCopyUrl(url))return whole;
    return label===url ? url : label+" ("+url+")";
  });
  if(hadEmailEmoji)text=text.replace(/\\(?=\n|$)/g,"");
  return text;
}
// Linkification returns text tokens; React renders them as text, not HTML.
export function eventCopyTokens(value) {
  const source=String(value??"");
  const result=[];
  let cursor=0;
  for(const match of source.matchAll(/https?:\/\/[^\s<>"'，。；、！？）】]+/gi)){
    let url=match[0];
    // Keep surrounding prose punctuation outside the link, including unmatched close brackets.
    while(/[.,;!?]$/.test(url)||url.endsWith(")")&&(url.match(/\)/g)||[]).length>(url.match(/\(/g)||[]).length||url.endsWith("]")&&(url.match(/\]/g)||[]).length>(url.match(/\[/g)||[]).length)url=url.slice(0,-1);
    const href=safeEventCopyUrl(url);
    if(!href)continue;
    if(match.index>cursor)result.push({text:source.slice(cursor,match.index)});
    result.push({text:url,href});
    cursor=match.index+url.length;
  }
  if(cursor<source.length)result.push({text:source.slice(cursor)});
  return result;
}
// Called only in a browser paste event. A template has inert content; no nodes are
// appended to the live document. Read text/known emoji/links, discard active markup.
export function extractClipboardEventCopy(plain,html,doc) {
  const original=typeof plain==="string"?plain:"";
  if(!html||!doc||html.length>1000000)return {text:normalizeEventCopy(original),omittedImages:false};
  const template=doc.createElement("template");
  template.innerHTML=html;
  const blocked=new Set(["SCRIPT","STYLE","IFRAME","OBJECT","EMBED","SVG","MATH","TEMPLATE","NOSCRIPT","HEAD","LINK","META","VIDEO","AUDIO","CANVAS"]);
  const blocks=new Set(["P","DIV","SECTION","ARTICLE","HEADER","FOOTER","BLOCKQUOTE","PRE","H1","H2","H3","H4","H5","H6","UL","OL","TABLE","TR"]);
  let hasEmojiImage=false,extraLink=false,omittedImages=false;
  const walk=node=>{
    if(node.nodeType===3)return node.nodeValue??"";
    if(node.nodeType!==1&&node.nodeType!==11)return "";
    const tag=node.tagName;
    if(blocked.has(tag))return "";
    if(tag==="BR")return "\n";
    if(tag==="IMG"){
      const emoji=notoEmojiFromUrl(node.getAttribute("src"));
      if(emoji){hasEmojiImage=true;return emoji;}
      const alt=(node.getAttribute("alt")||"").trim();
      // Retain Unicode emoji alt text, not arbitrary remote assets or marketing tracking images.
      if(alt&&/^[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0e\ufe0f\u20e3#*0-9\u{e0020}-\u{e007f}]+$/u.test(alt)&&/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(alt)){hasEmojiImage=true;return alt;}
      omittedImages=true;return alt;
    }
    let content=Array.from(node.childNodes,walk).join("");
    if(tag==="A"){
      const raw=node.getAttribute("href")||"";
      if(notoEmojiFromUrl(raw))return content.trim()||notoEmojiFromUrl(raw);
      if(safeEventCopyUrl(raw)&&!content.includes(raw)){
        extraLink=true;
        content=content.trim()?content+" ("+raw+")":raw;
      }
    }
    if(tag==="LI")return "• "+content.trimEnd()+"\n";
    if(tag==="TD"||tag==="TH")return content+"\t";
    return blocks.has(tag)?content.replace(/\n+$/,"")+"\n":content;
  };
  const extracted=walk(template.content);
  // Prefer native plaintext unless HTML actually recovers an emoji or missing URL.
  // This keeps original paragraphs from email/WhatsApp whenever possible.
  const useExtracted=!original.trim()||hasEmojiImage||extraLink;
  return {text:normalizeEventCopy(useExtracted?extracted.replace(/\n$/,""):original),omittedImages};
}
