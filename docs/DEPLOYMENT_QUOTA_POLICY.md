# Deployment quota protection — 2026-12-11 HKT

Observed: 100 most recent Vercel records, including 30 hkfamilyfun-v2 and 30 hkfamilyfun-staging previews of relaunch/remaining-gates. Provider returned 402 api-deployments-free-per-day and retryAfter 86400. These are records, not a guaranteed quota accounting breakdown.

## Operating rules
- No Vercel deployment for ordinary code, content, image or documentation commits. All development and staging database work continues in Chat mode with GitHub Actions/local test servers.
- Keep git.deploymentEnabled=false on every active branch and future release candidate. Never merge older branch configuration that re-enables auto-deploy. Existing branches without this setting must not be pushed before protection is applied.
- Batch at least 10 distinct source-verified programmes or a substantive group of fixes, unless an urgent security or live-service incident requires an exception.
- Operational budget across BOTH HKFF Vercel projects: at most 2 creation attempts per rolling 24 hours total (one reviewed private preview, one separately authorized production candidate if needed). This is a self-imposed budget, not a provider quota. Count failures, canceled builds and manual attempts conservatively. Do not bypass quota through another project/account or paid plan.
- Before any create request inspect recent deployment records across both projects, check exact SHA for reusable READY deployment, verify latest CI/quality/E2E success and record attempt in PR evidence. If history is incomplete or budget uncertain, do not deploy. A 402/429 stops all create attempts for the provider retry interval. Read-only status checks are allowed.
- No automatic retry, forceNew, promotion or production alias reassignment. Final founder approval and existing content/security gates remain required. Retain current canonical deployment for rollback.
- GitHub Actions CI cancellation on superseded refs avoids wasted duplicate builds. Role E2E retains its existing serialized concurrency for staging data safety.
- Current candidate d97419209ef266d4cd2c42e2db35de68cad73de7 is not production-approved; exact image/source/availability and runtime checks pending.
- This is repository-level suppression, not a provider-enforced numerical limit. Older branches and external/manual actors may still create deployments. Verify Vercel deployment history after this configuration becomes effective; project-level protection should be added only without affecting current production alias or authorized manual preview access.
