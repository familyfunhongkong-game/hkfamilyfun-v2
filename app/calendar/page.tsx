import Link from "next/link";
import { ChevronLeft, ChevronRight, CalendarDays, Search, SlidersHorizontal } from "lucide-react";
import { calendarFilters, calendarHref, matchesCalendarFilters, monthKey, selectedDay, shiftMonth, type CalendarQuery } from "@/lib/events/calendar-discovery";
import { groupProgrammeCards } from "@/lib/events/programme-groups";
import { HomeCard } from "@/components/home/DiscoveryHome";
import { getPublishedEvents } from "@/lib/supabase/events";
import { uiText } from "@/lib/i18n/config";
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

function eventTimeSortValue(time: string) {
  const match = String(time || "").match(/^(\d{1,2}):(\d{2})/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return Number(match[1]) * 60 + Number(match[2]);
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams?: Promise<CalendarQuery> | CalendarQuery;
}) {
  const locale = await getServerLocale();
  const p = getPublicMessages(locale);
  const moreEventsLabel = (date: string, count: number) => uiText(
    locale,
    `${date}：另有 ${count} 個活動`,
    `${date}：另有 ${count} 个活动`,
    `${date}: ${count} more ${count === 1 ? "event" : "events"}`,
  );
  const events = await getPublishedEvents(locale);
  const resolvedSearchParams = await Promise.resolve(searchParams || {});
  const today = hkToday();
  const selectedMonth = monthKey(resolvedSearchParams.month,today);
  const dayFilter=selectedDay(resolvedSearchParams.day,selectedMonth);
  const districts=[...new Set(events.map(e=>e.district).filter(Boolean))].sort((a,b)=>a.localeCompare(b,locale));
  const categories=[...new Set(events.map(e=>e.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,locale));
  const filters=calendarFilters(resolvedSearchParams,districts,categories);
  const activeCount=[filters.q,filters.district,filters.category,filters.price,filters.sen,filters.indoor].filter(Boolean).length;
  const tr=(tc:string,sc:string,en:string)=>uiText(locale,tc,sc,en);
  const cleanFilters={q:"",district:"",category:"",price:"",sen:false,indoor:false};
  const monthHref=(m:string)=>calendarHref(m,filters);
  const dayHref=(d:string)=>calendarHref(selectedMonth,filters,d,true);
  const controlClass="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600";
  const [year, month] = selectedMonth.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const monthStart = `${selectedMonth}-01`;
  const monthEnd = `${selectedMonth}-${String(daysInMonth).padStart(2, "0")}`;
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
      matchesCalendarFilters(event,filters) && /^\d{4}-\d{2}-\d{2}$/.test(event.date) &&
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

  const eventsByDay = new Map<number, typeof monthEvents>();
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${selectedMonth}-${String(day).padStart(2, "0")}`;
    eventsByDay.set(
      day,
      monthEvents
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
        }),
    );
  }

  const visibleRows=dayFilter?(eventsByDay.get(Number(dayFilter.slice(-2)))??[]):monthEvents;
  // Monthly discovery groups verified programmes; daily schedules retain exact venue rows.
  const cards=dayFilter?visibleRows.map(event=>({event,sessions:[event]})):groupProgrammeCards(visibleRows,visibleRows,e=>e.programmeKey);
  return (
    <main data-calendar-page data-calendar-month={selectedMonth} data-calendar-day={dayFilter} className="min-h-screen bg-[var(--hkff-canvas)] text-[var(--hkff-ink)]">
      <section className="mx-auto w-full max-w-[var(--hkff-content-width)] min-w-0 px-4 py-5 sm:px-6 lg:px-8">
        <div className="min-w-0 rounded-[var(--hkff-card-radius)] border border-slate-200 bg-white p-2 sm:p-6">
          <div data-calendar-toolbar className="mb-5 min-w-0 space-y-3 rounded-2xl bg-slate-50 p-3 sm:p-4">
            <div className="text-center">
              <p className="text-sm font-bold text-[var(--hkff-primary)]">{p.calendarTitle}</p>
              <h1 data-calendar-heading className="mt-1 text-2xl font-black">{locale==="en"?new Intl.DateTimeFormat("en-HK",{month:"long",year:"numeric"}).format(new Date(year,month-1,1)):`${year}年${month}月`}</h1>
              <p className="mt-1 text-xs text-slate-500">{p.calendarPublishedOnly}</p>
            </div>
            <nav aria-label={tr("月份切換","月份切换","Month navigation")} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Link data-calendar-prev href={monthHref(shiftMonth(selectedMonth,-1))} aria-label={p.previousMonth} className="flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xl border border-violet-200 bg-white px-2 text-sm font-bold text-violet-800 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600"><ChevronLeft size={18} aria-hidden="true"/>{tr("上個月","上个月","Previous month")}</Link>
              <Link data-calendar-next href={monthHref(shiftMonth(selectedMonth,1))} aria-label={p.nextMonth} className="flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xl border border-violet-200 bg-white px-2 text-sm font-bold text-violet-800 hover:bg-violet-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600 sm:order-3">{tr("下個月","下个月","Next month")}<ChevronRight size={18} aria-hidden="true"/></Link>
              <Link data-calendar-current href={monthHref(today.slice(0,7))} className="col-span-2 flex min-h-11 items-center justify-center rounded-xl bg-[var(--hkff-primary)] px-3 text-sm font-bold text-white hover:bg-violet-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600 sm:col-span-1 sm:order-2">{p.currentMonth}</Link>
            </nav>
            <form action="/calendar" method="get" className="flex flex-wrap items-end gap-2">
              {Object.entries(filters).map(([key,value])=>value&&<input key={key} type="hidden" name={key} value={String(value)}/>)}
              <label className="min-w-0 flex-1 text-xs font-semibold text-slate-700">{tr("跳至指定月份","跳至指定月份","Jump to month")}<input data-calendar-month-input type="month" name="month" min="1900-01" max="2100-12" defaultValue={selectedMonth} required className={controlClass}/></label>
              <button type="submit" data-calendar-jump className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-violet-200 bg-white px-3 text-sm font-bold text-violet-800"><CalendarDays size={17} aria-hidden="true"/>{tr("前往","前往","Go")}</button>
            </form>
          </div>
          <form data-calendar-filters action="/calendar" method="get" className="mb-4 min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
            <input type="hidden" name="month" value={selectedMonth}/>
            {dayFilter&&<input type="hidden" name="day" value={dayFilter}/>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold"><SlidersHorizontal size={18} aria-hidden="true"/>{tr("篩選活動","筛选活动","Filter events")}{activeCount>0&&<span className="text-xs text-violet-700">({activeCount})</span>}</h2>
              <Link data-calendar-reset href={calendarHref(selectedMonth,cleanFilters,dayFilter)} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-violet-800 underline">{tr("清除篩選","清除筛选","Clear filters")}</Link>
            </div>
            <label className="block text-xs font-semibold text-slate-700">{tr("搜尋活動","搜索活动","Search events")}<span className="relative mt-1 block"><Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-slate-400" aria-hidden="true"/><input name="q" type="search" defaultValue={filters.q} maxLength={120} placeholder={tr("活動、場地、興趣","活动、场地、兴趣","Event, place or interest")} className={controlClass+" pl-9"}/></span></label>
            <div className="grid min-w-0 grid-cols-1 gap-2 min-[360px]:grid-cols-2 lg:grid-cols-3">
              <label className="min-w-0 text-xs font-semibold text-slate-700">{tr("地區","地区","District")}<select name="district" defaultValue={filters.district} className={controlClass}><option value="">{tr("所有地區","所有地区","All districts")}</option>{districts.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
              <label className="min-w-0 text-xs font-semibold text-slate-700">{tr("活動類型","活动类型","Category")}<select name="category" defaultValue={filters.category} className={controlClass}><option value="">{tr("所有類型","所有类型","All categories")}</option>{categories.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
              <label className="min-w-0 text-xs font-semibold text-slate-700">{tr("收費","收费","Price")}<select name="price" defaultValue={filters.price} className={controlClass}><option value="">{tr("所有收費","所有收费","Any price")}</option><option value="free">{tr("免費","免费","Free")}</option><option value="paid">{tr("收費","收费","Paid")}</option><option value="mixed">{tr("混合／條件收費","混合／条件收费","Mixed / conditional")}</option></select></label>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium"><input name="sen" type="checkbox" value="true" defaultChecked={filters.sen} className="h-4 w-4 accent-violet-700"/>SEN {tr("友善","友善","friendly")}</label>
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium"><input name="indoor" type="checkbox" value="true" defaultChecked={filters.indoor} className="h-4 w-4 accent-violet-700"/>{tr("室內活動","室内活动","Indoor")}</label>
            </div>
            <button data-calendar-apply type="submit" className="flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--hkff-primary)] px-4 text-sm font-bold text-white hover:bg-violet-800">{tr("套用活動篩選","应用活动筛选","Apply filters")}</button>
          </form>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="font-medium text-slate-600">{tr("點選日期查看當日活動","点击日期查看当天活动","Select a date to see its events")}</p>
            {dayFilter&&<Link data-calendar-all-days href={monthHref(selectedMonth)} className="inline-flex min-h-11 items-center font-bold text-violet-800 underline">{tr("查看全月","查看全月","Whole month")}</Link>}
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
                const isSelected = date === dayFilter;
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
                      isSelected
                        ? "bg-violet-100 ring-1 ring-inset ring-violet-400"
                        : isToday
                        ? "bg-violet-50"
                        : isRedDay
                          ? "bg-rose-50/50"
                          : "bg-white",
                    ].join(" ")}
                  >
                    <Link
                      href={dayHref(date)}
                      data-calendar-date={date}
                      aria-current={isSelected?"date":undefined}
                      aria-label={`${date} — ${dayEvents.length} ${p.eventsUnit}`}
                      className={[
                        "inline-flex h-8 w-full max-w-8 items-center justify-center rounded-full text-sm font-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-600",
                        isSelected || isToday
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
                              href={dayHref(date)}
                              aria-label={moreEventsLabel(date, dayEvents.length - MOBILE_DAY_ICON_LIMIT)}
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
                                href={dayHref(date)}
                                aria-label={moreEventsLabel(date, dayEvents.length - DESKTOP_DAY_ICON_LIMIT)}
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
                    href={dayHref(item.date)}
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

        <section id="calendar-results" data-calendar-results className="mt-8 scroll-mt-24 sm:scroll-mt-32">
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
              <h2 className="mt-1 text-2xl font-black">{dayFilter?`${dayFilter} · ${tr("當日活動","当天活动","Events on this date")}`:p.publishedEvents}</h2>
            </div>
            <span className="rounded-full bg-slate-100 px-4 py-2 text-sm font-black text-slate-700">
              <span data-calendar-result-count={cards.length}>{cards.length} {dayFilter?tr("場地／場次","场地／场次","venue / session entries"):p.eventsUnit}</span>
            </span>
          </div>

          {cards.length ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {cards.map(({event,sessions}) => (
                sessions.length>1?<HomeCard key={event.id} event={{...event,programmeDistricts:[...new Set(sessions.map(s=>s.district))],programmeSessionCount:sessions.length}} locale={locale}/>:<PublicEventCard
                  key={event.id}
                  event={event}
                  locale={locale}
                  compact
                />
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="font-black text-slate-800">
                {activeCount||dayFilter?tr("沒有符合條件的活動","没有符合条件的活动","No matching events"):p.noMonth}
              </p>
              <p className="mt-2 text-sm text-slate-500">
                {activeCount||dayFilter?tr("試試清除篩選或選擇其他日期。","试试清除筛选或选择其他日期。","Try clearing filters or selecting another date."):p.noMonthDesc}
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
