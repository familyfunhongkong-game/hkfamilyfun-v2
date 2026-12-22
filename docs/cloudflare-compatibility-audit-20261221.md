# Cloudflare compatibility preflight — 2026-12-21

Status: source review only; runtime compatibility NOT verified. No deployment authorized by this audit.

Production baseline: b6558c2dfc00581fcbd9db974acc4235ef2cd2bb. Member fix snapshot: d1dde0e5d45405791c098b64178dbe86d221776a. Preserve both backup branches. Compare changes before integrating member fixes; do not blindly merge.

## Findings
- Next 16.4.6, React 19.2.0, Node 22, Supabase SSR 0.12.0. No existing wrangler.jsonc or open-next.config.ts found. Vercel config has no crons and region sin1.
- proxy.ts performs admin authorization via live RPC, private cache headers, public-first gate and host-specific maintenance. Preserve all checks; never expose full mode on an unrestricted backup hostname. Require access protection before testing full mode.
- next.config.js has remote image patterns, redirects and security headers. Preserve and test. Editorial cover build uses native sharp and source hashes; run at build time, not Workers runtime. Preserve original build step and verify generated images.
- Health endpoint uses VERCEL_GIT_COMMIT_SHA and VERCEL_REGION; add provider-neutral build metadata only after compatibility check.
- .env.example lists Supabase, Resend, Google OAuth/Drive, OpenAI, Azure and approval secrets. Inventory names only; provision secrets securely, never commit values. Separate public build variables from runtime secrets. Verify OAuth callback allowlists without removing existing URLs.

## Required next checks
1. In isolated checkout run npm ci and npx vinext check (Cloudflare recommended beta adapter). Stop for critical incompatibilities. Compare OpenNext only if necessary; no static export.
2. Inspect ISR/revalidation, next/image usage and Node-only runtime imports before selecting vinext init options. Do not enable paid cache/image products without approval. Preserve next.config.js and existing Vercel build.
3. Run editorial cover build, lint, type-check, existing contract tests, Next build and Cloudflare build. Record exact versions and output. No scheduled or paid automation.
4. Test isolated protected Worker: public catalogue, images, locale, redirects, SEO, auth/reset, OAuth, admin/merchant access and API denial, cache isolation. Use read-only production data or isolated test data; no db push or production writes.
5. No custom domain, DNS changes, production promotion, or emergency Worker overwrite. No claim of compatibility until actual build and runtime evidence.

Official reference: https://developers.cloudflare.com/workers/static-assets/migration-guides/vercel-to-workers/nextjs/
