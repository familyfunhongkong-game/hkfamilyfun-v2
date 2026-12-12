# Single integrated commercial release
Production remains pinned until release gates pass. Preview builds do not constitute launch approval.
- Inventory all Next.js page routes using npm run check:release.
- Run all existing source contracts, type check, lint and production build against one immutable commit.
- Review public discovery, calendar, map, favourites, event details, authentication, member, merchant, admin, advertising, legal and error states.
- Browser QA: 320/390/768/1440 widths; TC/SC/EN; keyboard and touch; actual links and role isolation; use approved test identities and isolated test records only.
- Verify approved unique programme count >=100, images, locale links, expiration and session filters. Do not count repeated sessions as unique events.
- Merchant/Admin multi-venue editing, approval and publication must be proven before full mode.
- Keep public-first flag and rollback deployment intact until all gates pass. No production changes from this CI workflow.
- Record outstanding failures explicitly; static contracts and a successful build do not establish browser or authenticated E2E success.
