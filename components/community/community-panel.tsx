"use client";
import Link from "next/link";
import {useCallback,useEffect,useState,type FormEvent} from "react";
import type {User} from "@supabase/supabase-js";
import {supabase} from "@/lib/supabase/client";
import {publicSupabase} from "@/lib/supabase/public-client";
const districts=["中西區","灣仔","東區","南區","油尖旺","深水埗","九龍城","黃大仙","觀塘","葵青","荃灣","屯門","元朗","北區","大埔","沙田","西貢","離島"];
const categories=["親子工作坊","免費活動","藝術文化","戶外活動","STEM","SEN友善","其他"];
type Post={id:string;display_name:string;title:string;body:string;district:string;category:string;status:string;created_at:string;event_date:string|null;source_url:string|null};
type Reply={id:string;post_id:string;display_name:string;body:string};
const cols="id,display_name,title,body,district,category,status,created_at,event_date,source_url";
const field="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm";
const btn="rounded-xl bg-violet-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50";
const validUrl=(value:string)=>{try{return ["https:","http:"].includes(new URL(value).protocol);}catch{return false;}};
export default function CommunityPanel(){
 const [user,setUser]=useState<User|null>(null);
 const [posts,setPosts]=useState<Post[]>([]),[own,setOwn]=useState<Post[]>([]),[replies,setReplies]=useState<Reply[]>([]),[likes,setLikes]=useState<string[]>([]);
 const [name,setName]=useState(""),[title,setTitle]=useState(""),[body,setBody]=useState(""),[district,setDistrict]=useState(districts[0]),[category,setCategory]=useState(categories[0]),[source,setSource]=useState(""),[date,setDate]=useState("");
 const [replyBody,setReplyBody]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const load=useCallback(async(account:User|null)=>{
  const pub=publicSupabase;if(!pub){setError("未能連接交流區。");return;}
  const [p,r]=await Promise.all([pub.from("community_tips").select(cols).eq("status","approved").order("created_at",{ascending:false}).limit(50),pub.from("community_tip_replies").select("id,post_id,display_name,body").eq("status","approved").order("created_at").limit(300)]);
  if(p.error||r.error){setError("未能讀取已審批內容。");return;}setPosts((p.data||[]) as Post[]);setReplies((r.data||[]) as Reply[]);
  if(!account||!supabase){setOwn([]);setLikes([]);return;}
  const [mine,l]=await Promise.all([supabase.from("community_tips").select(cols).eq("author_id",account.id).order("created_at",{ascending:false}).limit(50),supabase.from("community_tip_likes").select("post_id").eq("user_id",account.id)]);
  if(mine.error||l.error){setError("未能讀取會員投稿或收藏。");return;}setOwn((mine.data||[]) as Post[]);setLikes((l.data||[]).map(x=>x.post_id));
 },[]);
 useEffect(()=>{const c=supabase;if(!c){void load(null);return;}
  let active=true;void c.auth.getUser().then(({data})=>{if(active)setUser(data.user);});
  const {data:{subscription}}=c.auth.onAuthStateChange((_event,session)=>{if(active)setUser(session?.user||null);});
  return()=>{active=false;subscription.unsubscribe();};
 },[load]);
 useEffect(()=>{void load(user);},[user,load]);
 async function submit(e:FormEvent){e.preventDefault();if(!user||!supabase||busy)return;
  setBusy(true);setError("");setNotice("");
  try{if(!name.trim()||!title.trim()||!body.trim()||(source.trim()&&!validUrl(source.trim())))throw Error("請核對稱呼、標題、內容及網址。");
   const r=await supabase.from("community_tips").insert({author_id:user.id,display_name:name.trim(),title:title.trim(),body:body.trim(),district,category,event_date:date||null,source_url:source.trim()||null,status:"pending"}).select("id").single();
   if(r.error)throw r.error;
   setTitle("");setBody("");setDate("");setSource("");setNotice("已提交，待管理員審批。");await load(user);
  }catch{setError("投稿未能完成，請核對資料後重試。");}finally{setBusy(false);}
 }
 async function like(id:string){if(!user||!supabase||busy)return;setBusy(true);setError("");try{
  const removing=likes.includes(id);const r=removing?await supabase.from("community_tip_likes").delete().eq("post_id",id).eq("user_id",user.id):await supabase.from("community_tip_likes").insert({post_id:id,user_id:user.id});
  if(r.error)throw r.error;setLikes(previous=>removing?previous.filter(x=>x!==id):[...new Set([...previous,id])]);
 }catch{setError("未能更新喜歡狀態。");}finally{setBusy(false);}}
 async function reply(id:string){if(!user||!supabase||busy||!replyBody[id]?.trim())return;setBusy(true);setError("");try{
  const displayName=name.trim()||"HK Family Fun 會員";
  const r=await supabase.from("community_tip_replies").insert({post_id:id,author_id:user.id,display_name:displayName,body:replyBody[id].trim(),status:"pending"});if(r.error)throw r.error;
  setReplyBody(old=>({...old,[id]:""}));setNotice("回覆已提交，待審批。");
 }catch{setError("未能提交回覆。");}finally{setBusy(false);}}
 return <main className="min-h-screen bg-slate-50 px-4 py-8"><div className="mx-auto max-w-5xl space-y-6">
 <section className="rounded-3xl bg-violet-950 p-6 text-white"><Link href="/events" className="text-sm font-bold">← 搜尋活動</Link><h1 className="mt-4 text-3xl font-black">家長交流</h1><p className="mt-2 text-sm text-white/80">分享親子活動與心得。投稿及回覆經人工審批後才會公開；請勿公開兒童個人資料、聯絡資料或未獲授權的相片。</p></section>
 {notice&&<p role="status" className="rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}{error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-800">{error}</p>}
 {!user?<Link href="/member/account" className="inline-flex rounded-xl bg-violet-700 px-4 py-3 text-sm font-bold text-white">會員登入後投稿、回覆或讚好</Link>:<section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">分享親子好去處</h2><form data-testid="community-submit" onSubmit={submit} className="mt-4 grid gap-3">
 <label>公開稱呼<input data-testid="community-name" className={field} required maxLength={50} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label>標題<input data-testid="community-title" className={field} required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <label>內容<textarea data-testid="community-body" className={field+" min-h-28"} required maxLength={3000} value={body} onChange={e=>setBody(e.target.value)}/></label>
 <div className="grid gap-3 sm:grid-cols-2"><label>地區<select className={field} value={district} onChange={e=>setDistrict(e.target.value)}>{districts.map(d=><option key={d}>{d}</option>)}</select></label><label>類別<select className={field} value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>活動日期（選填）<input className={field} type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>官方來源（選填）<input className={field} type="url" maxLength={500} value={source} onChange={e=>setSource(e.target.value)}/></label></div>
 <label className="flex gap-2 text-sm"><input type="checkbox" required/>我確認內容不含私人資料，並同意人工審批。</label><button className={btn} disabled={busy} type="submit">提交審批</button></form>
 <h3 className="mt-5 font-bold">我的投稿狀態</h3><div data-testid="community-own" className="mt-2 space-y-1">{own.map(x=><p key={x.id} className="text-sm"><strong>{x.title}</strong> · {x.status==="approved"?"已批准":x.status==="rejected"?"未獲批准":"待審批"}</p>)}</div></section>}
 <section className="space-y-4"><h2 className="text-xl font-bold">已審批分享</h2>{posts.length===0&&<p className="rounded-xl border bg-white p-5 text-slate-600">暫時未有公開分享。</p>}
 {posts.map(post=><article data-community-post={post.id} key={post.id} className="min-w-0 space-y-3 rounded-2xl border bg-white p-5"><p className="text-xs font-bold text-violet-700">{post.category} · {post.district} · {post.display_name}</p><h3 className="break-words text-lg font-bold">{post.title}</h3><p className="whitespace-pre-wrap break-words text-sm leading-6">{post.body}</p>{post.event_date&&<p className="text-sm">活動日期：{post.event_date}</p>}{post.source_url&&validUrl(post.source_url)&&<a href={post.source_url} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-sm font-bold text-violet-700">活動來源</a>}
 {user&&<button className="rounded-full border px-3 py-2 text-sm" disabled={busy} aria-pressed={likes.includes(post.id)} onClick={()=>void like(post.id)}>{likes.includes(post.id)?"已讚好":"讚好"}</button>}
 <div className="space-y-2 border-t pt-3">{replies.filter(r=>r.post_id===post.id).map(r=><p key={r.id} className="break-words text-sm"><strong>{r.display_name}：</strong>{r.body}</p>)}</div>{user&&<div className="flex flex-col gap-2 sm:flex-row"><input aria-label="回覆內容" className={field} maxLength={1000} value={replyBody[post.id]||""} onChange={e=>setReplyBody(old=>({...old,[post.id]:e.target.value}))}/><button className={btn+" shrink-0"} disabled={busy||!replyBody[post.id]?.trim()} onClick={()=>void reply(post.id)}>提交回覆</button></div>}</article>)}</section>
 </div></main>;
}
