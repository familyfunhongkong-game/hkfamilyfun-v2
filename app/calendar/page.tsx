import Link from "next/link";
import { activityIdentity, groupActivities } from "@/lib/events/activity-identity";
import type { Event } from "@/lib/types";
import { getPublishedEvents } from "@/lib/supabase/events";
import { getServerLocale } from "@/lib/i18n/server";
import { getPublicMessages } from "@/lib/i18n/public-messages";
import { eventOccursOn, eventOccursInRange } from "@/lib/events/recurrence";
import PublicEventCard from "@/components/events/PublicEventCard";
import CalendarEventIcon from "@/components/events/CalendarEventIcon";
import { getHongKongPublicHoliday, getHongKongPublicHolidayName } from "@/lib/hk-public-holidays";

export const dynamic = "force-dynamic";

const MOBILE_DAY_ICON_LIMIT = 1;
const DESKTOP_DAY_ICON_LIMIT = 3;

function hkToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function monthKey(value?: string) {
  if (value && /^\d{4}-\d{2}$/.test(value)) return value;
  return hkToday().slice(0, 7);
}

function shiftMonth(key: string, delta: number) {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function eventTimeSortValue(time: string) {
  const match = String(time || "").match(/^(\d{1,2}):(\d{2})/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return Number(match[1]) * 60 + Number(match[2]);
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams?: Promise<{ month?: string }> | { month?: string };
}) {
  const locale = await getServerLocale();
  const p = getPublicMessages(locale);
  const events = await getPublishedEvents(locale);
  const resolvedSearchParams = await Promise.resolve(searchParams || {});
  const selectedMonth = monthKey(resolvedSearchParams.month);
  const [year, month] = selectedMonth.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const monthStart = `${selectedMonth}-01`;
  const monthEnd = `${selectedMonth}-${String(daysInMonth).padStart(2, "0")}`;
  const today = hkToday();
  const monthHolidays = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const date = `${selectedMonth}-${String(day).padStart(2, "0")}`;
    const holiday = getHongKongPublicHoliday(date);
    return holiday
      ? {
          date,
          day,
          holiday,
          name: getHongKongPublicHolidayName(holiday, locale),
        }
      : null;
  }).filter(Boolean) as Array<{
    date: string;
    day: number;
    holiday: NonNullable<ReturnType<typeof getHongKongPublicHoliday>>;
    name: string;
  }>;

  const monthEvents = events.filter(
    (event) =>
      /^\d{4}-\d{2}-\d{2}$/.test(event.date) &&
      eventOccursInRange(
        {
          startDate: event.date,
          endDate: event.endDate,
          recurrenceType: event.recurrenceType,
          recurrenceWeekdays: event.recurrenceWeekdays,
          recurrenceIncludeDates: event.recurrenceIncludeDates,
          recurrenceExcludeDates: event.recurrenceExcludeDates,
        },
        monthStart,
        monthEnd,
      ),
  );

  const identity = (e: Event) => activityIdentity(e.id, e.title, e.organizer, e.venue || e.address);
  const monthGroups = groupActivities(monthEvents, identity);
  const eventsByDay = new Map<number, typeof monthEvents>();
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${selectedMonth}-${String(day).padStart(2, "0")}`;
    eventsByDay.set(
      day,
      groupActivities(monthEvents
        .filter((event) =>
          eventOccursOn(
            {
              startDate: event.date,
              endDate: event.endDate,
              recurrenceType: event.recurrenceType,
              recurrenceWeekdays: event.recurrenceWeekdays,
              recurrenceIncludeDates: event.recurrenceIncludeDates,
              recurrenceExcludeDates: event.recurrenceExcludeDates,
            },
            date,
          ),
        )
        .sort((a, b) => {
          const timeDiff = eventTimeSortValue(a.time) - eventTimeSortValue(b.time);
          if (timeDiff !== 0) return timeDiff;
          return a.title.localeCompare(b.title, "zh-HK");
        }), identity).map(group => group[0]),
    );
  }

  return (
    <main className="min-h-screen bg-[var(--hkff-canvas)] text-[var(--hkff-ink)]">
      <section className="mx-auto w-full max-w-[var(--hkff-content-width)] min-w-0 px-4 py-5 sm:px-6 lg:px-8">
        <div className="min-w-0 rounded-[var(--hkff-card-radius)] border border-slate-200 bg-white p-2 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Link
              href={`/calendar?month=${shiftMonth(selectedMonth, -1)}`}
              className="min-h-11 min-w-11 shrink-0 rounded-full border border-slate-200 px-3 py-2 text-sm font-black hover:bg-slate-50"
              aria-label={p.previousMonth}
            >
              ‹
            </Link>

            <div className="text-center">
              <p className="text-sm font-black text-[var(--hkff-primary)]">{p.calendarTitle}</p>
              <h1 className="mt-1 text-2xl font-black">
                {locale === "en" ? `${new Intl.DateTimeFormat("en-HK", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1))}` : `${year}年${month}月`}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                {p.calendarPublishedOnly}
              </p>
            </div>

            <Link
              href={`/calendar?month=${shiftMonth(selectedMonth, 1)}`}
              className="min-h-11 min-w-11 shrink-0 rounded-full border border-slate-200 px-3 py-2 text-sm font-black hover:bg-slate-50"
              aria-label={p.nextMonth}
            >
              ›
            </Link>
          </div>

          <div className="mb-5 text-center">
            <Link
              href="/calendar"
              className="rounded-full bg-[var(--hkff-primary)] px-5 py-2 text-sm font-black text-white hover:bg-violet-800"
            >
              {p.currentMonth}
            </Link>
          </div>

          <div className="grid min-w-0 grid-cols-7 border-l border-t border-slate-100 text-center text-sm">
            {(locale === "en" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["日", "一", "二", "三", "四", "五", "六"]).map((day) => (
              <div
                key={day}
                className="border-b border-r border-slate-100 bg-slate-50 px-0.5 py-2 font-semibold sm:px-2 text-slate-500"
              >
                {day}
              </div>
            ))}

            {Array.from({ length: firstWeekday }).map((_, index) => (
              <div
                key={`blank-${index}`}
                className="min-h-[82px] border-b border-r border-slate-100 bg-slate-50/40"
              />
            ))}

            {Array.from({ length: daysInMonth }, (_, index) => index + 1).map(
              (day) => {
                const date = `${selectedMonth}-${String(day).padStart(2, "0")}`;
                const dayEvents = eventsByDay.get(day) || [];
                const isToday = date === today;
                const holiday = getHongKongPublicHoliday(date);
                const isSunday =
                  new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 0;
                const isRedDay = Boolean(holiday) || isSunday;
                const holidayName = holiday
                  ? getHongKongPublicHolidayName(holiday, locale)
                  : "";

                return (
                  <div
                    key={day}
                    className={[
                      "min-w-0 min-h-[74px] border-b border-r border-slate-100 p-1 text-left hover:bg-purple-50 sm:min-h-[108px] sm:p-2",
                      isToday
                        ? "bg-violet-50"
                        : isRedDay
                          ? "bg-rose-50/50"
                          : "bg-white",
                    ].join(" ")}
                  >
                    <Link
                      href={`/events?date=${date}`}
                      aria-label={`${date} — ${dayEvents.length} ${p.eventsUnit}`}
                      className={[
                        "inline-flex h-8 w-full max-w-8 items-center justify-center rounded-full text-sm font-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-600",
                        isToday
                          ? isRedDay
                            ? "bg-[var(--hkff-primary)] text-white ring-2 ring-rose-400"
                            : "bg-[var(--hkff-primary)] text-white"
                          : isRedDay
                            ? "text-rose-600"
                            : "text-slate-700",
                      ].join(" ")}
                    >
                      {day}
                    </Link>

                    {holiday ? (
                      <p className="mt-1 hidden line-clamp-2 text-[10px] font-black leading-4 text-rose-600 sm:block">
                        {holidayName}
                      </p>
                    ) : null}

                    {dayEvents.length ? (
                      <>
                        <div className="mt-1 flex flex-col items-start gap-0.5 sm:hidden">
                          {dayEvents.slice(0, MOBILE_DAY_ICON_LIMIT).map((event) => (
                            <CalendarEventIcon key={event.id} event={event} />
                          ))}
                          {dayEvents.length > MOBILE_DAY_ICON_LIMIT ? (
                            <Link
                              href={`/events?date=${date}`}
                              aria-label={`${date}: ${dayEvents.length - MOBILE_DAY_ICON_LIMIT} more events`}
                              className="text-[10px] font-black text-[var(--hkff-primary)] underline-offset-2 hover:underline"
                            >
                              +{dayEvents.length - MOBILE_DAY_ICON_LIMIT}
                            </Link>
                          ) : null}
                        </div>
                        <div className="mt-2 hidden sm:block">
                          <div className="flex flex-wrap items-center gap-1">
                            {dayEvents.slice(0, DESKTOP_DAY_ICON_LIMIT).map((event) => (
                              <CalendarEventIcon key={event.id} event={event} />
                            ))}
                            {dayEvents.length > DESKTOP_DAY_ICON_LIMIT ? (
                              <Link
                                href={`/events?date=${date}`}
                                aria-label={`${date}: ${dayEvents.length - DESKTOP_DAY_ICON_LIMIT} more events`}
                                className="text-[10px] font-black text-[var(--hkff-primary)] underline-offset-2 hover:underline"
                              >
                                +{dayEvents.length - DESKTOP_DAY_ICON_LIMIT}
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </>
                    ) : null}
                  </div>
                );
              },
            )}
          </div>

          {monthHolidays.length ? (
            <div className="mt-4 rounded-2xl border border-rose-100 bg-rose-50/60 p-4 sm:hidden">
              <p className="text-xs font-black text-rose-700">
                {locale === "en"
                  ? "Public holidays this month"
                  : locale === "zh-Hans"
                    ? "本月公众假期"
                    : "本月公眾假期"}
              </p>
              <div className="mt-2 space-y-1.5">
                {monthHolidays.map((item) => (
                  <Link
                    key={item.date}
                    href={`/events?date=${item.date}`}
                    className="flex items-start gap-2 rounded-xl bg-white/80 px-3 py-2 text-xs"
                  >
                    <span className="shrink-0 font-black text-rose-600">
                      {item.day}
                    </span>
                    <span className="font-bold text-slate-700">{item.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl bg-slate-50 px-4 py-3 text-xs font-bold text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-rose-600" />
              {locale === "en"
                ? "Red date = Hong Kong public holiday / Sunday"
                : locale === "zh-Hans"
                  ? "红色日期 = 香港公众假期／星期日"
                  : "紅色日期 = 香港公眾假期／星期日"}
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-purple-100 text-sm">🎨</span>
              {locale === "en"
                ? "Event thumbnails = published events (tap for details)"
                : locale === "zh-Hans"
                  ? "活动图示 = 已发布活动（点击查看详情）"
                  : "活動圖示 = 已發布活動（點擊查看詳情）"}
            </span>
          </div>
        </div>

        <section className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-black text-[var(--hkff-primary)]">
                {locale === "en"
                  ? new Intl.DateTimeFormat("en-HK", {
                      month: "long",
                      year: "numeric",
                    }).format(new Date(year, month - 1, 1))
                  : `${year}年${month}月`}
              </p>
              <h2 className="mt-1 text-2xl font-black">{p.publishedEvents}</h2>
            </div>
            <span className="rounded-full bg-slate-100 px-4 py-2 text-sm font-black text-slate-700">
              {monthGroups.length} {p.eventsUnit}
            </span>
          </div>

          {monthEvents.length ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {monthGroups.map((group) => (
                <div key={group[0].id}>
                <PublicEventCard
                  key={group[0].id}
                  event={group[0]}
                  locale={locale}
                  compact
                />
                {group.length > 1 && <details className="mt-1 rounded-xl border bg-white p-3 text-xs"><summary className="cursor-pointer font-bold">{locale === "en" ? "All sessions" : locale === "zh-Hans" ? "全部场次" : "全部場次"} ({group.length})</summary>{group.map(session => <Link key={session.id} href={`/events/${session.id}`} className="block py-2 text-violet-700">{session.date} · {session.time}</Link>)}</details>}
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="font-black text-slate-800">
                {p.noMonth}
              </p>
              <p className="mt-2 text-sm text-slate-500">
                {p.noMonthDesc}
              </p>
              <Link
                href="/events"
                className="mt-5 inline-flex rounded-full bg-[var(--hkff-primary)] px-5 py-3 text-sm font-black text-white"
              >
                {p.viewAll}
              </Link>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
