"use client";
import { Children, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function DiscoveryHeroCarousel({children,label,previous,next,slideLabel}:{children:ReactNode;label:string;previous:string;next:string;slideLabel:string}){
 const track=useRef<HTMLDivElement>(null);
 const [active,setActive]=useState(0);
 const count=Children.count(children);
 function select(index:number){
  const el=track.current;
  const slide=el?.children.item(index);
  if(!el||!slide)return;
  const left=el.scrollLeft+slide.getBoundingClientRect().left-el.getBoundingClientRect().left;
  el.scrollTo({left,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 }
 function onTrackKeyDown(event:KeyboardEvent<HTMLDivElement>){
  if(event.target!==event.currentTarget||event.altKey||event.ctrlKey||event.metaKey)return;
  const index=event.key==="ArrowRight"?Math.min(count-1,active+1):event.key==="ArrowLeft"?Math.max(0,active-1):event.key==="Home"?0:event.key==="End"?count-1:null;
  if(index===null||count<1)return;
  event.preventDefault();select(index);
 }
 function sync(){
  const el=track.current;if(!el)return;
  if(el.scrollLeft<=2){setActive(0);return;}
  if(el.scrollLeft+el.clientWidth>=el.scrollWidth-2){setActive(Math.max(0,count-1));return;}
  const left=el.getBoundingClientRect().left;
  let closest=0,distance=Infinity;
  Array.from(el.children).forEach((child,index)=>{const gap=Math.abs(child.getBoundingClientRect().left-left);if(gap<distance){distance=gap;closest=index;}});
  setActive(closest);
 }
 return <div className="relative min-w-0">
  <div ref={track} onScroll={sync} onKeyDown={onTrackKeyDown} data-hero-track tabIndex={0} role="region" aria-label={label} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{children}</div>
  {count>1&&<div className="mt-1 flex items-center justify-center gap-3">
   <button data-hero-prev type="button" disabled={active===0} onClick={()=>select(active-1)} aria-label={previous} className="grid size-11 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-violet-300 disabled:opacity-40"><ChevronLeft size={20}/></button>
   <div className="flex items-center gap-1">{Array.from({length:count},(_,i)=><button key={i} data-hero-dot={i} type="button" onClick={()=>select(i)} aria-label={slideLabel+" "+(i+1)} aria-current={active===i?"true":undefined} className="grid h-11 w-9 place-items-center"><span className={"h-2 rounded-full transition-all "+(active===i?"w-7 bg-violet-700":"w-2 bg-slate-300")}/></button>)}</div>
   <button data-hero-next type="button" disabled={active>=count-1} onClick={()=>select(active+1)} aria-label={next} className="grid size-11 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-violet-300 disabled:opacity-40"><ChevronRight size={20}/></button>
  </div>}
 </div>;
}
