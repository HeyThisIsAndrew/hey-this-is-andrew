# Evidence: Verified Official Provider Pricing & Quotas
Retrieved via `search_web` on 2026-12-17. Only verified figures are recorded here.

## 1. Cloudflare Workers, KV, Durable Objects, R2, Registrar
- **Workers Free ($0/mo):** 100,000 requests/day (shared across account Workers); 10 ms CPU time/invocation (hard cap); free static asset storage (up to 20,000 files/version, 25 MiB max/file); up to 100 Workers/account; 3,000 build minutes/month; free `*.workers.dev` subdomain; free custom domain mapping (no extra platform fee).
- **Workers Paid ($5/mo minimum base):** 10M requests/month included ($0.30/million overage); 30M CPU ms/month included ($0.02/million CPU ms overage); up to 30s default CPU/invocation (configurable to 5m, 15m cron); free egress/bandwidth; up to 100,000 static files/version; up to 5,001 Workers/account; 6,000 build minutes/month included ($0.005/min overage, 6 concurrent builds); supports spending limits.
- **Workers KV:**
  - Free: 100,000 reads/day, 1,000 writes/deletes/lists/day, 1 GB stored.
  - Paid: 10M reads/mo included ($0.50/million overage), 1M writes/deletes/lists/mo included ($5.00/million overage), 1 GB included ($0.50/GB-month), 1,000 namespaces included ($0.10/namespace/mo).
- **Durable Objects:** Available on Free (limited SQLite backend, strict daily caps) and Paid: 1M requests/mo included ($0.15/million), 400,000 GB-s compute duration included ($12.50/million GB-s; idle hibernated DOs not billed duration), 5 GB-months SQLite storage included ($0.20/GB-mo).
- **Cloudflare R2:**
  - Free tier (Standard): 10 GB-month storage/mo, 1M Class A ops/mo, 10M Class B ops/mo, $0 egress.
  - Paid Standard: $0.015/GB-month (scheduled shift to $0.0185/GB-month effective early 2027), Class A $4.50/million, Class B $0.36/million, deletes free, $0 egress.
- **Cloudflare Registrar:** At-cost wholesale registry fee + ICANN fee, zero markup, free WHOIS privacy/DNSSEC. `.com` domain: $11.17/year (increased from ~$10.44-$10.46/yr after Verisign wholesale increase from $10.26 to $10.97 + ICANN fee). Requires Cloudflare nameservers.

## 2. GitHub Actions
- **Public repositories:** Standard GitHub-hosted runners free (unlimited). Larger runners billed even on public repos.
- **Private repositories (dollar-pool compute allowance):**
  - Free plan: $12/month compute (~2,000 2-core Linux min at $0.006/min), 500 MB storage.
  - Pro plan: $18/month compute (~3,000 2-core Linux min), 1 GB storage.
  - Team plan: $18/month compute (~3,000 2-core Linux min), 2 GB storage.
  - Enterprise Cloud: $300/month (~50,000 min), 50 GB storage.
- **Per-minute runner rates (private repos, rounded up per job to whole minute):**
  - Linux 1-core: $0.002/min; Linux 2-core x64: $0.006/min; Linux 2-core ARM64: $0.005/min; Windows 2-core: $0.010/min; macOS 3/4-core: $0.062/min.
- **Artifacts/Packages storage overage:** $0.25/GB-month; **Cache overage** (above 10 GB/repo): $0.07/GB-month.

## 3. Resend (Transactional Email)
- **Free ($0/mo):** 3,000 emails/month, 100 emails/day hard cap (resets 00:00 UTC), up to 3 verified domains, 30-day data retention, no pay-as-you-go overages.
- **Pro ($20/mo for 50,000 emails/mo; $35/mo for 100,000/mo):** No daily cap, up to 10 domains, pay-as-you-go overage $0.90 per 1,000 emails.
- **Scale ($90/mo+):** Starts at 100k/mo and 1,000 domains.
- Note: Each recipient (To/CC/BCC) counts as 1 email.

## 4. Kit (formerly ConvertKit)
- **Newsletter Free ($0/mo):** Up to 10,000 subscribers, unlimited broadcasts, unlimited landing pages/forms, basic tagging/segmentation, Kit Commerce (3.5% + $0.30/sale). No visual automations, no multi-email sequences, no native third-party automation/RSS-to-email triggers (BeUnconventionalHQ verified v4 API draft creation works via `dispatch-kit-worker` / `kit-spike.mjs` on Free plan, whereas Kit's native RSS-to-email requires Creator plan).
- **Creator Plan:** Starts at $39/month billed monthly ($33/mo or $390/yr billed annually) for up to 1,000 subscribers; scales by subscriber count (e.g., $139/mo at 10,000 subscribers on monthly billing). Unlocks visual automations, sequences, RSS-to-email, full integrations, removes Kit branding, 2 team users.
- **Pro Plan:** Starts at $79/month monthly ($66/mo annual; $189/mo at 10,000 subscribers).

## 5. Buffer
- **Free ($0/mo):** Up to 3 social channels, 1 user, max 10 scheduled posts per channel at a time, 30-day insights, lifetime cap of 8 connections per network, 1 API key.
- **Essentials:** $6/channel/month billed monthly ($5/channel/month or $60/channel/year billed annually), unlimited scheduled posts, 1 user, 3 API keys. Volume discounts start at channel 11+.
- **Team:** $12/channel/month billed monthly ($10/channel/month annual), unlimited users, approval workflows, 5 API keys.

## 6. YouTube Data API v3
- **Cost:** Free ($0 per call).
- **Default Quota:** 10,000 units/day per Google Cloud project (resets midnight PT).
- **Unit costs:** `channels.list`, `playlistItems.list`, `videos.list`, `playlists.list` = 1 unit/call; `search.list` = 100 units/call (used by HQ live-status); `thumbnails.set` = 50 units; `videos.insert` = dedicated bucket of 100 calls/day (1 unit/call). Exceeding returns HTTP 403 `quotaExceeded`.

## 7. Meta APIs (Instagram Graph API & Threads API)
- **Cost:** Free ($0 per call) via official Meta APIs.
- **Instagram Graph API limits:**
  - General Business Use Case (BUC) limit: `4,800 * (Account Impressions in last 24h)` calls/24h (dormant/zero-impression accounts can face tight limits).
  - Content Publishing limit: 100 API-published posts per rolling 24h period (`GET /{ig-user-id}/content_publishing_limit`).
  - App-level rate limit: ~`200 * DAU` calls/hour.
  - Long-lived token validity: 60 days (requires periodic refresh).
  - Multi-client constraint: Development/Standard Access only works for accounts owned/operated by the app owner/business; serving external unrelated client IG/Threads accounts requires Meta App Review + Business Verification.
- **Threads API limits:**
  - BUC general calls: `4,800 * impressions` per rolling 24h with minimum impression floor of 10 (= **48,000 calls/24h floor**).
  - Publishing caps: 250 posts/24h, 1,000 replies/24h, 100 deletions/24h (`GET /{threads-user-id}/threads_publishing_limit`).
  - Token validity: 60 days (must be >24h old before first refresh).

## 8. Bluesky (AT Protocol)
- **Cost:** 100% free, no App Review, no developer portal queue.
- **Rate limits:** Repo writes 5,000 points/hr and 35,000 points/day (`CREATE` = 3 pts -> ~1,666 creates/hr, `UPDATE` = 2 pts, `DELETE` = 1 pt); 3,000 general requests/5 min per IP; `createSession` 30/5 min and 300/day per handle.

## 9. Sanity CMS
- **Free ($0 forever):** Up to 20 seats, 2 public datasets, 10,000 documents, 1,000,000 API CDN requests/mo, 250,000 non-CDN API requests/mo, 100 GB bandwidth/mo, 100 GB assets stored. Hard caps (no automatic overage charges).
- **Growth ($15/seat/month):** 25,000 documents, same base traffic/storage with metered overages ($1/250k CDN reqs, $1/25k API reqs, $0.30/GB bandwidth, $0.50/GB assets).
