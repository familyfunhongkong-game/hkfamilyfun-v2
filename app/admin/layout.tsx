"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

type AccessState =
  | "checking"
  | "signed_out"
  | "forbidden"
  | "allowed"
  | "error";

export default function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isPublicAdminAuthRoute =
    pathname === "/admin/login" || pathname === "/admin/forgot-password";

  const [accessState, setAccessState] =
    useState<AccessState>("checking");
  const [currentEmail, setCurrentEmail] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  async function signOutAdmin() {
    if (!supabase || signingOut) return;
    setSigningOut(true);
    try {
      const locked = await fetch("/api/admin/session", { method: "DELETE", cache: "no-store" });
      if (!locked.ok) throw new Error("Unable to clear server-side Admin access");
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      setCurrentEmail("");
      setAccessState("signed_out");
      window.location.replace("/admin/login");
    } catch (error) {
      console.error("Admin sign-out failed", error);
      setAccessState("error");
    } finally {
      setSigningOut(false);
    }
  }

  useEffect(() => {
    if (isPublicAdminAuthRoute) {
      setAccessState("signed_out");
      return;
    }

    const client = supabase;
    let ignore = false;

    async function verifyAdmin() {
      if (!client) {
        if (!ignore) setAccessState("error");
        return;
      }

      const {
        data: { user },
        error: userError,
      } = await client.auth.getUser();

      if (ignore) return;

      if (userError || !user) {
        setCurrentEmail("");
        setAccessState("signed_out");
        return;
      }

      setCurrentEmail(
        String(user.email || "")
          .trim()
          .toLowerCase(),
      );

      const { data: isAdmin, error: adminError } =
        await client.rpc("is_platform_admin");

      if (ignore) return;

      if (adminError) {
        console.error("Admin permission check failed:", adminError);
        setAccessState("error");
        return;
      }

      if (isAdmin !== true) {
        setAccessState("forbidden");
        return;
      }
      // Keep the short-lived, HttpOnly server page gate synchronized
      // with Supabase token refresh without putting tokens in page URLs.
      const { data: sessionData } = await client.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        setAccessState("signed_out");
        return;
      }
      try {
        const response = await fetch("/api/admin/session", {
          method: "POST", headers: { Authorization: "Bearer " + accessToken }, cache: "no-store",
        });
        if (!ignore) setAccessState(response.ok ? "allowed" : "error");
      } catch { if (!ignore) setAccessState("error"); }
    }

    void verifyAdmin();

    if (!client) {
      return () => {
        ignore = true;
      };
    }

    const { data } = client.auth.onAuthStateChange(() => {
      window.setTimeout(() => { if (!ignore) void verifyAdmin(); }, 0);
    });

    return () => {
      ignore = true;
      data.subscription.unsubscribe();
    };
  }, [isPublicAdminAuthRoute]);

  if (isPublicAdminAuthRoute) return <>{children}</>;

  if (accessState === "allowed") {
    return <>
      <div className="border-b border-purple-200 bg-purple-50 px-4 py-2 text-sm text-purple-950">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3">
          <span className="font-semibold">已驗證管理員身份：{currentEmail || "已登入"}</span>
          <button type="button" onClick={() => void signOutAdmin()} disabled={signingOut}
            className="rounded-lg border border-purple-300 bg-white px-4 py-2 font-bold text-purple-800 hover:bg-purple-100 disabled:opacity-50">
            {signingOut ? "正在登出…" : "登出／鎖定後台"}
          </button>
        </div>
      </div>
      {children}
    </>;
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        {accessState === "checking" ? (
          <>
            <p className="text-sm font-black text-purple-700">
              HK Family Fun Admin
            </p>
            <h1 className="mt-3 text-3xl font-black text-slate-950">
              正在驗證管理員權限
            </h1>
            <p className="mt-3 text-sm text-slate-600">
              系統正在以資料庫權限規則確認登入狀態。
            </p>
          </>
        ) : null}

        {accessState === "signed_out" ? (
          <>
            <p className="text-sm font-black text-amber-700">
              需要登入
            </p>
            <h1 className="mt-3 text-3xl font-black text-slate-950">
              Admin 頁面已受保護
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              請先使用已授權管理員帳戶登入。
            </p>
            <div className="mt-6 flex gap-3">
              <Link
                href="/admin/login"
                className="rounded-2xl bg-purple-700 px-5 py-3 text-sm font-black text-white"
              >
                Admin 登入
              </Link>
              <Link
                href="/events"
                className="rounded-2xl border border-slate-300 px-5 py-3 text-sm font-black text-slate-700"
              >
                返回活動頁
              </Link>
            </div>
          </>
        ) : null}

        {accessState === "forbidden" ? (
          <>
            <p className="text-sm font-black text-rose-700">
              沒有管理員權限
            </p>
            <h1 className="mt-3 text-3xl font-black text-slate-950">
              此帳戶不能進入 Admin
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              目前登入帳戶：{currentEmail || "未知"}
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Admin 權限由 Supabase platform-admin 規則控制。
            </p>
          </>
        ) : null}

        {accessState === "error" ? (
          <>
            <p className="text-sm font-black text-rose-700">
              系統連線錯誤
            </p>
            <h1 className="mt-3 text-3xl font-black text-slate-950">
              暫時無法驗證 Admin 權限
            </h1>
            <p className="mt-3 text-sm text-slate-600">
              請重新登入後再試。
            </p>
          </>
        ) : null}
      </div>
    </main>
  );
}
