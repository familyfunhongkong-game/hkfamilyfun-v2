"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Clock3, Search, MapPin, CalendarDays } from "lucide-react";
const icons={"/":House,"/today":Clock3,"/events":Search,"/events/map":MapPin,"/calendar":CalendarDays};

type Item = {
  href: string;
  label: string;
  icon: string;
};

export default function MobileBottomNav({
  items,
  ariaLabel,
}: {
  items: Item[];
  ariaLabel: string;
}) {
  const pathname = usePathname();
  // Event detail has its own fixed action bar. Never stack two competing bottom bars.
  if (/^\/events\/[0-9a-f-]{36}\/?$/i.test(pathname)) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200/80 bg-white/95 shadow-[0_-10px_35px_rgba(15,23,42,0.08)] backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-1">
        {items.map((item) => {
          const active = item.href === "/" ? pathname === "/" : item.href === "/events" ? (pathname === "/events" || (pathname.startsWith("/events/") && !pathname.startsWith("/events/map"))) : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon=icons[item.href as keyof typeof icons];

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={[
                "relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-[11px] font-semibold transition",
                active
                  ? "text-purple-700"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
              ].join(" ")}
            >
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-1 w-7 rounded-full bg-purple-600"
                />
              ) : null}
              <span aria-hidden="true">{Icon?<Icon size={22} strokeWidth={active?2.4:1.8}/>:item.icon}</span>
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
