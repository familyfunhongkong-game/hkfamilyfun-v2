"use client";
import { useId, useRef } from "react";

const symbols = ["🎄","✨","🎉","🎤","🎵","🎨","🧩","🕒","📅","📍","🎟️","👨‍👩‍👧‍👦","⭐","💡","⚠️","✅","•","→"];

export default function EventCopyEditor({ label, value, onChange, disabled = false }: {label:string;value:string;onChange:(value:string)=>void;disabled?:boolean}) {
  const id=useId();
  const area=useRef<HTMLTextAreaElement>(null);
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
    <p id={id+"-hint"} className="mt-1 text-xs leading-5 text-slate-500">可直接貼上主辦方提供的文字、emoji、項目符號及段落。保留換行，不執行 HTML 或外部格式碼。可使用以下常用符號。</p>
    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="插入常用符號">
      {symbols.map(symbol=><button key={symbol} type="button" disabled={disabled} aria-label={"插入 "+symbol} onMouseDown={e=>e.preventDefault()} onClick={()=>insert(symbol)} className="grid h-10 min-w-10 place-items-center rounded-lg border border-slate-200 bg-white px-2 text-base hover:bg-purple-50 disabled:opacity-50">{symbol}</button>)}
    </div>
    <textarea id={id} ref={area} aria-describedby={id+"-hint"} disabled={disabled} value={value} onChange={e=>onChange(e.target.value)} className="mt-2 min-h-48 w-full resize-y rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm leading-7 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100" />
    <p className="mt-1 text-right text-xs tabular-nums text-slate-500">{Array.from(value).length} 字元</p>
  </div>;
}
