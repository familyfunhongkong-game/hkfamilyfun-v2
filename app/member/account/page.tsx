import type { Metadata } from "next";
import MemberAccountPanel from "@/components/member/member-account-panel";
export const metadata: Metadata = { title: "會員帳戶 | HK Family Fun", robots: { index: false, follow: false } };
export default function MemberAccountPage() { return <MemberAccountPanel />; }
