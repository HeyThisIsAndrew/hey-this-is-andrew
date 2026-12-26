# Creator Onboarding, Deployment Tooling, Monitoring, and Commercial Readiness

- **Document Role:** Agent F (`onboarding-ops`) Deliverable covering Sections 20, 22, 23, and 27 of the Creator Platform Architecture & Audit
- **Audit Date:** `2026-12-23` (initial capture `2026-12-17`, refreshed `2026-12-23` for HQ `30bf5551` PRs #322-#327)
- **Audit Mode:** Strictly read-only inspection of repositories, live Worker endpoints, GitHub Actions runs, and verified official vendor pricing. Zero source edits, zero secret values printed, zero em dashes in proposed public copy.
- **Verified Repository Baselines:**
  - `hey-this-is-andrew` (monorepo): local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`, local `origin/main` `32671c82849ac3b2b56b7dc5fba7d21771c431a0`, remote GitHub `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (live on `https://hey-this-is-andrew.heythisisandrewb.workers.dev/`), branch `codex/client-work-offering` `db9e674498e0f5e93eecebd30196b126b57807cd` (already merged into `main`).
  - `BeUnconventionalHQ` (authoritative HQ repo): remote & local `origin/main` `30bf55518e2681ca158e3a15c804ec0d3de14f15` (live on `https://beunconventionalhq.heythisisandrewb.workers.dev/` with `<meta name="build-date-la" content="2026-12-23">`, PRs #322-#327 merged since Dec 17 `4b73b18f`), including PR #322 (`cd662066`, merging `4d4b63db634e6ca1b91756077e067657956186f5` timezone-aware scheduled rebuilds + `FORM_RATE_LIMITER`), `b7f40f51036c4ccf45c4f0137e7737cf2dd7c8a0` (Astro `7.5.3` / `@astrojs/react` `7.1.11` / `@astrojs/cloudflare` `14.4.11`, explicitly staying on adapter v14 because v15 replaces wrangler), and `ac2dafa7` (non-fatal `sync:letterboxd` step in `sync-articles.yml`).
- **Evidence Folder:** `docs/audits/creator-platform/evidence/onboarding-ops/` (`git-and-live-baseline.txt`, `test-and-workflow-audit.txt`, `pricing-sources.md`)

---

## Executive Summary of Operational Readiness

The `hey-this-is-andrew` monorepo already possesses a strong multi-site deployment spine: `scripts/new-site.mjs` scaffolds a working Astro site from `templates/site-starter/`, `packages/local-cms/` provides a dev-only JSON editor with non-empty store guards and Sanity image upload support, and `scripts/cloudflare.mjs` (`pnpm cf`) gives every opted-in site its own Cloudflare Worker, PR preview URLs, build-SHA verification, and workspace-dependency-aware change detection (`pnpm cf changed`).

However, live read-only auditing exposed concrete operational gaps blocking repeatable creator onboarding and commercial client delivery:
1. **Broken deploy-script test gate on `main`:** `node --test scripts/cloudflare.test.mjs` currently fails 2 of 15 tests because it hardcodes `['hey-this-is-andrew', 'netta-henna-and-feathered-soul', 'reelay']` and omits `venomslab` (`DEPLOY-001`).
2. **Hardcoded CI & failing GitHub Pages deploys:** `.github/workflows/ci.yml` only checks `hey-this-is-andrew` and `reelay` (`DEPLOY-002`), while `.github/workflows/deploy.yml` (GitHub Pages) continues failing on every single hourly content sync (verified continuously from Dec 16-17 through Dec 23 runs `51401265882`, `51377698624`, `51344233896`) due to 4 Playwright E2E failures in `e2e/hero.spec.ts` and `e2e/build-navigation.spec.ts` (`DEPLOY-003`).
3. **Incomplete starter template & CMS contract mismatch:** `templates/site-starter/` lacks `404.astro` despite declaring `"not_found_handling": "404-page"`, ships a broken empty `<PhotoElevator photos={[]} />`, retains a legacy `deploy/github-pages.yml` template, and splits identity/theme/nav across unvalidated TS/CSS files (`ONBOARDING-001`, `ONBOARDING-002`). Meanwhile, `sites/hey-this-is-andrew/local-cms.config.mjs` maps object-shaped JSON files (`services.json`, `press.json`, `site.json`) and empty `projects.json` into an array-only, non-empty store validator (`ONBOARDING-004`).
4. **Missing HQ operational hardening in monorepo:** The monorepo lacks HQ's timezone-aware dual-cron midnight rebuild (`4d4b63db`), HQ's `content-sync-push` concurrency/rebase lock on `sync-instagram.yml`, HMAC verification on `youtube-webhook.ts`, unified `pnpm site status` health checks, and deduplicated Resend failure alerting (`DEPLOY-004`, `DEPLOY-005`, `MONITORING-001`, `MONITORING-002`).
5. **Commercial copy vs infrastructure drift:** `sites/hey-this-is-andrew/src/data/client-work.ts` (merged via `db9e674`) advertises `"Cloudflare Pages launch"` across Tiers 1-3 even though `@astrojs/cloudflare` v13/14 and `scripts/cloudflare.mjs` deploy **Cloudflare Workers + Static Assets** (`ONBOARDING-003`).

---

## Section 20: Desired Operator Onboarding Steps (All 18 Steps Mapped)

### 20.1 Automation Boundary: CLI/CI vs Human-Only Operations

A single operator cannot eliminate OAuth consent screens, domain registrar purchases, Meta Business verification, or payment agreements. The operational goal is to make **every deterministic file, config, Worker, workflow, secret-binding, and verification step 100% idempotent via CLI/CI**, while isolating human-only provider actions into short, checklist-driven handoffs.

| Step # | Desired Operator Onboarding Step | Category | Current Tooling (`hey-this-is-andrew` @ `7f9b5919`) | Gap vs Target | Proposed CLI / Config Extension |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Client intake, scope & tier confirmation** | Human-only (Intake) | Google Form + Google Doc Wording List (`sites/hey-this-is-andrew/src/data/client-work.ts`) | Manual copy-paste from form/doc into repo files; no structured manifest | Keep human intake + Wording List approval; export approved answers into `sites/<slug>/creator.config.json` (or `.ts`) validated by Zod |
| **2** | **Verify domain availability, registrar & ownership model** | Human-only (DNS/Billing) | Manual; documented informally in `CLOUDFLARE.md` | No ownership checklist or DNS readiness check | `pnpm site doctor <slug> --dns` verifies authoritative nameservers, CAA/SPF/DKIM records, and Worker custom-domain attachment |
| **3** | **Scaffold site workspace from starter template** | **Automatable (CLI)** | `pnpm new-site <name>` (`scripts/new-site.mjs`) copies `templates/site-starter/`, updates `package.json`, `wrangler.jsonc`, `deploy/github-pages.yml`, runs `pnpm install` | `site-starter` missing `404.astro`, hardcodes `NEW_SITE`, ships `github-pages.yml`, breaks `scripts/cloudflare.test.mjs` hardcoded site list | Extend `pnpm new-site <slug> [--preset creator\|landing\|publication] [--ssr]` to generate `creator.config.ts`, `404.astro`, clean `wrangler.jsonc`, and remove hardcoded site lists from `cloudflare.test.mjs` |
| **4** | **Configure creator identity, navigation & brand metadata** | **Semi-Automated (Config + Local CMS)** | Manual edits to `src/data/site.ts` and `src/data/panels.json` | Identity split across TS (`site.ts`) and JSON (`panels.json`); `local-cms` rejects object JSON (`site.json`, `press.json`) | Unify public config in validated `creator.config.ts` (consumed by Nav, Footer, SEO, JSON-LD, sitemap, robots) + add `singleton` object collection type to `@andrew/local-cms` |
| **5** | **Apply brand visual tokens, typography & logo assets** | **Semi-Automated (Theme Tokens + Human Design)** | Manual edit of `src/styles/theme.css`, `src/assets/logo.svg`, `public/favicon.svg` | Starter missing full favicon set (`favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`) and OG image | Add `pnpm site assets:init <slug>` (generates favicon set + OG card from master SVG/PNG using `sharp`) + contrast check (`contrast.mjs` pattern from `sites/reelay`) |
| **6** | **Select opt-in modules (SSR contact, galleries, writing, feeds, events, FYC)** | **Automatable (Config)** | Manual copy-paste of Astro pages, `@astrojs/cloudflare` adapter, and `astro.config.mjs` hooks | No feature-flag contract; static sites risk bloating or misconfiguring SSR adapter | `creator.config.ts` `modules` object drives conditional routes, adapter selection (`CF_WORKERS=1` + SSR only when `contact` or `webhooks` enabled), and `package.json` `cloudflare.routes` |
| **7** | **Configure Local CMS collections & media hosting (`repo` vs `sanity`)** | **Automatable (CLI + Human Sanity Token)** | `local-cms.config.mjs` + `@andrew/local-cms` (`imageHost: 'repo' \| 'sanity'`) | No automated Sanity project verification (`sanity-project.test.mjs` only exists in HQ); no empty-collection bootstrap | Support `mode: 'singleton' \| 'collection'` + `allowEmpty: true` on opt-in collections; port HQ's single-project-ID test into shared workspace test |
| **8** | **Populate & approve initial copy, photos & brand panels** | Human-only (Content/Approval) | `pnpm --filter <slug> dev` -> `/local-cms` + manual commit/push | `site.mjs` hardcodes `localhost:3000` message even when `site-starter` uses Astro default port `4321` | `pnpm site cms <slug>` launches dev server, prints exact URL, and validates all JSON + resolved images before commit |
| **9** | **Provision Cloudflare Worker, KV/DO/R2 bindings & Preview URLs** | **Automatable (CLI/Wrangler)** | First `pnpm cf deploy <slug>` creates Worker + auto-provisions `SESSION` KV (`CLOUDFLARE.md:215`); `preview_urls: true` in `wrangler.jsonc` | No idempotent pre-deploy resource provisioner for isolated KV, R2, or Durable Objects; no Workers Builds conflict guard | Add `pnpm cf provision <slug>` (idempotently creates/verifies Worker, per-site `SESSION`/state KV, optional R2 bucket, custom domain check, and confirms `preview_urls: true`) |
| **10** | **Configure contact form & transactional email (Resend + Turnstile)** | **Human (DNS/Keys) + Automatable (Deploy)** | `RESEND_API_KEY` + `RESEND_FROM_EMAIL` in `cloudflare.secrets` (`hey-this-is-andrew` only); no Turnstile or rate-limit in monorepo | `contact.ts` exposes raw Resend errors, lacks Turnstile/rate-limit, uses hardcoded Gmail recipients; `onboarding@resend.dev` cannot deliver to client addresses | Parameterize recipient routing in `creator.config.ts`; port HQ's `FORM_RATE_LIMITER` + Turnstile helper; verify Resend domain SPF/DKIM in `pnpm site doctor` |
| **11** | **Authorize inbound content sources (YouTube, Instagram, Substack/RSS)** | **Human (OAuth/API Keys) + Automatable (Sync Workflows)** | Per-site workflows (`sync-youtube.yml`, `sync-instagram.yml`, `sync-substack.yml`) hardcoded to `hey-this-is-andrew` | Adding a new creator requires hand-copying workflows, registering names in `cloudflare.yml` `workflow_run`, and manual secret entry | Replace per-site copy-pasted workflows with reusable matrix/callable workflows driven by `creator.config.ts` (`sources.youtube`, `sources.instagram`, `sources.substack`) + shared `content-sync-push` concurrency |
| **12** | **Configure optional outbound social distribution (`social-blast`)** | **Human (OAuth/Buffer/Template Approval) + Automatable (Worker Deploy)** | Exists only in `BeUnconventionalHQ/social-blast-worker/` (not in monorepo) | Not yet packaged as reusable Worker engine; Meta App Review blocks multi-client shared apps | Package shared engine in `packages/social-blast-engine/`; per-creator `workers/<slug>-social-blast/wrangler.jsonc` with `LIVE_PLATFORMS: ""` (dry-run default) + `templates.json` requiring `"approved": true` |
| **13** | **Configure optional newsletter automation (`dispatch-kit` + Kit)** | **Human (Kit Account/Template) + Automatable (Worker Deploy)** | Exists only in `BeUnconventionalHQ/dispatch-kit-worker/` (not in monorepo) | Requires manual HTML template upload in Kit + `#278` draft verification | Package shared engine in `packages/dispatch-kit-engine/`; per-creator `workers/<slug>-dispatch-kit/wrangler.jsonc` with `CREATE_DRAFTS: "false"` default; automated `pnpm site kit-verify <slug>` (ported from `kit-spike.mjs`) |
| **14** | **Register GitHub Actions secrets & verify least-privilege scopes** | **Semi-Automated (`gh secret set` / Checklist)** | Manual GitHub UI entry (`CLOUDFLARE.md:145-153`); `cloudflare.yml` hardcodes only `RESEND_API_KEY` + `RESEND_FROM_EMAIL` | Adding new creator-scoped secrets (e.g., `CLIENT_A_RESEND_API_KEY`) requires editing `cloudflare.yml` env block | Introduce secret-prefix mapping (`<SITE_ENV_PREFIX>_*`) or per-site GitHub Environments (`environment: prod-<slug>`) so each creator's secrets are strictly isolated from other sites |
| **15** | **Run local & PR preview QA (build, audit-dist, a11y, contrast, 9 viewports)** | **Automatable (CI + PR Previews)** | `cloudflare-preview.yml` builds changed sites on PR, checks `routes`, posts PR comment; `ci.yml` only tests `hey-this-is-andrew` + `reelay` | `ci.yml` skips new sites; `audit-dist.mjs` is personal-site-specific; preview shares production secrets | Make `ci.yml` matrix-driven via `pnpm cf changed`; extract shared `@andrew/audit-dist` checks; inject `CF_PREVIEW=1` runtime kill-switch disabling live emails/writes in previews |
| **16** | **Attach custom domain, SSL/TLS, DNS & bot-protection rules** | **Human (Cloudflare Zone/DNS) + Automatable (Verify)** | Add `"siteUrl"` to `package.json`, push, manually attach domain in Cloudflare Dashboard (`CLOUDFLARE.md:48-50`) | No automated check for `www` redirect, HSTS/SSL mode, or Resend DNS records | `pnpm cf domain-check <slug>` verifies HTTPS certificate, `workers.dev` SHA match, custom domain non-404 status, canonical origin match, and `robots.txt` sitemap URL |
| **17** | **Execute production deploy, SHA/smoke verification & indexing setup** | **Automatable (CI) + Human (GSC)** | `cloudflare.yml` runs `needs-deploy`, `deploy`, and `verify` (polls `workers.dev` for `<meta name="build-sha">`) | Does not verify `/api/contact` GET health, `build-date-local` freshness, or `sitemap.xml` HTTP 200 | Extend `scripts/cloudflare.mjs verify` to check `build-sha`, optional `build-date-local`, `robots.txt`, `sitemap.xml`, and declared health endpoints; human submits sitemap in Google Search Console once |
| **18** | **Activate monitoring, token-refresh reminders & client handoff** | **Automatable (Status/Alerts) + Human (Handoff)** | No unified `pnpm site status`; `refresh-token.yml` logs to stdout only; no client offboarding runbook | Silent sync staleness, expired tokens, and failing GitHub Pages runs go unnoticed or create alert noise | Add `pnpm site status` + scheduled deduplicated health monitor; deliver Client Handoff Packet (owned accounts, domain renewal date, CMS guide, support SLA) |

---

### 20.2 Exact Provider Setup Guides (All 10 Providers)

Every provider guide below separates **One-Time Account/Human Actions** from **Config/Secret Storage** and **Verification Commands**, grounded in verified code from `hey-this-is-andrew` and `BeUnconventionalHQ`.

#### 1. Cloudflare (Workers, Custom Domains, Turnstile, KV/DO/R2, Registrar)
- **Human Actions:**
  1. Decide ownership: Agency-managed zone under operator account OR Client-owned Cloudflare account (recommended for commercial clients; invite operator as scoped member).
  2. Create API Token at `https://dash.cloudflare.com/profile/api-tokens` using template **Edit Cloudflare Workers**: Account = target account, Zone = Include target zone(s) (or All zones for operator multi-site account), IP filtering = empty (GitHub runners rotate IPs), Expiration = 1 year with calendar reminder (or none for solo-owned personal account).
  3. **Disable Cloudflare Workers Builds automatic production deploys** (`Workers & Pages > <worker> > Settings > Builds`) whenever GitHub Actions (`cloudflare.yml`) owns production deploys, preventing race conditions (`BeUnconventionalHQ/scripts/deploy.md:43-47`).
  4. Enable **Preview URLs** (`Settings > Domains & Routes > Preview URLs`) or deploy once with `"preview_urls": true` in `wrangler.jsonc`.
  5. Attach Custom Domain (`Settings > Domains & Routes > Add > Custom Domain`) once `"siteUrl"` is set in `package.json`.
  6. If using Turnstile (recommended for every contact/newsletter form): create an **Invisible** widget, add both `<custom-domain>` and `<subdomain>.workers.dev` under Hostname Management. Put `PUBLIC_TURNSTILE_SITE_KEY` in `wrangler.jsonc` `vars` (build-time client key) and `TURNSTILE_SECRET_KEY` as a runtime secret (rotate both in the same sitting per `BeUnconventionalHQ/wrangler.jsonc:37-60`).
- **Secrets / Config:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (GitHub secret/env); `TURNSTILE_SECRET_KEY` (Worker secret). **Never** edit secrets in the Cloudflare Dashboard while an unmerged preview version is newest (2026-11-05 incident).
- **Verify:** `pnpm cf verify <site> <sha>` against `workers.dev` (not custom domain, which may return 403 to GitHub runner IPs under bot protection).

#### 2. GitHub (Repositories, Secrets, Environments, Actions Permissions)
- **Human Actions:**
  1. For agency-managed monorepo sites: create a **GitHub Environment** per client (`prod-<slug>`) under `Repo > Settings > Environments` to scope client secrets (`RESEND_API_KEY`, `KIT_API_KEY`, social tokens) so site A's workflow job can never read site B's secrets.
  2. For standalone client-owned repos: create repo under client's GitHub org/account, grant operator Write/Maintain access, enable branch protection on `main` requiring `CI Quality Gate`.
  3. If webhooks (YouTube WebSub or Substack Watcher) trigger syncs: create a fine-grained PAT (`GITHUB_DISPATCH_TOKEN`) scoped strictly to that single repo with `Actions: Read and write` (for `workflow_dispatch` fallback) and `Contents: Read and write` (for `repository_dispatch`), as documented in `BeUnconventionalHQ/src/lib/automation-gateway.ts:39-52`.
- **Critical Platform Rule:** Commits pushed by `GITHUB_TOKEN` inside sync workflows **never** trigger `on: push` workflows. Every content-sync workflow name MUST be listed in `cloudflare.yml`'s `on.workflow_run.workflows` array, AND every sync workflow that commits to `main` MUST share `concurrency: { group: content-sync-push, cancel-in-progress: false }` with `git checkout` of current `main` + `git pull --rebase` before push.

#### 3. YouTube / Google (Data API v3, Atom Feed, Analytics OAuth, WebSub, Search Console)
- **Choose the Lightest Mode Needed:**
  - **Mode A (Public Atom Feed, zero API key):** For personal/simple sites needing latest ~15 long-form uploads only, `https://www.youtube.com/feeds/videos.xml?playlist_id=UULF<channel_suffix>` (replacing `UC` prefix with `UULF`) excludes Shorts and requires zero Google Cloud credentials (`sites/hey-this-is-andrew/scripts/sync-youtube.mjs`). Note: Atom feed cannot backfill >15 videos, cannot detect deleted/private videos cleanly without pruning logic, and carries no tags/stats.
  - **Mode B (YouTube Data API v3, recommended for publications/catalogs):** In Google Cloud Console, create project -> Enable **YouTube Data API v3** -> Create API Key restricted to YouTube Data API v3. Uses `channels.list` (1 unit) + `playlistItems.list` (1 unit/50) + `videos.list` (1 unit/50) against 10,000 units/day free quota. Avoid `search.list` (100 units/call) except behind edge cache (`s-maxage=900` as in HQ's `/api/live-status.json`).
  - **Mode C (Optional YouTube Analytics for Media Kits):** Create OAuth 2.0 Desktop/Web credentials -> authorize channel owner once -> store `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`. Keep OAuth app in **Production** status in Google Cloud (Testing-mode refresh tokens expire after 7 days!).
  - **WebSub (Optional near-real-time push):** Generate 32-byte hex `WEBSUB_SECRET`, set on Worker AND GitHub Actions, run 3-day renewal cron (`renew-websub.yml`) against `https://pubsubhubbub.appspot.com/subscribe`, and **verify `X-Hub-Signature` HMAC** inside `api/youtube-webhook.ts` before dispatching.
  - **Google Search Console:** Verify domain via Cloudflare DNS TXT record, submit `https://<domain>/sitemap.xml`. Do **not** automate Google Indexing API for editorial articles (supported only for `JobPosting`/`BroadcastEvent`; manual-only per `BeUnconventionalHQ/.github/workflows/notify-indexing-api.yml`).

#### 4. Meta / Instagram (Inbound Media Sync & Outbound Publishing)
- **Prerequisites (Human-only):** Creator must convert Instagram account to a **Professional (Business or Creator)** account and (for Facebook Page Graph API path) link it to a Facebook Page they administer.
- **Two Auth Paths (Never Mix Unintentionally):**
  - **Path 1 (Instagram Login via `graph.instagram.com`):** Used by `hey-this-is-andrew` (`CCC_INSTAGRAM_ACCESS_TOKEN`, `HEY_INSTAGRAM_ACCESS_TOKEN`). Token expires every 60 days; refreshed monthly via `GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token` (`scripts/refresh-instagram-token.mjs`). Note: Meta can rotate the token string; if returned string differs from secret, GitHub secret must be updated manually (or via encrypted repo secret API).
  - **Path 2 (Facebook Login Graph API via `graph.facebook.com`, used by HQ):** Single Meta App with `instagram_basic`, `instagram_content_publish`, `pages_read_engagement`, `pages_show_list`. Page token derived from long-lived user token does not expire on the 60-day clock when generated properly.
- **Multi-Client Constraint (CRITICAL):** Standard Access / Development mode only authorizes accounts owned by the app owner/business. To sync or publish for external client Instagram accounts, **either** create the Meta App inside the client's own Meta Business Portfolio (recommended for 1-5 clients: zero App Review) **or** pass full Meta Business Verification + App Review (required before scaling multi-tenant SaaS).
- **Mandatory Media Rule:** Never hotlink `cdninstagram.com` / `fbcdn.net` URLs (signed URLs expire within days). Always download locally to `src/assets/instagram/` or `public/instagram/` during sync (`audit-dist.mjs:149` blocks CDN URLs).

#### 5. Bluesky (AT Protocol Outbound Publishing)
- **Human Actions (2 minutes, zero App Review):**
  1. Creator opens Bluesky -> `Settings > Privacy and security > App passwords > Add App Password` (e.g., `site-autopost`). Never use main account password.
  2. Store handle as `BLUESKY_IDENTIFIER` (e.g. `handle.bsky.social` or custom domain handle) and generated password as `BLUESKY_APP_PASSWORD`.
- **Operational Notes:** 100% free, 5,000 write points/hr (`CREATE` = 3 pts), 300-grapheme limit, supports attached link card images directly via blob upload.

#### 6. Threads (Meta Threads API Outbound Publishing)
- **Human Actions:**
  1. Create/reuse Meta App with the **Threads API** use case; request `threads_basic` and `threads_content_publish`. Development mode suffices for the app owner's own account (for external clients, create inside client's Meta account or pass App Review).
  2. Complete OAuth consent once to obtain a 1-hour short-lived token, then exchange it immediately (using App ID + App Secret once) for a **60-day long-lived token**.
  3. Store `THREADS_USER_ID` and `THREADS_ACCESS_TOKEN` as Worker/GitHub secrets. (App ID/Secret are NOT needed at runtime for refreshes.)
- **Operational Notes:** `social-blast-worker` automatically refreshes `THREADS_ACCESS_TOKEN` every 24h (skipping tokens <24h old because Threads rejects same-day refresh) and persists the refreshed token in its Durable Object (`BeUnconventionalHQ/scripts/social-blast.md:206-220`). 500-char limit; supports `topic_tag` (no periods or ampersands).

#### 7. Buffer (Bridge for X, Substack Notes, LinkedIn, Optional TikTok)
- **Human Actions:**
  1. Create a **separate Buffer account per client** (Free plan includes 3 channels, 1 user, 1 API key). **Warning:** Buffer Free enforces a **lifetime cap of 8 connections per network**; never repeatedly connect/disconnect channels while testing (`BeUnconventionalHQ/scripts/social-blast.md:178`).
  2. Connect up to 3 channels (e.g., X, Substack, LinkedIn Page). For a 4th channel (e.g., TikTok), upgrade to Buffer Essentials ($6/channel/mo monthly or $5/channel/mo annual).
  3. Generate API key at `Buffer > Settings > API` -> store as `BUFFER_API_KEY`.
  4. Discover channel IDs via `BUFFER_API_KEY=... node scripts/buffer-channels.mjs` and commit non-secret IDs (`BUFFER_X_CHANNEL_ID`, `BUFFER_SUBSTACK_CHANNEL_ID`, `BUFFER_LINKEDIN_CHANNEL_ID`) in the Worker's `wrangler.jsonc` `vars`.
- **Operational Notes:** Buffer API enqueues posts for immediate publishing; delivery errors inside Buffer appear in the Buffer dashboard rather than synchronously in the HTTP response.

#### 8. Kit (formerly ConvertKit: Subscribers & Weekly Draft Automation)
- **Human Actions:**
  1. Client creates Kit account (Newsletter Free plan covers up to 10,000 subscribers, unlimited broadcasts, forms/landing pages).
  2. Create signup confirmation form -> note numeric `KIT_FORM_ID` (stored in `wrangler.jsonc` `vars`) and enable double opt-in.
  3. If topic personalization is used: create subscriber custom field (e.g., `hq_topics` or `topics`) -> record key in `KIT_TOPICS_FIELD`.
  4. Paste branded HTML shell (`email/<slug>-dispatch/template.html`) into `Kit > Send > Email Templates > New > HTML` -> save.
  5. Create v4 API key at `Kit > Settings > Developer` -> store as `KIT_API_KEY`.
  6. Run dry-run/template check (`KIT_API_KEY=... node scripts/kit-spike.mjs templates` and `create --template <id>` + `delete <id>`) to confirm API draft creation works on the client's plan and capture `KIT_EMAIL_TEMPLATE_ID` (`BeUnconventionalHQ/scripts/hq-dispatch.md:168-180`).
- **Safety Rule:** Worker ALWAYS creates drafts (`send_at: null, public: false`); a human reviews and clicks Send. Ship with `CREATE_DRAFTS: "false"` until first preview email is approved.

#### 9. Resend (Contact Forms & Operator Failure Alerts)
- **Human Actions:**
  1. Create Resend account (Free tier: 3,000 emails/mo, 100 emails/day, up to 3 verified domains). Note: one operator account hits the 3-domain free cap after 3 client domains, so either use a **client-owned Resend account** (recommended, $0/mo per client) or upgrade operator account to Resend Pro ($20/mo, 10 domains, 50k emails/mo).
  2. Add client sending domain (e.g., `mail.<clientdomain.com>` or `<clientdomain.com>`) in `Resend > Domains` -> add DNS DKIM/SPF/DMARC TXT/MX records in Cloudflare DNS -> wait for Verified status.
  3. Without a verified domain, Resend's default `onboarding@resend.dev` sender ONLY delivers to the Resend account owner's email address (blocking client recipient addresses, as observed on `hey-this-is-andrew` for CCC in `CLOUDFLARE.md:173-175`).
  4. Create API key with **Sending access** scoped to the verified domain -> store as `RESEND_API_KEY`; set `RESEND_FROM_EMAIL` (e.g., `Brand Name <noreply@clientdomain.com>`). Always pass `Idempotency-Key` on automated alert emails.

#### 10. Sanity (Optional Remote Image CDN & Studio)
- **Human Actions (only when `imageHost.type === 'sanity'` or heavy media catalog):**
  1. Create Sanity project at `https://manage.sanity.io` (Free plan: $0 forever, 100 GB asset storage, 100 GB/mo bandwidth, 1M CDN req/mo, 20 seats, 2 public datasets). Record `projectId` and `dataset` (`production`) in ONE canonical module (ported from HQ's `src/lib/sanity-project.ts` + `sanity-project.test.mjs`).
  2. Create an **Editor** API token under `Project > API > Tokens` -> store as `SANITY_WRITE_TOKEN` in local `.env` (for Local CMS dev uploads) and GitHub secrets (only if CI uploads assets). Never expose token in client bundles or public config.
  3. Confirm `image: { domains: ['cdn.sanity.io'] }` exists in `astro.config.mjs` (already present in `templates/site-starter/astro.config.mjs:14`).

---

## Section 22: Idempotent Infrastructure Provisioning

### 22.1 Target Per-Creator Infrastructure Topology

Every creator site is deployed as an **isolated unit** inside the monorepo (or exported standalone repo) sharing build tooling and packages, with zero shared runtime secrets or mutable storage across creators.

```mermaid
flowchart TD
  CFG["sites/&lt;slug&gt;/creator.config.ts (Validated Public Config)"]
  PKG["sites/&lt;slug&gt;/package.json (cloudflare block + @andrew/* deps)"]
  WRG["sites/&lt;slug&gt;/wrangler.jsonc (Worker + KV/R2/RateLimit bindings)"]
  GH["GitHub Environment: prod-&lt;slug&gt; (Isolated Secrets)"]

  CFG --> BUILD["pnpm cf build &lt;slug&gt;"]
  PKG --> CI["pnpm cf changed &lt;base&gt; &lt;head&gt; (CI Matrix)"]
  WRG --> PROV["pnpm cf provision &lt;slug&gt; (Idempotent Wrangler Setup)"]
  GH --> DEPLOY["wrangler deploy --secrets-file (Atomic Version + Secrets)"]

  CI --> BUILD
  BUILD --> DEPLOY
  PROV --> DEPLOY

  DEPLOY --> WORKER["Cloudflare Worker: &lt;slug&gt; (Static Assets + Optional SSR)"]
  WORKER --> KV["Isolated KV: &lt;slug&gt;-session / cache"]
  WORKER --> R2["Optional R2 Bucket: &lt;slug&gt;-media"]
  WORKER --> DOMAIN["Custom Domain + Auto SSL + workers.dev"]

  WORKER -. "Service Binding (SITE_WORKER)" .-> BLAST["Optional Worker: &lt;slug&gt;-social-blast + Durable Object"]
  WORKER -. "Service Binding (SITE_WORKER)" .-> KIT["Optional Worker: &lt;slug&gt;-dispatch-kit + Durable Object"]
```

### 22.2 Repeatable Provisioning Specification (`pnpm cf provision <site>`)

Every provisioning action MUST be safe to run repeatedly (first boot, drift repair, or migration) without deleting existing data or triggering unapproved external broadcasts:

1. **Site Worker & Static Assets (and `@astrojs/cloudflare` v14 Pin):**
   - Static-only sites (e.g., `netta-henna-and-feathered-soul`, `reelay`, `venomslab`): `wrangler.jsonc` with `"assets": { "directory": "./dist", "not_found_handling": "404-page" }`, `"preview_urls": true`, and explicit `"html_handling"` (`"drop-trailing-slash"` or `"auto-trailing-slash"` matching Astro's `trailingSlash` config to avoid 307 redirect latency as fixed in `BeUnconventionalHQ/wrangler.jsonc:4-9`).
   - SSR/Hybrid sites (contact form, webhooks, live-status): `@astrojs/cloudflare` enabled when `CF_WORKERS=1`, deploying `dist/server/wrangler.json` merged with `wrangler.jsonc`, plus `version_metadata: { binding: "CF_VERSION_METADATA" }` for cache-version tagging.
   - **Critical Dependency Guard (`b7f40f51`):** Align monorepo Astro/Cloudflare versions with HQ `30bf5551` (`astro: ^7.5.3`, `@astrojs/cloudflare: ^14.4.11`), and **keep `@astrojs/cloudflare` pinned to the `14.x` line**. As HQ commit `b7f40f51` explicitly notes, `@astrojs/cloudflare` v15 replaces `wrangler` with a different deploy tool, which would break `scripts/cloudflare.mjs` (`wrangler deploy --secrets-file` and `wrangler versions upload --preview-alias`) until migrated deliberately.
2. **Isolated Storage Provisioning (KV, Durable Objects, R2):**
   - **KV Namespaces:** One dedicated `SESSION` namespace (`<slug>-session`) per SSR site and optional `<slug>-kv` namespace. Preview environments MUST either bind a dedicated `preview_id` KV namespace (never sharing production subscriber/session KV as `BeUnconventionalHQ/wrangler.jsonc:95-98` currently does) or enforce a runtime `CF_PREVIEW=1` write-block.
   - **Durable Objects (Mandatory for Automation State):** Any site enabling `social-blast` or `dispatch-kit` MUST use SQLite-backed Durable Objects (`new_sqlite_classes: ["BlastState"]` / `["KitDraftState"]`) per creator Worker, NOT KV. As HQ proved (`BeUnconventionalHQ/scripts/social-blast.md:41-43`), KV is eventually consistent and allows overlapping cron + deploy nudges to double-post.
   - **Optional R2 Storage:** For photography/video-heavy creators exceeding Git repo ergonomics (>100 MB media) who do not use Sanity, provision a dedicated `<slug>-media` R2 bucket (`wrangler r2 bucket create <slug>-media`, ignoring `already exists`) with a custom media subdomain (`media.<domain>`) and $0 egress.
3. **Optional Sync Workflows (Multi-Site Safe):**
   - Consolidate per-site sync scripts under workspace scripts (`pnpm --filter <slug> sync:youtube`, `sync:instagram`, `sync:articles`) invoked by parameterized GitHub workflows.
   - **Mandatory Concurrency Rule:** All workflows committing content snapshots to `main` share `concurrency: { group: content-sync-push, cancel-in-progress: false }`, check out `ref: main` inside the job (after queue wait, preventing the 2026-12-02 stale-ref conflict documented in HQ), and run `git pull --rebase --autostash origin main` before `git push`.
   - **Staggered Crons:** Offset schedules by 15 minutes across sources (`:00` YouTube, `:15` Instagram, `:30` Substack/RSS) and register every workflow name in `cloudflare.yml` `workflow_run.workflows`. Secondary enrichments (such as HQ's optional `sync:letterboxd -- --execute` step added in `ac2dafa7`) MUST remain non-fatal (`|| echo "... degraded; stored values stand"`) so an optional external feed never blocks core content publishing.
4. **Optional Automation Workers (`social-blast` & `dispatch-kit`):**
   - Shared engine modules live in `packages/` (`@andrew/social-blast`, `@andrew/dispatch-kit`); each opted-in creator gets thin config directories `sites/<slug>/workers/social-blast/` and `sites/<slug>/workers/dispatch-kit/` with their own `wrangler.jsonc` (`name: "<slug>-social-blast"`, `SITE_URL`, `BRAND_NAME`, `ALERT_EMAIL`, `ALERT_FROM`, `services: [{ binding: "SITE_WORKER", service: "<slug>" }]`).
   - **Safe Provisioning Defaults:** `LIVE_PLATFORMS: ""` and `CREATE_DRAFTS: "false"` on initial provision. First cron run seeds the Durable Object with existing `/dispatch.json` items so back-catalogues are never blasted.
5. **Atomic Secrets Management & Preview Safety:**
   - **Production deploys:** Always upload Worker secrets atomically with the production bundle via `wrangler deploy --secrets-file <tmp-0600-json>` (`scripts/cloudflare.mjs:359-373`), pulling secrets from the site's isolated GitHub Environment (`prod-<slug>`).
   - **Out-of-band rotation:** Use `npx wrangler versions secret put <NAME> --name <worker>` (stages without deploying) followed by `cloudflare.yml` `workflow_dispatch` with `force: true`.
   - **Never** edit secrets in the Cloudflare Dashboard while a preview version is newest, and **never** put production `PUBLIC_TURNSTILE_SITE_KEY` or runtime secrets in local `.env` when running a production deploy.
6. **Timezone-Aware Scheduled Rebuilds (Generalizing HQ Commit `4d4b63db`):**
   - Sites with date-gated promotions, events, or seasonal shelves (`creator.config.ts`: `scheduledRebuild: { enabled: true, timeZone: "America/Los_Angeles" }`) MUST adopt HQ commit `4d4b63db`'s pattern:
     - Schedule **two** UTC crons straddling DST (`5 7 * * *` and `5 8 * * *` for US Pacific; configurable pair per target IANA timezone) and gate execution in CI to `HOUR=$(TZ=$SITE_TZ date +%H); [ "$HOUR" = "00" ]`.
     - Stamp `<meta name="build-date-local" content="YYYY-MM-DD" data-tz="...">` in `@andrew/ui` `ChromeMeta.astro` alongside `<meta name="build-sha">`.
     - Update `scripts/cloudflare.mjs needsDeploy()` so a site with `scheduledRebuild.enabled` returns `needed: true` whenever `liveBuildDate !== todayInSiteTz`, even when `liveSha === headSha` (ensuring quiet days still expire yesterday's events/promos and self-heal missed crons).
7. **Custom Domains & SSL:**
   - Add `"siteUrl": "https://<domain>"` to `sites/<slug>/package.json` `cloudflare` block.
   - Attach domain via `wrangler.jsonc` `routes: [{ pattern: "<domain>", custom_domain: true }]` (declarative, idempotent on `wrangler deploy` once Cloudflare API token has Zone DNS/Workers Routes permission on that zone), eliminating manual Dashboard clicks while automatically issuing Universal SSL.
   - Verify DNS/redirect rules (`www` -> apex or apex -> `www`) and keep `verify` polling `<worker>.<subdomain>.workers.dev` (with an informational non-404 probe on `<siteUrl>`).
8. **Dependency-Aware CI & Deploy Matrix (`pnpm cf changed`):**
   - Fix `scripts/cloudflare.test.mjs` so assertions derive expected site sets dynamically from `allSites()` / `workspaceGraph()` instead of hardcoding 3 site names, while still asserting `NEVER_DEPLOY.has('be-unconventional-hq')` and transitive package resolution.
   - Refactor `.github/workflows/ci.yml` to run `pnpm cf changed <merge-base> HEAD` in a `plan` job and fan out a matrix over affected sites (`astro check`, unit tests, `pnpm cf build`, `@andrew/audit-dist`, and site-scoped Playwright smoke tests), rather than hardcoding `hey-this-is-andrew` and `reelay`.
   - Extend `GLOBAL_PATHS` in `scripts/cloudflare.mjs` to include `scripts/audit-dist*` and `.github/workflows/ci.yml` where relevant for CI planning.
9. **Post-Deploy Smoke Tests & Deterministic Rollbacks:**
   - **Smoke Tests (inside `scripts/cloudflare.mjs verify`):**
     1. Poll `https://<worker>.<subdomain>.workers.dev/?deploy-check=<ts>` (20 attempts x 15s) until `<meta name="build-sha">` equals target SHA (and `<meta name="build-date-local">` >= today when timezone rebuilds are enabled).
     2. Probe `/robots.txt` (assert `Allow: /` and matching `Sitemap:` on prod; assert `Disallow: /` and `X-Robots-Tag: noindex, nofollow` on preview) and `/sitemap.xml` (HTTP 200).
     3. Probe every declared health route (e.g., `/api/contact` GET -> JSON with `configured: true`, `/api/live-status.json` -> valid JSON, `/dispatch.json` -> non-empty items array).
     4. Probe custom domain once: warn on `404` (misbound domain), pass on `200` or `403` (Cloudflare bot protection on datacenter IP).
   - **Rollbacks (<2 minutes, zero guesswork):**
     - **Immediate edge rollback (seconds):** `npx wrangler rollback --name <worker> --message "Rollback to previous healthy version"` (re-routes 100% traffic to prior deployed Worker version immediately).
     - **Git-authoritative rollback (3-5 minutes):** Revert bad commit on `main` (or trigger `Deploy to Cloudflare` via `workflow_dispatch` on last known good commit / with `force: true` if a preview accidentally went live). `cloudflare.yml` rebuilds, stamps SHA, and proves live traffic serves the restored commit.

---

## Section 23: Lightweight Single-Operator Monitoring & Runbooks

### 23.1 Audit of Existing Alerting & Health Infrastructure

| Mechanism | Location | Current Behavior | Assessment |
| :--- | :--- | :--- | :--- |
| **Deploy SHA Verification** | `BeUnconventionalHQ/.github/workflows/deploy.yml` & `hey-this-is-andrew/scripts/cloudflare.mjs` | Polls `workers.dev` 20x15s for `<meta name="build-sha">` (plus `build-date-la` in HQ `4d4b63db`); fails GitHub Action (emailing owner) on mismatch | **Strong.** Port `build-date-local` + health endpoint probes to monorepo. |
| **Substack Watcher Hysteresis & Dedup** | `BeUnconventionalHQ/scripts/substack-watcher.mjs` (`ALERT_AFTER_MS = 3600000`) + `src/lib/automation-notifications.mjs` + `.github/workflows/automation-alert.yml` | Suppresses transient 1-tick failures (waits 1h / 4 ticks at 20m cron), deduplicates alerts by SHA-256 incident ID + Resend `Idempotency-Key` (`hq-watcher-<incidentId>`), and supports fallback to GitHub `automation-alert.yml` | **Gold standard for single-operator signal-to-noise.** Replicate across all scheduled monitors. |
| **Social Blast & Kit Draft Reports** | `BeUnconventionalHQ/social-blast-worker/worker.mjs` (`FATAL_ALERT_EVERY_MS = 6h`) + `dispatch-kit-worker/worker.mjs` + `src/lib/automation-email.mjs` | Sends idempotent Resend owner emails (`Idempotency-Key`) on run activity/failures; rate-caps broken feed fatal alerts to once per 6h; queues unsent emails for next run | **Strong.** Keep per-creator `ALERT_EMAIL` / `ALERT_FROM` vars. |
| **Instagram Token Refresh** | `hey-this-is-andrew/scripts/refresh-instagram-token.mjs` + `.github/workflows/refresh-token.yml` | Runs monthly (`0 0 1 * *`), logs `::error::` and exits 1 if refresh fails or Meta rotates token string | **Fragile:** Depends solely on GitHub Actions email notifications; does not track token age proactively or refresh Threads/Sip the Magic accounts. |
| **GitHub Pages Dual-Deploy Noise** | `hey-this-is-andrew/.github/workflows/deploy.yml` | Runs Playwright E2E on every hourly sync; currently failing 100% of runs (`50007420726` etc.) on 4 stale E2E assertions | **Active alert fatigue:** Real failures are drowned out by 24+ red emails/day. |
| **Unified Fleet Status CLI** | None in either repo (`scripts/site.mjs` only has `review, dev, photos, clean, check`) | Operator must inspect GitHub Actions, `workers.dev`, JSON files, and Resend/Buffer dashboards manually | **Missing.** Needs `pnpm site status`. |

### 23.2 Unified Health Command: `pnpm site status`

Add `status` to `scripts/site.mjs` (`pnpm site status [--site <slug>|all] [--json] [--strict]`) so a single operator can audit the entire creator fleet in under 15 seconds locally or on a daily GitHub Actions schedule.

**Checks Performed Per Site (driven by `creator.config.ts` & `package.json`):**

| Signal Category | Exact Check | Warn Threshold | Fail / Alert Threshold |
| :--- | :--- | :--- | :--- |
| **1. Deploy SHA & Date Drift** | Compare live `https://<worker>.<subd>.workers.dev` `<meta name="build-sha">` (and `<meta name="build-date-local">`) against `origin/main` HEAD (ignoring commits that do not affect `<slug>` via `pnpm cf changed`) | Live behind `main` by <30 min (deploy in flight) | Affected commit >30 min old not live, OR `build-date-local < today` after `00:30` local time |
| **2. Sync Staleness** | Inspect newest timestamp / file mtime / sync metadata in `videos.json`, `articles.json`, `instagram-feed.json`, `social-latest.json` + last conclusion of sync workflows via `gh api` | 1 consecutive sync failure or >2x cadence since last successful run | >=2 consecutive sync failures, or >24h stale on hourly/6h syncs (>48h on daily IG sync) |
| **3. Expiring Credentials / Tokens** | Check `gh secret list` updated timestamps (for 60-day IG tokens & annual CF tokens) + optional dry-run token debug probe (`graph.instagram.com/me`, `api.cloudflare.com/client/v4/user/tokens/verify`) + Threads DO refresh status | Token age >=45 days (IG/Threads) or >=330 days (CF API token) | Token age >=55 days without refresh, or HTTP 401/190 auth error |
| **4. Failed Webhooks, Blasts & Drafts** | Probe `/api/contact` GET (`configured: true`), `/api/youtube-webhook` GET challenge echo, `/dispatch.json` HTTP 200 + fresh item count, and optional signed `--inspect` / status endpoint on `social-blast` & `dispatch-kit` Workers | Degraded single platform in `social-blast` or unverified Resend domain | `/api/contact` returns `configured: false` or 5xx; webhook 5xx; `social-blast` / `dispatch-kit` failing >1h |
| **5. Broken Media & Fallback Debt** | Check existence/non-emptiness of `src/data/instagram-media-todo.md`, verify every `localImage` in `instagram-feed.json` and `article-images.json` exists on disk, and verify zero `cdninstagram.com`/`fbcdn.net` URLs | >=1 photo in `instagram-media-todo.md` or >=1 degraded article image rendition | Missing referenced local image file (breaks build) or hotlinked IG CDN URL detected |
| **6. Cron & CI Health** | Inspect latest run status of `ci.yml`, `cloudflare.yml`, `sync-*.yml`, `refresh-token.yml`, `renew-websub.yml` via GitHub API | Single transient cancelled/failed run recovered on retry | >=2 consecutive failures on any scheduled workflow or `cloudflare.yml` |

### 23.3 High-Signal, Deduplicated Alerting Architecture

A single operator cannot sustain alert fatigue. All automated alerts follow **four strict rules** modeled on HQ's `substack-watcher.mjs` and `automation-email.mjs`:
1. **Hysteresis Before Paging:** Transient network/429 errors never page on tick 1. Require **>=2 consecutive workflow failures** or **>=60 minutes continuous failure** (`ALERT_AFTER_MS = 3600000`) before sending an email. Immediate alerts are reserved strictly for `cloudflare.yml` production deploy failure, Worker storage outages, or auth revocation (HTTP 401/190).
2. **Deterministic Incident Deduplication:** Compute `incidentId = <site>-<check>-<YYYY-MM-DD>-<sha256(normalizedError).slice(0, 8)>` and pass it as Resend's `Idempotency-Key` header. Cap repeat notifications for the same ongoing incident to **once per 6 hours** (or once per 24 hours for staleness warnings), and emit one concise `[RESOLVED]` confirmation only if an alert was previously sent.
3. **Dual Independent Channels:** Primary channel = Resend email to `ALERT_EMAIL` (works even if GitHub Actions is degraded). Fallback channel = GitHub Actions `monitor-fleet.yml` (runs every 6 hours, opens/updates a single deduplicated GitHub Issue labeled `ops-alert` per incident rather than spamming emails on every run, and auto-closes the issue on recovery).
4. **Zero Secret Leakage in Alerts:** Run every error string through `scrub(message, env)` (ported from `BeUnconventionalHQ/social-blast-worker/platforms.mjs`) before logging, emailing, or posting to GitHub Issues.

### 23.4 Operator Recovery Runbooks

#### Runbook A: Production Deploy Stuck or Unmerged Preview Promoted to Production
- **Symptom:** `cloudflare.yml` fails `verify`, or `pnpm site status` reports live `build-sha` mismatch / unexpected branch on production (e.g., after a Cloudflare Dashboard secret edit).
- **Diagnosis:**
  1. Check live stamp: `pnpm cf live-sha <site>` and compare with `git rev-parse origin/main`.
  2. Check Cloudflare Workers Deployments history for `<worker>` to see if a dashboard secret edit promoted a preview version.
- **Recovery:**
  - Immediate rollback (if broken): `npx wrangler rollback --name <worker>`.
  - Authoritative restore of `main`: GitHub Actions -> **Deploy to Cloudflare** -> `Run workflow` -> `site: <site>`, `force: true`.
  - Confirm `pnpm cf verify <site> <main-sha>` exits 0.

#### Runbook B: Sync Workflow Failing or Git Rebase Conflict
- **Symptom:** `Sync YouTube videos`, `Sync Instagram Media`, or `Sync Substack articles` fails with `non-fast-forward` push rejection or upstream HTTP 403/429.
- **Diagnosis:**
  1. Inspect run logs (`gh run view <id> --log-failed`).
  2. If `non-fast-forward`: verify the workflow uses `concurrency: { group: content-sync-push, cancel-in-progress: false }`, checks out `ref: main`, and runs `git pull --rebase --autostash origin main` before `git push`.
  3. If Substack 403/429: test relay endpoint `curl -fsS https://andrew-substack-relay.heythisisandrewb.workers.dev/posts/<pub>` (or `hq-substack-source` for HQ).
- **Recovery:** Re-run failed sync via `workflow_dispatch` (with `execute: false` first to dry-run, then `execute: true`). Confirmed saved JSON snapshots are never wiped on upstream failure.

#### Runbook C: Expired Instagram or Threads 60-Day Token
- **Symptom:** `refresh-token.yml` fails with HTTP 400/190 (`Error validating access token`) or `"Meta returned a new token string"`, or `social-blast` emails `"Threads token refresh failed"`.
- **Recovery (Instagram Login / `hey-this-is-andrew`):**
  1. Generate a fresh 60-day long-lived token in Meta Developer Portal for the affected account (`CCC` or `HEY` or `STM`).
  2. Update the exact GitHub secret (`<ACCOUNT>_INSTAGRAM_ACCESS_TOKEN`) under `Repo > Settings > Secrets > Actions`.
  3. Run `Auto-Refresh Instagram Tokens` and `Sync Instagram Media` via `workflow_dispatch`.
- **Recovery (Threads / `social-blast`):**
  1. Generate a fresh 1-hour token and exchange for a 60-day long-lived token.
  2. Update `THREADS_ACCESS_TOKEN` GitHub secret -> re-run `Deploy social distribution Worker` -> `social-blast` detects the new secret and swaps it into its Durable Object automatically.
  3. Re-post any missed story safely via `node --env-file=.env scripts/trigger-social-blast.mjs --repost <story-url>` (already-posted platforms are skipped).

#### Runbook D: Contact Form Returning 503 / 502 or Failing Delivery
- **Symptom:** `GET /api/contact` returns `{"error":"not_configured","configured":false}` or users report form errors / missing emails.
- **Diagnosis:**
  1. Probe `curl -sS https://<worker>.<subd>.workers.dev/api/contact`.
  2. Check Resend Dashboard -> Logs & Domains (confirm domain DNS SPF/DKIM is `Verified`, check 100/day free cap, and check if `RESEND_FROM_EMAIL` is still defaulting to `onboarding@resend.dev`).
- **Recovery:**
  1. Set/rotate `RESEND_API_KEY` and `RESEND_FROM_EMAIL` in GitHub Environment secrets (never in Cloudflare Dashboard while a preview is newest).
  2. Run `Deploy to Cloudflare` for `<site>` with `force: true` so secrets upload atomically with `--secrets-file`.
  3. Re-probe `GET /api/contact` and verify `"configured": true`.

#### Runbook E: Newsletter Kit Draft Failed or Duplicate Suspected
- **Symptom:** Thursday `dispatch-kit` cron sends failure email or no draft appears in Kit.
- **Diagnosis:** Check `https://<site>/dispatch.json` returns HTTP 200 with valid stories; inspect Resend error email for Kit HTTP 401/422/429.
- **Recovery:**
  1. Fix underlying key/template (`KIT_API_KEY`, `KIT_EMAIL_TEMPLATE_ID`) if needed and redeploy `dispatch-kit-worker`.
  2. Run dry-run first: `WEBSUB_SECRET=... node scripts/trigger-kit-draft.mjs` (prints exact draft preview without touching Kit).
  3. Run live draft creation: `WEBSUB_SECRET=... node scripts/trigger-kit-draft.mjs --execute`. Kit's broadcast list marker (`[hq-dispatch newest=<link>]`) prevents duplicates automatically.

#### Runbook F: Broken Local Media (`instagram-media-todo.md` Non-Empty)
- **Symptom:** `pnpm site status` flags entries in `src/data/instagram-media-todo.md` or missing `public/article-images/*`.
- **Recovery:**
  1. For Instagram: confirm valid token -> trigger `Sync Instagram Media` (downloads fresh signed URLs and converts to WebP). If a Reel uses copyrighted audio (API omits `media_url`), manually commit `<id>.mp4` to `public/reels/` or leave as embed fallback.
  2. For Substack articles: run `pnpm --filter <site> sync:article-images --execute`; originals remain functional while missing renditions retry automatically on the next sync.

---

## Section 27: Commercial Readiness & Verified Costs

### 27.1 Verified Official Provider Pricing & Quotas (Retrieved `2026-12-17`)

All figures below were verified against official vendor documentation and 2025-2026 pricing updates via web search on `2026-12-17` (archived in `evidence/onboarding-ops/pricing-sources.md`). No prices are estimated or invented.

| Provider / Service | Free Tier ($0/mo) | Paid Tier Entry | Key Quotas & Single-Operator Scaling Constraints |
| :--- | :--- | :--- | :--- |
| **Cloudflare Workers** | **$0/mo:** 100k req/day (shared across account), 10 ms CPU/req, 20k static files/version (25 MiB max), 100 Workers/account, 3,000 build min/mo, free custom domains & egress | **Workers Paid: $5/mo** (account base): 10M req/mo ($0.30/M over), 30M CPU ms/mo ($0.02/M over), 30s-5m CPU/req, 100k static files/version, 5,001 Workers, 6,000 build min/mo | **Critical:** Static asset hosting + custom domains are $0. Once a client uses Durable Objects heavily, SSR with >10ms CPU, or >100k req/day across the account, Workers Paid ($5/mo) is required. Spending limits prevent surprise overages. |
| **Cloudflare KV** | **Included in Free:** 100k reads/day, 1k writes/deletes/lists/day, 1 GB stored | **With Workers Paid:** 10M reads/mo ($0.50/M over), 1M writes/mo ($5/M over), 1 GB ($0.50/GB-mo), 1,000 namespaces | Sufficient for Astro `SESSION` and small caches; **never** use for social dedup locks (use Durable Objects). |
| **Cloudflare Durable Objects** | Limited SQLite backend with strict daily caps | **With Workers Paid ($5/mo):** 1M req/mo ($0.15/M over), 400k GB-s duration ($12.50/M GB-s over; idle hibernated = $0), 5 GB-mo SQLite ($0.20/GB-mo) | Powers `social-blast` and `dispatch-kit` workers at near-$0 marginal cost inside the $5/mo account base. |
| **Cloudflare R2** | **$0/mo:** 10 GB-mo Standard storage, 1M Class A ops, 10M Class B ops, **$0 egress** | Standard storage $0.015/GB-mo ($0.0185/GB-mo effective early 2027), Class A $4.50/M, Class B $0.36/M, **$0 egress** | Ideal optional media store for photography/video clients when assets outgrow Git. |
| **Domain Registration (Cloudflare Registrar)** | N/A | **`.com`: $11.17/year** at-cost (registry + ICANN fee, zero markup, free WHOIS privacy & DNSSEC) | Client MUST own domain in their own registrar/Cloudflare account (never hold client domains hostage). |
| **GitHub Actions** | **Public repo:** $0 unlimited standard runners. **Private repo (Free):** $12/mo compute allowance (~2,000 2-core Linux min at $0.006/min), 500 MB storage | **Pro/Team:** $18/mo compute (~3,000 2-core Linux min); overages $0.006/min (2-core Linux x64), $0.005/min (ARM64), $0.002/min (1-core Linux) | **Important scaling math:** Hourly syncs on a private repo consume `24 * 30 = 720` runs/mo (~1 min rounded up per job = 720 min/mo per hourly workflow). Two hourly workflows + deploys on a single private repo easily consume ~1,600-2,000 min/mo! Use 6-hour crons or Cloudflare Workers + WebSub for private client repos. |
| **Resend (Transactional Email)** | **$0/mo:** 3,000 emails/mo, **100 emails/day cap**, up to **3 verified domains** | **Pro: $20/mo** (50k emails/mo, no daily cap, 10 domains; $0.90/1k overage); **$35/mo** (100k/mo) | **3-domain free cap** means each client should have their own free Resend account ($0/mo) rather than stacking >3 client domains on the operator's free account. |
| **Kit (Newsletter)** | **Newsletter Free ($0/mo):** Up to **10,000 subscribers**, unlimited broadcasts, unlimited forms/landing pages, basic API (verified draft creation via v4 API in HQ) | **Creator:** From **$39/mo monthly** ($33/mo or $390/yr annual) for 1k subs; scales by list size (e.g., $139/mo at 10k subs). Unlocks visual automations, sequences, native RSS-to-email | Client-owned billing. Using HQ's `dispatch-kit-worker` lets clients stay on Kit Free ($0/mo) up to 10,000 subscribers while still getting automated weekly HTML drafts. |
| **Buffer (X / Substack / LinkedIn Bridge)** | **Free ($0/mo):** **3 channels**, 1 user, 10 scheduled posts/channel, 1 API key, 8 lifetime connections/network | **Essentials:** **$6/channel/mo** monthly (**$5/channel/mo** annual); **Team:** $12/channel/mo ($10 annual) | Separate free Buffer account per client covers up to 3 bridged channels at $0/mo; adding a 4th channel (e.g., TikTok) costs $20-$24/mo (4 channels on Essentials). |
| **YouTube Data API v3** | **$0/mo:** 10,000 quota units/day per Google Cloud project (`channels/playlistItems/videos.list` = 1 unit; `search.list` = 100 units) | No paid tier (quota extension requires YouTube API Audit) | One Google Cloud project per client prevents cross-client quota exhaustion (especially if live-status `search.list` is enabled). |
| **Meta APIs (Instagram & Threads)** | **$0/mo API:** IG publishing 100 posts/24h, BUC `4,800 * impressions`; Threads 250 posts/24h, BUC 48k calls/24h floor | No official paid API tier (third-party wrappers charge subscriptions) | **Commercial Bottleneck:** Serving external clients from one central Meta App requires Meta Business Verification + App Review. Per-client Meta Apps avoid App Review but add ~1-2h human onboarding per client. |
| **Bluesky (AT Protocol)** | **$0/mo:** 5,000 write pts/hr (`CREATE`=3 pts), 35,000 pts/day, zero App Review | None (100% free) | Lowest-friction social channel to enable for any creator. |
| **Sanity CMS (Optional Media/CMS)** | **Free ($0 forever):** 20 seats, 2 public datasets, 10k docs, 1M CDN req/mo, 250k API req/mo, 100 GB bandwidth, 100 GB assets (hard caps, no surprise bills) | **Growth:** **$15/seat/month** (25k docs + metered overages) | Ideal $0/mo remote image CDN for media-heavy creators when paired with `@andrew/local-cms`. |

#### Realistic Monthly Infrastructure Cost Per Client Site (Client-Owned Free Accounts)
- **Tier 1 / Static Creator Hub (Site + Local CMS + Custom Domain + Contact Form):**
  - Domain (`.com` at Cloudflare Registrar): **$11.17/yr (~$0.93/mo)**
  - Cloudflare Workers Free + Resend Free (client account) + GitHub public/private within allowance: **$0.00/mo**
  - **Total direct infra cost: ~$0.93/mo ($11.17/yr)** (or **~$5.93/mo** if client upgrades Cloudflare to Workers Paid $5/mo).
- **Tier 2 / Synced Creator Hub (+ YouTube/IG/Substack Sync + Sanity Media):**
  - Same base + YouTube API ($0) + Meta IG API ($0) + Sanity Free ($0): **$0.93-$5.93/mo** (note: use 6-hour sync crons on private GitHub repos to stay well inside GitHub Free's ~2,000 Linux min/mo pool).
- **Tier 3 / Full Automation (+ Social Blast + Kit Weekly Drafts):**
  - Cloudflare Workers Paid ($5/mo for reliable Durable Objects + Cron + SSR) + Kit Free ($0 up to 10k subs) + Buffer Free ($0 for <=3 channels) + Resend Free ($0) + Domain ($0.93/mo): **~$5.93/mo** (plus optional Buffer Essentials $5-$6/channel/mo or Kit Creator $33-$39+/mo if client chooses paid tiers).

### 27.2 Audit of Current Commercial Tiers (`client-work.ts`) & Operator Effort Math

`sites/hey-this-is-andrew/src/data/client-work.ts` (merged at `db9e674`) currently publishes three tiers:

| Published Tier (`client-work.ts`) | Published Price | Estimated Operator Build Effort (Current Manual vs Post-Automation) | Estimated Monthly Ops Effort | Commercial & Technical Gaps Observed |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 1: Landing Page** | **$1,000** one-time ($500/$500, 2 weeks, 2 revision rounds) | Current: ~12-18 hrs (custom SVG art, bespoke CSS, intake, wording sign-off, proof screenshots). Post-CLI: ~8-12 hrs. | ~0 hrs (not included; $75/change round) | Copy says **"Cloudflare Pages launch"** (`client-work.ts:36`) instead of Cloudflare Workers. High custom-SVG effort can compress effective hourly rate (~$55-$85/hr) unless starter art/tokens are reusable. |
| **Tier 2: Full Site Build** | **$4,500** one-time ($2,250/$2,250, 4-6 weeks, 6 pages, monorepo) | Current: ~30-45 hrs. Post-CLI (`creator.config.ts`, `pnpm new-site`, shared audit): ~20-30 hrs. | ~0-0.5 hrs (no ongoing content included) | Copy says **"Cloudflare Pages launch"** (`client-work.ts:55`). Strongest margin tier (~$150-$225/hr post-tooling) if scope stays bounded to shared `@andrew/ui` blocks + Local CMS. |
| **Tier 3: Full Infrastructure Build** | **$7,000** one-time + **$900/mo** retainer (6-8 weeks; includes 4 blasts/mo, 2 newsletters/mo, monthly analytics report, 2h changes/mo) | Current: ~60-90+ hrs (manual Meta/Kit/Buffer/Worker cloning, custom email HTML, social templates). Post-CLI: ~35-50 hrs. | ~6-10 hrs/mo (retainer editorial/blasts/reports + token & API babysitting) | **Highest operational risk for a solo operator:** Meta OAuth/App Review friction, 60-day token rotation, Kit template maintenance, and guaranteed monthly content deliverables create recurring support obligations that do not scale past ~3-5 concurrent retainer clients without dedicated ops tooling (`pnpm site status` + per-client isolated Workers). |

### 27.3 Client Ownership vs Managed Hosting & Offboarding Plan

| Resource | Recommended Model: **Client-Owned (Default for Tiers 1-3)** | Alternative Model: **Operator-Managed (Retainer Add-On)** |
| :--- | :--- | :--- |
| **Domain & Registrar** | **Always client-owned** (Cloudflare Registrar or client's registrar). Operator receives scoped DNS/Cloudflare member access only. | Still client-owned; never register client domains under Andrew's personal registrar account. |
| **Cloudflare Account** | Client creates Cloudflare account ($0 or $5/mo), invites operator as Administrator/Workers Editor, provides scoped `CLOUDFLARE_API_TOKEN`. | Site deployed as isolated Worker in operator's Cloudflare account; clear transfer path documented below. |
| **Source Code (GitHub)** | Built using shared `@andrew/*` packages in monorepo during delivery, OR exported into a standalone client-owned GitHub repo upon final payment (inlining `@andrew/tokens` + `@andrew/ui` snapshot). | Lives in `sites/<slug>/` inside operator monorepo with per-site GitHub Environment `prod-<slug>`. |
| **Email / Newsletter / Social (Resend, Kit, Meta, Buffer, Sanity)** | **Always client-owned accounts** (avoids Resend 3-domain free cap, avoids Meta App Review for multi-client apps, protects client subscriber lists). | Operator holds scoped API keys inside `prod-<slug>` GitHub Environment only for the duration of active retainer. |

#### Clean Offboarding Checklist (Zero Hostage Assets, Zero Secret Residue)
1. **Code & Content Export:** Export `sites/<slug>/` plus vendored copies of used `@andrew/tokens`, `@andrew/ui`, and `@andrew/local-cms` into a clean standalone client GitHub repo with working `pnpm build` and `wrangler.jsonc`.
2. **Asset & Data Handoff:** Confirm client owns all `src/assets/**`, `public/**`, `src/data/*.json`, Sanity project (if used), R2 bucket contents, and Kit subscriber CSV backup.
3. **DNS & Worker Cutover:** Deploy exported repo to client's own Cloudflare account -> verify `<meta name="build-sha">` on client's `workers.dev` -> switch Custom Domain to client's Worker -> confirm HTTP 200 and SSL.
4. **Secret Revocation & Deletion:** Delete `prod-<slug>` GitHub Environment and all `<SLUG>_*` repository secrets; revoke operator API tokens in client's Cloudflare, Resend, Kit, Meta, Buffer, and Sanity dashboards.
5. **Decommission Monorepo Resources:** Delete operator-side Worker (`npx wrangler delete --name <slug>`), delete any optional `<slug>-social-blast` / `<slug>-dispatch-kit` Workers, delete isolated KV namespaces (`<slug>-session`) and R2 buckets, and remove/archive `sites/<slug>/` from `main` in a dedicated offboarding commit.

### 27.4 Minimum Viable Creator Website Offering (MVCWO)

Before selling Tier 3 automation retainers broadly, standardize on a **Minimum Viable Creator Website Offering (MVCWO)** that a single operator can reliably ship in **1-2 weeks** and maintain in **<15 minutes/month per client**:

1. **Core Deliverable (Included by Default):**
   - Scaffolded Astro site via `pnpm new-site <slug>` built on `@andrew/tokens` + `@andrew/ui` + `@andrew/local-cms` (zero React/Tailwind/Sanity bloat unless explicitly opted in).
   - Validated `creator.config.ts` driving dark/light theme tokens, logos, navigation, SEO/OG/JSON-LD, sitemap, `robots.txt`, and `404.astro`.
   - Protected high-craft presentation blocks (`BrandAccordion`, `PhotoElevator`, responsive galleries, structured About/Links/Press/Work-With-Me sections).
   - Isolated Cloudflare Worker deployment (`scripts/cloudflare.mjs`) with automatic PR preview URLs, build-SHA verification, custom domain + SSL, and clean static asset performance.
   - Optional SSR `/api/contact` form protected by Cloudflare Turnstile + Workers Rate Limiting (`FORM_RATE_LIMITER`) routed through the client's verified Resend domain.
2. **Phase-1 Low-Friction Add-Ons (Safe for Solo Operator Today):**
   - **YouTube Long-Form Sync** (public `UULF` Atom feed or client-owned YouTube Data API v3 key; zero OAuth expiry).
   - **Substack / RSS Article Sync** (`@andrew/content-pipeline` + shared `andrew-substack-relay` Worker; zero OAuth expiry).
   - **Sanity Free Image Hosting** (`@andrew/local-cms` `imageHost: 'sanity'`, client-owned project).
   - **Newsletter Signup Capture** (client-owned Kit Free account up to 10k subscribers, form embed or server action with double opt-in).
3. **Explicitly Deferred Until Tooling Hardened (Do Not Promise at Low Fixed Price):**
   - Multi-client Instagram/Threads OAuth management from a single operator Meta App (blocked by Meta Business Verification + App Review and 60-day token churn; only offer via client-owned Meta App under Tier 3 retainer).
   - Automated multi-platform social posting (`social-blast`) and weekly Kit draft pipelines (`dispatch-kit`) until packaged as parameterized monorepo engines with `pnpm site status` monitoring and client-owned API accounts.
   - Multi-tenant SaaS admin dashboard (unnecessary operational complexity; Git + `@andrew/local-cms` + per-creator Workers remain dramatically cheaper, safer, and faster for 1-20 creator sites).

---

## Cross-References to Findings

Every concrete defect and hardening requirement identified in this document is formally cataloged with all 17 required fields in `docs/audits/creator-platform/evidence/findings-slices/agent-f-findings.md`:
- **Onboarding & Commercial Readiness:** `ONBOARDING-001`, `ONBOARDING-002`, `ONBOARDING-003`, `ONBOARDING-004`
- **Deployment & Infrastructure Provisioning:** `DEPLOY-001`, `DEPLOY-002`, `DEPLOY-003`, `DEPLOY-004`, `DEPLOY-005`
- **Monitoring & Alerting:** `MONITORING-001`, `MONITORING-002`
