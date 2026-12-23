"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function AccountMenu({ locale, memberOnly = false }: { locale: "en" | "zh-Hans" | "zh-Hant"; memberOnly?: boolean }) {
  const t = (tc: string, sc: string, en: string) => locale === "en" ? en : locale === "zh-Hans" ? sc : tc;
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
    });
    return () => subscription.unsubscribe();
  }, []);

  async function logout() {
    if (!supabase || busy) return;
    setBusy(true); setNotice("");
    try {
      const disconnected = await fetch("/api/google-calendar/disconnect", { method: "POST", signal: AbortSignal.timeout(5000) }).then(r => r.ok).catch(() => false);
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      setSignedIn(false);
      if (!disconnected) setNotice(t("已登出；未能確認 Google 日曆已斷開。","已退出；未能确认 Google 日历已断开。","Signed out; calendar disconnection could not be confirmed."));
    } catch { setNotice(t("未能登出，請再試。","未能退出，请重试。","Could not sign out. Try again.")); }
    finally { setBusy(false); }
  }
  return (
    <div className="relative flex shrink-0 items-center gap-1.5">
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
        {!memberOnly && <>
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
        </>}
      </div>
    </details>
    {signedIn && <button type="button" data-testid="header-logout" onClick={() => void logout()} disabled={busy} className="min-h-10 rounded-full border border-violet-200 bg-violet-50 px-2 text-xs font-bold text-violet-900 hover:bg-violet-100 disabled:opacity-50 sm:px-3">{busy ? "…" : t("登出","退出","Sign out")}</button>}
    {notice && <p role="status" className="absolute right-0 top-full z-[90] mt-2 w-56 rounded-xl border bg-white p-3 text-xs text-slate-800 shadow-lg">{notice}</p>}
    </div>
  );
}
