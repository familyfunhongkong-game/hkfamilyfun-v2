"use client";
import { useId, useRef, useState, type ClipboardEvent } from "react";
import { extractClipboardEventCopy } from "@/lib/events/event-copy.mjs";
import { EventCopy } from "@/components/events/EventCopy";

const symbols = ["🎄","✨","🎉","🎤","🎵","🎨","🧩","🕒","📅","📍","🎟️","👨‍👩‍👧‍👦","⭐","💡","⚠️","✅","•","→"];

export default function EventCopyEditor({ label, value, onChange, disabled = false }: {label:string;value:string;onChange:(value:string)=>void;disabled?:boolean}) {
  const id=useId();
  const area=useRef<HTMLTextAreaElement>(null);
  const [pasteMessage,setPasteMessage]=useState("");
  const [showPreview,setShowPreview]=useState(false);
  function paste(event:ClipboardEvent<HTMLTextAreaElement>) {
    if(disabled)return;
    const plain=event.clipboardData.getData("text/plain");
    const html=event.clipboardData.getData("text/html");
    if(!plain&&!html)return;
    event.preventDefault();
    const result=extractClipboardEventCopy(plain,html,event.currentTarget.ownerDocument);
    insert(result.text);
    setPasteMessage(result.omittedImages?"已貼上文字及 emoji；其他圖片請於圖片步驟另行上載。":"已貼上內容，保留段落、emoji 及網址。請檢查日期、票價及報名資料。");
  }
  function insert(symbol:string) {
    const node=area.current;
    if (!node || disabled) return;
    const start=node.selectionStart ?? value.length;
    const end=node.selectionEnd ?? start;
    onChange(value.slice(0,start)+symbol+value.slice(end));
    // Set selection after React has applied the controlled value.
    requestAnimationFrame(()=>{node.focus();node.setSelectionRange(start+symbol.length,start+symbol.length);});
  }
  return <div className="min-w-0 md:col-span-2" data-event-copy-editor>
    <label htmlFor={id} className="text-sm font-bold text-slate-700">{label}</label>
    <p id={id+"-hint"} className="mt-1 text-xs leading-5 text-slate-500">可一次貼上完整宣傳稿（Email、WhatsApp、新聞稿、中英雙語），不必逐段拆欄。保留 emoji、段落及網址；不執行外來 HTML。</p>
    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="插入常用符號">
      {symbols.map(symbol=><button key={symbol} type="button" disabled={disabled} aria-label={"插入 "+symbol} onMouseDown={e=>e.preventDefault()} onClick={()=>insert(symbol)} className="grid h-10 min-w-10 place-items-center rounded-lg border border-slate-200 bg-white px-2 text-base hover:bg-purple-50 disabled:opacity-50">{symbol}</button>)}
    </div>
    <textarea id={id} ref={area} aria-describedby={id+"-hint"} disabled={disabled} value={value} onPaste={paste} onChange={e=>{onChange(e.target.value);setPasteMessage("");}} className="mt-2 min-h-48 w-full resize-y rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm leading-7 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100" />
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs tabular-nums text-slate-500">{Array.from(value).length} 字元</p><button type="button" aria-expanded={showPreview} onClick={()=>setShowPreview(v=>!v)} className="min-h-10 rounded-lg bg-purple-50 px-3 text-sm font-bold text-purple-700">{showPreview?"收起內容預覽":"預覽貼上內容"}</button></div>
    {pasteMessage&&<p role="status" className="mt-1 text-xs leading-5 text-slate-600">{pasteMessage}</p>}
    {showPreview&&<div className="mt-3 min-w-0 rounded-xl border border-slate-200 bg-white p-4"><EventCopy text={value}/></div>}
  </div>;
}
