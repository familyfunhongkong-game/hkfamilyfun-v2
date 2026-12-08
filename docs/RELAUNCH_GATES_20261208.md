# Relaunch verification — 8 December 2026

Production build `6a9b378` returned 35 unique public records across search pages, matching the health count. Two pairs of M+ repeat sessions count once per programme. The children's book fair is flagged as full for online redemption and is excluded from the conservative release count. The working baseline is 32 qualifying programme candidates and a shortfall of at least 68. This check did not reverify every currently visible programme's booking availability.

## Hidden publication candidates

The 12 records below were still held. Eleven reference external covers and need documented reuse rights or an approved original replacement. The carnival already has an original illustration and still needs organizer evidence and the prior cover approval.

| Activity | Publication evidence and outstanding correction |
| --- | --- |
| 綠在黃大仙「塑膠循環線」 | [Event listing](https://www.jetsotoday.com/wong-tai-sin-20261213/) gives 13 December, 10:00–16:00 and free walk-in. Confirm with the organizer. |
| 2026古蹟周遊樂暨巡迴展覽 | [Organizer schedule](https://www.heritage.gov.hk/tc/about-us/events-and-promotions/heritage-fiesta-2026-themepage/exhibition/index.html). Distinguish the October exhibition start from the November tour start. Display opening hours by venue. |
| 中環聖誕小鎮 | [HKTB detailed schedule](https://www.discoverhongkong.com/eng/events/hong-kong-winterfest/winter-wonderland-in-central.html). Display weekday, weekend and overnight festive hours. Free admission. |
| PMQ 繪本館「START FROM HERE」 | [PMQ](https://www.pmq.org.hk/event/pmq-picture-book-library-start-from-here/?lang=en). Wed–Sun 13:00–18:00. HK$20 day ticket or HK$80 pass. Main text gives March 2027 while the calendar widget specifies 10 March. Confirm before presenting 10 March as the definitive closing date. |
| M+ 神話與怪獸 | [M+](https://www.mplus.org.hk/tc/exhibitions/myths-and-monsters-the-art-of-fantasy-in-asia/). 17 October–4 April; check exhibit ticket and museum opening hours. |
| 香港國際七人欖球賽 2027 | [Venue](https://kaitaksportspark.com.hk/events-tickets/cathay-hsbc-hong-kong-sevens-2027). 9–11 April; distinguish on-sale three-day prices from single-day tickets opening 19 February. |
| M+ 林天苗與王功新：這裏和那裏 | [M+](https://www.mplus.org.hk/en/exhibitions/lin-tianmiao-wang-gongxin/). 4 December–9 May; check general admission and show location. |
| 太平山頂 3D光影匯演 | [HKTB](https://www.discoverhongkong.com/eng/events/event.id86782.hsbc-life-illuminations-at-the-peak.html). Confirm the full operating period and showtimes against the venue. |
| M+ 香港此地彼方2027 | [M+](https://www.mplus.org.hk/en/exhibitions/hong-kong-here-and-beyond-2027/). 13 March–8 August, Main Hall Gallery; confirm ticket information. |
| 九龍寨城光影之旅 | [Organizer](https://fpf.ccidahk.gov.hk/en/kwc/index.html). Through 23 May 2028. Free, with timed admission possible when busy. |
| M+ 陸揚：獨生獨死──摩耶場 | [M+](https://www.mplus.org.hk/tc/exhibitions/luyang-doku-maya-field/). Opens 27 February, free. Closing date is unannounced on the event page. |
| M+ 施雪蓮：離心機 | [M+](https://www.mplus.org.hk/en/exhibitions/sarah-sze-centrifuge/). Official opening is 5 February 2027; the retained record says 6 February. Closing date is unannounced on the event page. |

## Verification

- Production search pagination, eligible cover URLs, sitemap sample and 503 holds for merchant/account, merchant-join, community and login passed.
- Type-check, event approval, merchant preview, commerce copy, advertising-order, recurrence cancellation and non-mutating expiry-cron checks passed in the existing checkout.
- Staging anonymous catalogue read passed for a published fixture, including exclusions after archive, confirmation hold and explicit expiry. The end date remains inclusive in Hong Kong time. A revised date becomes readable in staging after the hold is cleared. All fixture edits rolled back.
- Dedicated whole-event cancellation and postponement still need product support and verification in Admin, detail/status messaging, search, calendar, map, sitemap, and booking CTA. The existing archive, hold and recurrence controls provide partial coverage.
- The standing private business browser workflow skipped manual dispatch because its job condition admitted only one historical pull request branch. The candidate changes allow manual dispatch on trusted main. A fresh run against dedicated staging is still required for end-to-end merchant/Admin auth, Storage, advertising, and mail. No publish or relaunch.
