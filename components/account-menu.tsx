"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function AccountMenu({ locale }: { locale: "en" | "zh-Hans" | "zh-Hant" }) {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
    });
    return () => subscription.unsubscribe();
  }, []);

  return (
    <details className="group relative" onClick={event => {
      if (event.target instanceof Element && event.target.closest("a")) event.currentTarget.open = false;
    }}>
      <summary data-testid="account-menu" data-signed-in={signedIn} className="flex min-h-10 cursor-pointer list-none items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-purple-300 hover:text-purple-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-700 [&::-webkit-details-marker]:hidden">
        {signedIn ? (locale === "en" ? "Account" : locale === "zh-Hans" ? "账户" : "帳戶") : locale === "en" ? "Sign in" : locale === "zh-Hans" ? "登录" : "登入"}
        <span aria-hidden="true" className="text-slate-400">⌄</span>
      </summary>
      <div className="absolute right-0 top-full z-[80] mt-2 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
        <Link href="/member/account" className="block rounded-xl px-3 py-3 text-sm font-semibold text-purple-800 hover:bg-purple-50">
          {signedIn
            ? (locale === "en" ? "Member account" : locale === "zh-Hans" ? "会员账户" : "會員帳戶")
            : (locale === "en" ? "Member sign in" : locale === "zh-Hans" ? "会员登录" : "會員登入")}
        </Link>
        <Link href="/merchant/account?mode=login" className="block rounded-xl px-3 py-3 text-sm font-semibold text-slate-800 hover:bg-purple-50 hover:text-purple-700">
          {locale === "en" ? "Merchant sign in" : locale === "zh-Hans" ? "商户登录" : "商戶登入"}
        </Link>
        <Link href="/merchant/account?mode=register" className="block rounded-xl px-3 py-3 text-sm font-semibold text-slate-800 hover:bg-purple-50 hover:text-purple-700">
          {locale === "en" ? "Free merchant registration" : locale === "zh-Hans" ? "商户免费登记" : "商戶免費登記"}
        </Link>
        <div className="my-1 border-t border-slate-100" />
        <Link href="/admin/login" className="block rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-purple-50 hover:text-purple-700">
          {locale === "en" ? "Admin sign in" : locale === "zh-Hans" ? "管理员登录" : "管理員登入"}
        </Link>
      </div>
    </details>
  );
}
