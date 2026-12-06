import type {Metadata} from "next";
import Link from "next/link";
import {getServerLocale} from "@/lib/i18n/server";
export const metadata:Metadata={title:"功能分階段開放 | Features coming soon",robots:{index:false,follow:false}};
export default async function ComingSoon(){
 const locale=await getServerLocale();
 const en=locale==="en",sc=locale==="zh-Hans";
 return <main className="mx-auto max-w-2xl px-5 py-16"><div className="rounded-3xl border bg-white p-8 shadow-sm"><p className="text-sm font-bold text-purple-700">HK Family Fun</p><h1 className="mt-3 text-3xl font-black">{en?"More features are coming":sc?"更多功能即将开放":"更多功能即將開放"}</h1><p className="mt-4 leading-7 text-slate-600">{en?"Event discovery is available now. Member accounts, merchant submissions and community features will open after verification.":sc?"现已开放活动查询。会员、商户投稿及社区功能将在验收后开放。":"現已開放活動查詢。會員、商戶投稿及社區功能將於驗收後開放。"}</p><Link href="/events" className="mt-6 inline-flex rounded-full bg-purple-700 px-5 py-3 font-bold text-white">{en?"Explore events":sc?"搜寻活动":"搜尋活動"}</Link><p className="mt-4 text-sm"><a className="underline" href="mailto:info@hkfamilyfun.com">info@hkfamilyfun.com</a></p></div></main>;
}
