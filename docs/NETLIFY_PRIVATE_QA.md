# Netlify private catalogue QA (not a live cutover)

Baseline: 70b07a57db0d7ebc94976c29d2d7e41b1b82c05d, draft PR #223. Existing CI and Quality Gate passed. Keep that branch and canonical Vercel deployment unchanged. This separate branch adds only portable preview configuration, not a rewrite of calendar or programme grouping.

1. In Netlify, use the existing HK Family Fun owner account (or founder-created Free account). Set the project to **Private** before allowing any preview access. Confirm the hard monthly 300-credit cap and no paid plan or automatic recharge. Import only the existing GitHub repository; select `hosting/netlify-private-qa`. Disable automatic builds when not testing. No custom domain yet. No copying production environment wholesale.
2. Configure scoped build/runtime variables: HKFF_NETLIFY_PRIVATE_QA=true, NEXT_PUBLIC_SUPABASE_URL=https://gwoiocllrgdwuxzibcuu.supabase.co, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (staging public key only, from existing staging project). Keep public-first/maintenance flags from netlify.toml. Set site URL variables to private test URL if needed. Do not supply production secrets, email credentials, AI keys or cron tokens. Netlify's COMMIT_REF identifies the build.
3. Use the automatic modern OpenNext adapter, Node 22, npm run build (including existing image build script). No static export, no Next.js downgrade. Check adapter build logs and exact /api/health build SHA, staging source and public-first mode. Check that private access is effective before exercising the site.
4. Test calendar controls, filter retention, multi-district cards, session details, cover loading, redirects, mobile layout, held route 503 responses, anon RLS. Stage fixtures are required if the production examples are absent in staging. Check noindex and protection on all alternate URLs, including static assets. No real emails, live cron, live users or live payments. Record usage. Role E2E needs a separately authorized private full-mode staging environment; this branch intentionally cannot serve full mode.
5. If successful, prepare separate exact production-ready candidate, review runtime secrets, OAuth redirects, cron scheduling, origin/cache/image behavior, all role and public QA and rollback. Request explicit release approval before changing custom domain/DNS. No cutover using this private QA branch. Preserve MX/TXT and original origin; restore former DNS if cutover fails.

Free preview creation does not mean free unlimited runtime. Netlify can pause projects when credits exhaust. Cloudflare Workers remains an alternative only after SSR/Auth compatibility and free CPU/runtime measurement. No new platform billing commitment.

References:
- https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/
- https://docs.netlify.com/build/configure-builds/environment-variables/
- https://docs.netlify.com/deploy/protect-deploys/
- https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/
- https://docs.netlify.com/manage/accounts-and-billing/billing/resume-paused-projects/
