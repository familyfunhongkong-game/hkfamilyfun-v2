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

## Catalogue checkpoint — 9 December 2026 HKT

- Production published: 112. Privileged public views: 100. Anonymous view and canonical API: 35 unique records, matching the health response at build `6a9b378`. Two pairs of M+ repeat sessions reduce this to 33 distinct programmes before other exclusions. At least 67 additional distinct programmes must be verified and publicly visible to reach 100. Fully qualified total is still unconfirmed.
- Production held records: 12. Two were updated in place, with the public hold preserved. Central Christmas Town (`540b9ed3-427a-42e7-8153-5e44cd63f7f7`) now includes the Hong Kong Tourism Board's event-specific URL, verified location and opening hours, including overnight closures, in all three languages. Sarah Sze: Centrifuge (`496d5b9a-dbc1-4c5a-8477-69eb8b44f94d`) now includes Simplified Chinese and English details. The official opening on 5 February was already stored. The organizer has not posted an end date. Both sources were checked on 9 December HKT.
- All 35 catalogue cover URLs returned HTTP 200 with image content. All 35 event URLs returned HTTP 200; the initial detail HTML renders a loading state and does not establish browser success. The homepage and the Arts Corner detail rendered in desktop Chrome with the AI disclosure and official link. Thirty-three API records had non-empty titles and descriptions in all three languages. M+ Design Ah! and Amazing Toy Show were missing at least one required translation.
- The Central Christmas Town asset in this branch is an original AI-generated illustration. Its route is registered, and the visible disclosure is localized. The asset is pending Preview runtime verification, database attachment and review of the exact event revision.
- Vercel reported the prior candidate `31169a9` READY; GitHub reported successful CI and Quality Gate. This was distinct from the canonical site. No canonical deployment promotion was performed.

## Catalogue audit regression checkpoint — 9 December 2026

Commit `cd8d9ef7607c249a0cd54b7b9939fdb1a3ee989c` excludes expired single-day records and estimates distinct programmes by normalized title and organizer rather than venue. GitHub confirmed Quality Gate #1220 (48365039074), CI #1228 (48365038919), and Private staging role E2E #56 (48365039060) completed successfully on that exact SHA. These workflow conclusions do not establish live catalogue audit execution or full route/browser coverage. No new event or image publication is evidenced by this checkpoint. Canonical maintenance and founder release approval remain required. Existing space tracker write access was not available; reconcile this repository checkpoint there when available.

## 9 December 2026 — GitHub connector recovery and catalogue auditor security

- GitHub `get_repo` returned `admin=true`, `push=true` for `familyfunhongkong-game/hkfamilyfun-v2` using its HK Family Fun connection. `package.json` read succeeded; blob `fee32e882f4a2b3ca32494b1c04cdd7cf8076b7e`.
- Existing draft PR #212 had head `5b88a8735bfe7f6b6d1cbc5169d4d4cab8a56512` at inspection; no merge.
- Actual code change in `scripts/audit-live-catalogue.mjs`: prohibit cross-origin fetch destinations, preventing event cover URLs from directing catalogue auditor to arbitrary external destinations. Commit `b7833d4123ff3a9c1144be265b70b4df99db9aa8`; confirmed readback blob `5ea4d6e75892c500d09ea29977807e47762c021f` contains guard.
- `fetch_commit_workflow_runs` for exact new SHA returned `[]` at initial check (no verified CI conclusion yet). Live catalogue audit, event publication, image upload and rendered browser QA remain open. This guard intentionally makes external-host images fail audit; content/image migration or a safe explicit allowlist is needed if externally hosted covers must remain.
- Canonical Production not modified; founder final release approval still required. Status: NO-GO.


## Audit request isolation checkpoint — 2026-12-09

- Code commit `9c917f32cdd31790d6e04f38a1965bd5b4f2c567`: async request rejection isolation, HTTPS and credential checks, redirect rejection.
- Production read-only SQL: 112 published rows; 101 relative covers, 11 external covers (M+ 5, Discover Hong Kong 3, PMQ 1, FPF 1, Heritage 1). External covers remain blocked by the auditor pending rights and approved asset handling. Relative paths are not proof of valid images.
- Regression tests, CI, live audit and browser verification remain pending. No production writes or promotion. NO-GO.


### Workflow verification for 9c917f3
- CI #1232 (48424269466): success.
- Private staging role E2E #60 (48424269404): success.
- Quality Gate #1224 (48424269546): cancelled; not a pass.
- Dedicated audit regression tests and live catalogue verification remain outstanding. No production promotion. NO-GO.


## V8 — image reconciliation and SEO checkpoint
- Verified prior code `c03092f1a68a9b1517183f5f40fa5dd86f262b95`: Quality Gate #1230 (48426117334), CI #1238 (48426116576), private staging E2E #66 (48426124783), all success. Vercel private preview dpl_6Fo3bohTR4NLPnNuKKLLMbqUUq5G READY at that SHA.
- Staging SQL readback confirms Central Christmas Town (540b9ed3-427a-42e7-8153-5e44cd63f7f7) and Silk Roads (5cae3af8-bb58-4106-b609-ce69553eb533) already use their dedicated relative WebP covers and are published/unhidden in staging. No new database write or image upload in this cycle. Production association remains subject to deployed asset and editorial approval verification.
- Code commit `ed23af6b032787fa71db95ce1c1f519653e5ef6f` updates robots.ts to permit crawling public cover and frontend resource paths in Public First mode and disallow preview crawling; application route allowlist unchanged. CI and browser verification of this revision pending.
- Next: verify production deployment and the Silk Roads asset response, reconcile exact editorial revision, run live catalogue audit and resolve missing images. No promotion. NO-GO.


## V8 — verified staging family admission content
- Organizer recheck: HKPM exhibition page and 11 Nov 2026 press release confirm Gallery 8, 11 Dec 2026–5 May 2027, tactile models, HK$150 adult / HK$75 eligible concessions including ages 7–11 / free age 6 or below, same-day Galleries 1–7 access, and regular Tuesday closure except public holidays.
- Staging event 5cae3af8-bb58-4106-b609-ce69553eb533: updated TC/SC/EN descriptions with guarded prior revision. Persisted updated_at 2026-12-09 23:39:19.865865+00. Independent SQL readback and rollback-only anon SELECT both succeeded; dedicated cover path unchanged. This is staging content, not a new qualified public programme.
- Canonical health and Silk Roads image unavailable through web fetch; independent curl returned exit 6, Could not resolve host: www.hkfamilyfun.com (runner DNS; no conclusion about public outage). Production remains unchanged pending deployed asset verification and editorial review. No image upload or browser QA this cycle.
- SEO code ed23af6: CI #1239 (48432199612) and private role E2E #67 (48432199572) in progress when queried; Quality Gate #1231 (48432199516) cancelled. Recheck current exact head before release. NO-GO.


## V8 — ticket price regression correction and protected deployment diagnosis
- Previous exact head `9e152b4df80a6f313b7eb41d18f691d2e1fd651e`: Quality Gate #1233 (48432609510), CI #1241 (48432609180), private staging E2E #69 (48432609231) all success.
- Verified Vercel project domain www.hkfamilyfun.com belongs to prj_8hPqrhdOXsiengS6zfxvJQEO3wMJ and verified=true. Authenticated deployment fetch of /api/health returned HTTP 403 forbidden at create_protection_bypass, not an application health response. Public web fetch could not access health or Silk Roads image. Need authorized project/team deployment access; do not disable protection or alter DNS based on these results.
- Fixed null/blank ticket prices being coerced to zero and reversed ranges in lib/supabase/events.ts: f0cab97d5910dc8af506e2f03b8cd0f4d25152be. Added nine regression fixtures to existing scripts/test-public-formatting.mjs in 78f73751b6fce91db7d54545e8c53baa3ecd9b4e. Readback caught a missing currency symbol in the legacy fallback; corrected in 9e7c4926350aada8346616b2fc7ed74fb00a01de, verified source readback.
- Local Node 22.16.0 with --experimental-strip-types ran the copied corrected formatter against all nine fixtures: 9/9 pass. Full repository CI for final code revision is not yet confirmed. No production change, image upload or new qualified activity in this cycle.
- Next: verify exact latest CI, restore authorized deployment fetch access, then verify deployed image and editorial revision before Production association. Continue independent image/content/UI work. NO-GO.


## V8 — full-registration action correction
- Vercel canonical alias lookup resolved www.hkfamilyfun.com to production deployment dpl_AAWZg62br8EFhL9zGTqu9CavY852, READY, commit 1f702564099a6d06adfd48889fb94df74af21b0b. Direct deployment hostname authenticated fetch also returned HTTP 403 at create_protection_bypass. No deployment protection or DNS changes.
- Corrected event detail primary action: full registration previously fell back to an active official website button labelled Registration full. Commit 75d4cd2eee7d9f20ede864c540da89851e52722b disables this action, preserving separate organizer link. Added source contract regression in 7d2990ada6dae5f6c70d2e2049a44d6a04569b88. Both changes verified by GitHub readback.
- Exact test commit 7d2990a: Quality Gate #1239 (48434759906) pending; CI #1247 (48434759940) queued; private role E2E #75 (48434759854) pending. No full CI or browser pass claimed. No new event, image upload or Production write. NO-GO pending release gates.


## V8 — post-authorization deployment diagnosis and staging regression
- Founder completed team authorization. Vercel team member lookup confirms connected HK Family Fun account is confirmed OWNER. Project/team and deployment metadata readable; latest preview dpl_7FKtnrMiHC7h92C8dYvdxQaeqwX8 READY at 21352812c794bc0b3660239e036e0cbb5bc9faae. Both production and preview authenticated fetch still return 403 at create_protection_bypass. This does not establish application 403 or prove missing team role; connection/provider share-link issue remains unresolved. No protection/DNS changes. Public web tool could not reach canonical health.
- Exact 2135281 workflows: Quality Gate #1240 (48434819384) success; CI #1248 (48434819333) success; private staging E2E #76 (48434819293) failure. Job 148771478434 logs confirm merchant approval, image upload, anonymous detail+cover rendering, and fixture cleanup passed; failure at script line 142 (member saved-event removal after Page.reload). A stale-document race is a likely cause, not yet confirmed.
- Commit a4da8e03130ceed588ff47796ba16a3107093f12 waits for changed document timeOrigin, complete readyState and saved row after reload; checks enabled remove button and clicks atomically, retains database and UI assertions. Source readback verified. New E2E conclusion pending. No production write or new activity upload. NO-GO.


## V8 — core gate recovery: bookmark state and canonical independent network
- Previous head 81e9bc4e5b230c60e0d58c4a9333f1d162c8eac0: Quality Gate #1242 (48435766060) success; CI #1250 (48435766077) success; private E2E #78 (48435766158) in progress at check. Local runner canonical HTTP probe exits 6 (DNS lookup fails); Vercel CLI unavailable in this runner. No evidence of DNS defect in the deployed website.
- Real application fix f246b14b9ee432fe60e1e968dd471dac701addfc: member bookmark loading depends on stable account ID instead of refreshed User object; clear selection after adding bookmark. Verified source readback. Commit 7431564310d36179a124276d39fd402ffc40a38f adds database assertion that bookmark deletion persisted. Full browser E2E remains pending.
- Commit c2732207ea12e098b67b476a2befb99810c09229 adds independent canonical catalogue release evidence workflow: existing GitHub Actions runner, read-only, no credentials, fixed canonical origin and pinned observed production SHA 1f702564099a6d06adfd48889fb94df74af21b0b. Probes health and two image routes before running existing live catalogue gate; path-limited branch trigger, no schedule. Workflow run list initially empty; do not claim it has passed. If protection/HTTP fails, retain failure and use authorized access only. No security, deployment or production database changes. NO-GO.


## V8 — staging catalogue reconciliation and workflow trigger recovery
- Exact prior head 81e9bc4e5b230c60e0d58c4a9333f1d162c8eac0: Quality Gate #1242, CI #1250, private E2E #78 all success (48435766060, 48435766077, 48435766158). Later application fixes require fresh tests.
- Matched two existing Hong Kong Museum of Art programmes by title, venue, source and dates against current Production records, copying existing translations and dedicated owned cover references to Staging (no new factual claims or image creation). Staging IDs 2a665124-2de4-42a2-883e-05783d24e706 (ink-bamboo.webp) and 361ac3ff-1cc3-4257-89b6-20ffe59c77ca (creative-chinese-characters.webp), guarded updates persisted at 2026-12-10 00:06:53.103564+00; anonymous SELECT independently verified both covers and non-null SC/EN descriptions. Production already has these images; no production mutation, no new qualified programmes. Actual rendering and current organizer fact check still required.
- Independent canonical workflow commit c2732207 had no recorded canonical run on inspection; added PR path trigger in b9f6fb28527c0aa73526350ac619178a2c142b58 to complement branch push. Execution unverified; no Vercel protection changes. NO-GO.


## 10 December HKT — independent canonical HTTP confirmed; production cover reconciliation
- Canonical evidence #4 run 48436840270 / job 148777777245 at 301ecbb: health HTTP 200 JSON, hkpm-silk-roads.webp HTTP 200 WebP 149698 bytes, central-christmas-town.webp HTTP 200 WebP 277782 bytes; build 1f702564099a6d06adfd48889fb94df74af21b0b. Catalogue precheck failed correctly: 48 public rows, 25 structurally eligible rows, 23 estimated distinct programmes, 23 failed rows; shared cover groups 6+13+2+2. Minimum 100 distinct candidates, shortfall at least 77; actual fully qualified count unknown. Vercel connector 403 not fixed but no longer blocks independent public HTTP evidence.
- Read deployed commit image blobs and visually checked both subject-specific illustrations (Git blobs a1e83f2ae3057a13afa8d88161a99a5e4b272a1d and 524abb9e70740b2e325a8e3a1b4dc302487947bc); deployed ResilientEventImage + cover-gate source identifies local WebP as AI illustrations and displays disclosure. Organizer pages rechecked https://www.discoverhongkong.com/eng/events/hong-kong-winterfest/winter-wonderland-in-central.html and https://www.hkpm.org.hk/tc/exhibition/gs-charity-foundation-presents-cultural-exchange-and-buddhist-art-along-the-silk-roads on 10 Dec HKT, dates/venue match.
- Production guarded cover-only corrections on 540b9ed3-427a-42e7-8153-5e44cd63f7f7 and 5cae3af8-bb58-4106-b609-ce69553eb533 persisted revision 2026-12-10 00:10:31.191576+00. Replaced unlicensed external HKTB cover and generic placeholder respectively with the deployed dedicated owned WebP paths; preserved hidden status and existing revision approval policy. Independent readback confirmed both; anon SELECT returns zero target rows, not yet public. Exact editorial revision approval, anonymous API and browser tests still needed; no security policy edit, no new image upload or promotion.
- Previous head e8b7125 CI #1254, Quality #1246 and Private E2E #82 all pass. Latest full QA still pending. NO-GO.


## V8 — founder-requested Klook-style landing discovery improvement
- 8569d66be64d4dfff0731b478cb9ef2b60e319d8: actual public-first DiscoveryHome redesign, image-led seasonal hero immediately after larger search, mobile stacked 92%-width slides, desktop image/text hero, category card navigation below hero, remove redundant text-only seasonal banner, Christmas search shortcut, more polished cards, first-image-only high fetch priority, preserve home_top/home_middle and approved editorial filtering. Central Christmas Town used only if already anonymously visible. Full commercial homepage path remains unchanged; no paid placements enabled.
- fc91b629488c21a104564e207d8ac3bb7416f448 + 77c6456d3dbdcb9d81035381f8b933c2063907c4: new interactive DiscoveryHeroCarousel with accessible previous/next and slide indicators, scroll synchronization, reduced-motion handling and integration. Source readback confirmed. e59ed04477c135bf5955dcbbfbca14b98d57bcac extends actual CDP responsive checks to 320/375/390/768/1440/1920 and verifies hero/category order and carousel navigation. f6f3c55bb6bcb54e442a35aafc5c043ccae21a8f shortens visible AI labels TC/SC/EN, retains full alt/title disclosure. Latest exact code revision CI #1262 (48438336686) and Quality #1254 (48438336650) in progress; E2E #90 (48438336580) pending at check. Canonical evidence #10 failed; no claim new catalogue threshold passed.
- Production duplicate inventory re-read: 24 records in the four known shared-cover groups (6 book fair, 14 storytime, 2 fantasy space, 2 four days). No dedicated subject-specific replacement assets found in the current public/legacy WebP inventories; do not reassign unrelated images or previously rejected vector art. Same programme repeat sessions not new distinct programmes. No new image upload, editorial publication or DB mutation this cycle. Rechecked official HKTB Christmas and HKPM Silk Roads pages; exact editorial revision approval remains pending. Next: verify latest browser screenshots and controls; create and upload distinct photographic subject covers for library and workshops; approve exact revisions after deployment verification. No Production promotion. NO-GO.


## V8 — full-mode landing experience and cover diversity
- Previous exact head 56c3a08055fb5ce9ac22ba957de4c94b2512e647: CI #1263 (48438508849), Quality #1255 (48438508739), Private E2E #91 (48438508823) all successful; Canonical #11 remains failed, so no catalogue release claim.
- 1e0fd2b89f0111f7f15d0cd964585c8d238a4e23 updates app/page.tsx full commercial mode: search-first hero hierarchy and quick categories above cards, preserves active advertising and tracking, replaces merchant sales banner fallback with actual editorial event promotions, keeps merchant CTA and featured/latest card features. No new paid placement enabled.
- ce82683c85274225c87633d8d870dbcc8ad5c092 suppresses repeated exact cover references across public discovery home editorial sections (presentation only, no catalogue suppression or inflated eligibility count). e015f44c718addfb5ab94d5702262d07289cd6d5 applies cover diversity to editorial fallback and fixes expired single-day event eligibility; seasonal promotion restricted to December.
- 646b31590a47e351890091b4a1d6d190fa069931 strengthens private role browser E2E with actual full-home search presence, search-before-ad ordering and paid banner target-link checks. All four modified files independently read back. Exact test revision Quality #1259 (48440085635) and CI #1267 (48440085813) in progress; private E2E #95 (48440085717) pending; canonical #15 (48440085741) in progress. No fresh PASS claimed.
- Production target events re-read at 2026-12-10 00:10:31.191576+00. Official HKTB Christmas page confirms dates, free admission and opening hours; HKPM exhibition and ticket pages confirm dates, venue, regular adult HK$150, concessions HK$75 and flex/family alternatives. Existing review manifests still reference the rejected older Silk Road vector and do not contain the new photographic cover provenance entries. New cover URLs persist, but exact editorial approval remains pending; do not bypass RLS or publish held records. No DB mutation, new asset upload or Production promotion in this cycle. Next verify exact browser test results, record new asset provenance, complete editorial revision approvals, continue distinct library cover production. NO-GO.


## V8 — 10 December HKT: real editorial publication, QA repair and photographic library assets
- Exact head 7439b68 failed Quality #1260 (48440173206), job 148789460357, merchandising-order check expected topBanners variable. Code cb0f77eaf74ce98355a887d8969f694938806bfc restores active Admin inventory alias while retaining search-first commercial layout and real editorial fallback. Source contract rechecked; exact revision Quality #1261 (48440508312), CI #1269 (48440508272), private role E2E #97 (48440508831) all success.
- Central Christmas Town: HKTB current official event page reconfirmed dates, venue, free admission, ordinary/extended hours, lights; original AI cover provenance explicitly recorded in f9378ee951f665e5b2748ba5ebe35b0b20a2aa30. Canonical #16 confirms HTTP 200 deployed image. Production exact revision review executed first rollback-only then committed atomically: clear previous image-rights hold, correct TC light-show wording, append only this approved ID+updated_at+cover tuple to existing restrictive revision policy; all other predicates preserved, no grants or global bypass. Verified before/after anonymous ID set: 48→49, only ID 540b9ed3-427a-42e7-8153-5e44cd63f7f7 added, zero lost. Independent readback revision 2026-12-10 00:36:56.764838+00; cover /images/ai-event-covers/central-christmas-town.webp. Silk Roads remains unapproved, missing definitive generation provenance.
- Actual canonical browser test 77288fae534b8945ae8a404ad52b2686cf83af20 and workflow d8c67bee03c04e8b3389587efc99caa38121355d. Canonical #20 run 48442001369 / job 148795847894: HTTP 200 health and both images; anonymous Chrome Christmas detail PASS, naturalWidth 1199, AI disclosure present, viewport and scroll width 390. Expected ID present (missingExpectedIds=[]); publicRows 49; distinct structural programme estimate 24 (prior 23). Gate still fails threshold 100. No promotion or claim all 120 qualified.
- Six new original subject-specific photographic AI illustrations generated via ChatGPT generation 458e5972-e2f3-4a08-9a48-fb6807c9b6b1; split and optimized to six individually verified WebP files (764×337/338, total 245134 bytes). Local ZIP HKFF_Library_Cover_Batch_20261210.zip contains six images, manifest with SHA-256, source URLs, event IDs and provenance, and instructions. Not uploaded: container curl api.github.com exits 6 (DNS resolution); GitHub create_blob requires actual base64 and file retrieval exposes image pointer, not transferable bytes. Do not assign undeployed assets. Candidate mappings:
  - library-dinosaur-books.webp, 0437150d-21af-454e-aa25-040b13f2ac4e, cbc7007610628b576e7522ddb8781cdc1ed13894c182f61d1802d4a3f658c471
  - library-creative-arts-crafts.webp, 65be2d38-eeea-4151-ae9a-a706e655a2e1, cfb3e705a4edb598149a049aebdf5d3b5631cd36a88407ba6c1be01bf314b142
  - library-winter-stories.webp, 635375b1-4f99-4393-9abb-737fadefc757, 580a5bd58442868b9bad1e6a096129972157e3c15156d6e651579dc4d35880b8
  - library-natural-science.webp, b6525a50-eea3-4cf7-bb15-02b4d2b458c3, a7a0818265f3895777701f03e033f3e46e9d4e4ba241ffd125221daf3b0cac3e
  - library-little-athletes.webp, da06552e-cc05-487c-a4d9-fec3aef4e037, ad15e18d31ec9df47f7176134b1c917b10cb1f520b7920a3b48c044c0fac5766
  - library-chinese-poetry.webp, d38b2ed6-fe3a-46fb-9c13-c7ccf64e412a / 4c9e904e-a31d-4cd1-9728-0b077141d331 / 581bb912-ef4f-4984-a35e-e624869db922 (same programme), 05c55e46a3a121a62f20782710e18fe22d0dabdda9706f0b18c396b86022732d
- HKPL exact event pages verify dinosaur 306089, arts 306563, winter 307231, science 305528, sports 308019. Science detailed page says 16–30 Dec vs calendar 16–31 Dec: retain existing earlier end date pending organizer confirmation. Poetry exact venue-date detail pages could not be opened; keep new cover approval pending. No library database changes or new image uploads.
- Next: obtain ZIP in development branch assets/editorial-cover-source/ (single file upload; ZIP_STORED, can extract via GitHub blob API), validate hashes, commit WebPs and exact public asset registrations, verify Preview and then approved deployed assets before revision association. Current release threshold 24/100 structural, 120 operational target; full QA and final founder promotion approval still required. NO-GO.
