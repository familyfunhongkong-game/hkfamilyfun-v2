import type { ReactNode } from "react";

const tokenPattern = /(https?:\/\/[^\s<>"「」『』]+|[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,})/gi;
function linkedText(line: string): ReactNode[] {
  return line.split(tokenPattern).map((part,i)=>{
    if (!part) return null;
    const isWeb = /^https?:\/\//i.test(part);
    const isEmail = /^[\w.%+\-]+@[\w.\-]+\.[a-z]{2,}$/i.test(part);
    if(!isWeb&&!isEmail) return part;
    const clean = isWeb ? part.replace(/[。；，！？、：,.!?;:)）]+$/u,"") : part;
    const suffix = part.slice(clean.length);
    return <span key={i}><a href={isWeb?clean:"mailto:"+clean} target={isWeb?"_blank":undefined} rel={isWeb?"noopener noreferrer":undefined} className="font-semibold text-purple-700 underline decoration-purple-200 underline-offset-2 [overflow-wrap:anywhere]">{clean}</a>{suffix}</span>;
  });
}
export default function EventRichText({value}:{value:string}) {
  const lines=value.replace(/\r\n?/g,"\n").split("\n");
  return <div className="min-w-0 space-y-2 text-sm leading-7 text-slate-700 [overflow-wrap:anywhere]" data-event-rich-text>
    {lines.map((raw,i)=>{
      const line=raw.trim(); if(!line)return null;
      const bullet=/^[•·▪●・*\-]\s*/u.test(line);
      const header=!bullet&&line.length<=65&&(/^(?:[📅🗓️🎟️🎫📍🚢🚍⚠️✨⭐🎄🎵🎶💰🕒🔔🎤🎉🚇]|#{1,3}\s)/u.test(line)||/^(?:活動亮點|節目時間表|門票及收費|交通及免費接駁|注意事項|活動日期|報名方式|活動時間|活動地點|Programme|Schedule|Tickets|Transport|Important notes)(?:[:：].*)?$/i.test(line));
      const spaceBefore=i>0&&!lines[i-1].trim()?" pt-2":"";
      if(header)return <h3 key={i} className={"text-[15px] font-bold leading-6 text-slate-900"+spaceBefore}>{linkedText(line.replace(/^#{1,3}\s+/,""))}</h3>;
      if(bullet)return <div key={i} className="flex items-start gap-2 pl-1"><span aria-hidden="true" className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-purple-500"/><p className="min-w-0">{linkedText(line.replace(/^[•·▪●・*\-]\s*/u,""))}</p></div>;
      return <p key={i} className={"min-w-0 whitespace-pre-line"+spaceBefore}>{linkedText(line)}</p>;
    })}
  </div>;
}
