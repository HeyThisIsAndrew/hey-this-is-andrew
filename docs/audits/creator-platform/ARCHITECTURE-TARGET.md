# Target Architecture: Creator Website Platform

**Audit Date:** 2026-12-23
**Scope:** Target shared package topology, versioned Creator Configuration Contract, 4-architecture trade-off evaluation, Reelay Integration Boundary, and Phase 3 A2 UI component export/prop contracts (`BeUnconventionalHQ` `30bf5551` PRs #322-#327 + monorepo `7f9b5919`).
**Companion Document:** [CAPABILITY-REUSE-MATRIX.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/CAPABILITY-REUSE-MATRIX.md)
**Evidence Index:** [workspace-inventory.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/architecture/workspace-inventory.md)

---

## 1. Smallest Sensible Shared Package Architecture

Rather than fracturing the repository into dozens of micro-packages or building a heavyweight framework, the target architecture preserves the **four existing workspace packages** and adds only **two narrowly scoped opt-in packages** (`@andrew/site-config` and `@andrew/automation`), keeping the total workspace package count at **six** with a strict, acyclic dependency graph (DAG).

### 1.1 Package Inventory & Ownership Rules

| Package | Role | Runtime Surface | Allowed Dependencies | Forbidden Contents |
| :--- | :--- | :--- | :--- | :--- |
| **`@andrew/tokens`** *(existing)* | Base dark monochrome design tokens, typography scales, spacing, control sizing (`--ui-u`, `--acc-u`), and neutral focus/selection rules. | Pure CSS | None | Site-specific brand themes (`venomslab.css`, `hq-red.css` move to site `theme.css` or an explicit optional preset directory). |
| **`@andrew/site-config`** *(new, lightweight)* | Versioned TypeScript + Zod (`astro/zod`) Creator Configuration Contract (`CreatorSiteConfigV1`), secret-leak validator, and helper to derive Astro/Wrangler/SEO/nav defaults. | Pure TS/ESM (build + edge + CLI safe) | `zod` (via peer or lightweight dep) | Any creator name, domain, email, account ID, Worker subdomain, or secret value. |
| **`@andrew/ui`** *(existing, cleaned)* | Pure Astro + scoped CSS + vanilla TS shared UI blocks (`Nav`, `Footer`, `ChromeMeta`, `BrandAccordion`, `PhotoElevator`, `CommandPalette`, `VideoCard`, `ShortsOverlay`, `CinematicPlayMark`, `ArticleReader`, `MagazineSpread`, `TableOfContents`, `SubstackGallery`, `QrDialog`, `RouteTransitions`, `Disclosure`, `ExpandSection`, `PageNav`, `SectionHeader`, `FlipCard`, `FilterTabs`, `SpotlightBar`, `BannerRotator`, `QuoteBand`, `NewTag`) plus embed/scroll helpers (`youtube-start.ts`, `inline-player.ts`, `embed-pause.ts`, `scroll-lock.ts`, `page-scope.ts`, `search-rank.ts`). | Astro + client vanilla TS (tree-shaken by subpath import) | `@andrew/tokens`, `@andrew/site-config` (types only), `qrcode` (only when `QrDialog` is imported), `astro` peer (`^7.5.3`) | React, Tailwind, Sanity, GSAP/Three, site-specific brand components (`venomslab/*` moves to `sites/venomslab`), hardcoded brand assets (`logo-mark.webp`), hardcoded CCC/HQ copy or timezones. |
| **`@andrew/local-cms`** *(existing, dev-only)* | Config-driven dev-only JSON editor at `/local-cms` + atomic pretty-print `store.mjs` + zero-SDK `sanity.mjs` CDN URL/upload helper + promotion validator. | Dev server only (`command === 'dev'`); zero production bundle | `astro` peer | React, Sanity npm SDK, production routes. |
| **`@andrew/content-pipeline`** *(existing, extended)* | Browser/SSR-safe barrel (`src/index.ts`: `createArticleStore`, `editorial-text`, `seo-meta`, `events` calendar-date helpers, `promotion` lifecycle, `dispatch-feed` contract, `cross-site` reader) strictly separated from Node CLI sync engines (`bin/sync-substack`, `bin/sync-youtube`, `bin/sync-instagram`, `bin/sync-article-images`, `bin/merge-sync-json`). | Dual: pure TS runtime exports vs Node CLI (`sharp`, `sanitize-html`, `fast-xml-parser`) | `@andrew/site-config`, `fast-xml-parser`, `sanitize-html`, `sharp` (CLI only) | Hardcoded publication URLs (`thisiscoffeetalk`), hardcoded YouTube channel IDs, hardcoded Instagram token names, hardcoded `America/Los_Angeles` without config override. |
| **`@andrew/automation`** *(new, opt-in edge/server)* | Opt-in Cloudflare Workers & Astro server handlers: (1) `./server/contact` (Resend + Turnstile + Rate Limiter), (2) `./server/youtube-webhook` (constant-time HMAC-SHA1 WebSub), (3) `./server/newsletter` (Kit v4 + signed prefs tokens + Astro Actions), (4) `./server/security` (`human-cookie`, `form-rate-limit`, `automation-auth`, `automation-email`, `preview-origin`), (5) `./server/mcp` (optional WebMCP/HTTP MCP), (6) `./workers/social-blast`, `./workers/dispatch-kit`, `./workers/substack-relay`, `./workers/markdown-for-agents`. | Opt-in per site / per standalone Worker | `@andrew/site-config`, `@andrew/content-pipeline` (types/feed contract only) | Enabled-by-default outbound posting, hardcoded domains/emails/account IDs, shared multi-creator KV/DO namespaces. |

### 1.2 Dependency Graph (Strict DAG, Zero Circular Dependencies)

```mermaid
flowchart TD
    Tokens["@andrew/tokens (Pure CSS)"]
    Config["@andrew/site-config (Zod v1 Schema)"]
    UI["@andrew/ui (Pure Astro + Vanilla TS)"]
    LocalCMS["@andrew/local-cms (Dev-Only JSON Editor)"]
    Pipeline["@andrew/content-pipeline (Substack/YT/IG + Lifecycle)"]
    Auto["@andrew/automation (Opt-In Server & Worker Engines)"]

    UI --> Tokens
    UI --> Config
    Pipeline --> Config
    Auto --> Config
    Auto --> Pipeline

    Starter["templates/site-starter (Static Astro)"]
    Netta["sites/netta-henna-and-feathered-soul (Static Astro)"]
    Reelay["sites/reelay (Static Astro Marketing Site)"]
    Venom["sites/venomslab (Static Astro + Site-Local Three/GSAP)"]
    HTIA["sites/hey-this-is-andrew (Astro + CF Worker Contact/Sync)"]
    HQ["sites/be-unconventional-hq (Astro + CF Workers + Optional React/Sanity Dev)"]

    Starter --> Tokens
    Starter --> UI
    Starter --> Config
    Starter -. "devDependency" .-> LocalCMS

    Netta --> Tokens
    Netta --> UI
    Netta --> Config
    Netta -. "devDependency" .-> LocalCMS

    Reelay --> Tokens
    Reelay --> UI

    Venom --> Tokens
    Venom --> UI
    Venom -. "devDependency" .-> LocalCMS

    HTIA --> Tokens
    HTIA --> UI
    HTIA --> Config
    HTIA --> Pipeline
    HTIA --> Auto
    HTIA -. "devDependency" .-> LocalCMS

    HQ --> Tokens
    HQ --> UI
    HQ --> Config
    HQ --> Pipeline
    HQ --> Auto
    HQ -. "devDependency" .-> LocalCMS
```

### 1.3 Invariants Enforced by CI

1. **Zero Circular Dependencies:** Package imports flow strictly downward (`sites/*` -> `@andrew/automation` -> `@andrew/content-pipeline` -> `@andrew/site-config`; `@andrew/ui` -> `@andrew/tokens`). Packages never import from `sites/*`.
2. **Zero Hardcoded Creator Identifiers in `packages/`:** Automated CI lint test greps `packages/` for creator/brand literals (`heythisisandrewb`, `beunconventionalhq`, `thisiscoffeetalk`, `venomslab`, `capturecreatecaffeinate`, personal Gmail addresses, hardcoded Cloudflare account IDs).
3. **Zero Heavy Transitive Deps on Simple Sites:** `pnpm --filter site-starter list --depth 5` and `sites/netta-henna-and-feathered-soul` assert zero occurrences of `react`, `tailwindcss`, `sanity`, `@sanity/*`, `three`, `gsap`, or `puppeteer`.
4. **Dependency-Aware Selective Builds (`pnpm cf changed`):** Moving `venomslab/*` out of `@andrew/ui` ensures Venomslab edits only rebuild `venomslab`, while `packages/automation` edits only rebuild sites that declare `@andrew/automation`.

---

## 2. Versioned Creator Configuration Contract (`CreatorSiteConfigV1`)

Every site managed by the platform declares a single public, version-controlled `site.config.ts` validated at build time and CLI time by `@andrew/site-config`.

### 2.1 Public Config vs. Secrets Boundary

| Data Class | Where It Lives | Committed to Git? | Example Fields |
| :--- | :--- | :--- | :--- |
| **Public Site Config** | `sites/<slug>/site.config.ts` (validated by `CreatorSiteConfigV1Schema`) | **Yes** | Creator name, brand tagline, domain, `workersSubdomain`, `workerName`, `routes`, `timezone`, public `gtmId`, public `turnstileSiteKey`, public Sanity `projectId`/`dataset`, Kit `formId`/`templateId`, Buffer channel IDs, contact route keys & public email destinations, banned words, module feature flags. |
| **Secret Reference Names** | `site.config.ts` -> `deployment.secretRefs` (names only!) | **Yes (names only)** | `resendApiKeyEnv: "RESEND_API_KEY"`, `youtubeApiKeyEnv: "YOUTUBE_API_KEY"`, `instagramTokenEnv: "STM_INSTAGRAM_ACCESS_TOKEN"`. |
| **Secret Values** | GitHub Actions Repository/Environment Secrets -> uploaded via `wrangler deploy --secrets-file` (or local `.env` ignored by `.gitignore`) | **NEVER** | `RESEND_API_KEY`, `CLOUDFLARE_API_TOKEN`, `TURNSTILE_SECRET_KEY`, `TURNSTILE_COOKIE_SECRET`, `NEWSLETTER_LINK_SECRET`, `WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`, `KIT_API_KEY`, `BLUESKY_APP_PASSWORD`, `THREADS_ACCESS_TOKEN`, `FB_PAGE_ACCESS_TOKEN`, `IG_ACCESS_TOKEN`, `BUFFER_API_KEY`, `SANITY_WRITE_TOKEN`. |

### 2.2 TypeScript + Zod Validation Schema (`packages/site-config/src/schema.ts`)

```ts
import { z } from 'astro/zod';

/** Reject strings that look like embedded API keys, tokens, or passwords. */
const SECRET_VALUE_PATTERN =
  /^(re_[A-Za-z0-9_]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk_[A-Za-z0-9]{16,}|EAAG[A-Za-z0-9]{20,}|IGQV[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,})$/;

const EnvVarName = z
  .string()
  .regex(/^[A-Z][A-Z0-9_]{2,63}$/, 'Must be an uppercase ENV_VAR_NAME reference, never a secret value');

const SafePublicString = z
  .string()
  .refine((v) => !SECRET_VALUE_PATTERN.test(v.trim()), 'Secret token detected in public config');

const LogoSpec = z.object({
  src: z.string().min(1),
  darkSrc: z.string().min(1).optional(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: SafePublicString.min(1),
});

export const CreatorSiteConfigV1Schema = z
  .object({
    schemaVersion: z.literal(1),

    // 1. Creator & Brand Identity
    identity: z.object({
      creatorId: z.string().regex(/^[a-z0-9-]{2,40}$/),
      brandId: z.string().regex(/^[a-z0-9-]{2,40}$/),
      name: SafePublicString.min(1).max(80),
      shortName: SafePublicString.min(1).max(32).optional(),
      tagline: SafePublicString.min(1).max(160),
      description: SafePublicString.min(20).max(320),
      legalEntity: SafePublicString.optional(),
      copyright: SafePublicString.min(1),
      timezone: z.string().min(3).default('America/Los_Angeles'),
      locale: z.string().default('en-US'),
    }),

    // 2. Logos & Marks
    logos: z.object({
      header: LogoSpec,
      footer: LogoSpec.optional(),
      mark: LogoSpec.optional(),
      faviconSvg: z.string().default('/favicon.svg'),
      ogDefaultImage: z.string().default('/og-image.png'),
    }),

    // 3. Typography
    typography: z.object({
      display: z.string().min(1),
      story: z.string().optional(),
      body: z.string().min(1),
      mono: z.string().min(1),
      provider: z.enum(['local-astro-fonts', 'fontsource', 'google-fonts', 'system']).default('local-astro-fonts'),
    }),

    // 4. Colors & Theme Tokens
    theme: z.object({
      basePreset: z.enum(['dark-monochrome', 'light-editorial', 'custom']).default('dark-monochrome'),
      colorScheme: z.enum(['dark', 'light', 'light-dark']).default('dark'),
      chromeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#000000'),
      lightChromeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#b2b2b2'),
      accentTextHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#ededed'),
      panelAccents: z.record(z.string(), z.string().regex(/^#[0-9a-fA-F]{6}$/)).default({}),
    }),

    // 5. Explicit Opt-In Modules (prevents unused JS/React/Sanity/Workers)
    modules: z.object({
      brandAccordion: z.boolean().default(false),
      photoElevator: z.boolean().default(false),
      articles: z.boolean().default(false),
      videos: z.boolean().default(false),
      events: z.boolean().default(false),
      fyc: z.boolean().default(false),
      search: z.object({
        enabled: z.boolean().default(false),
        endpoint: z.string().default('/api/search.json'),
        placeholder: SafePublicString.default('Search'),
        emptyHint: SafePublicString.default('Try another keyword.'),
        defaultBuckets: z.array(z.string()).default(['article', 'video', 'page']),
      }).default({ enabled: false }),
      agentMcp: z.object({
        enabled: z.boolean().default(false),
        toolPrefix: z.string().regex(/^[a-z0-9_]+$/).optional(),
      }).default({ enabled: false }),
      markdownForAgents: z.boolean().default(false),
    }),

    // 6. Public Social Profiles (display links only; no posting credentials)
    socialProfiles: z.array(
      z.object({
        platform: z.enum([
          'youtube', 'instagram', 'tiktok', 'bluesky', 'threads',
          'facebook', 'x', 'linkedin', 'substack', 'github', 'website', 'linktree',
        ]),
        label: SafePublicString.min(1),
        handle: SafePublicString.optional(),
        url: z.string().url(),
      }),
    ).default([]),

    // 7. Domain & Routing
    domain: z.object({
      primaryOrigin: z.string().url(),
      basePath: z.string().startsWith('/').default('/'),
      trailingSlash: z.enum(['always', 'never', 'ignore']).default('ignore'),
      workersSubdomain: z.string().regex(/^[a-z0-9-]+$/),
      customDomain: z.string().optional(),
      previewSmokeRoutes: z.array(z.string().startsWith('/')).default(['/', '/robots.txt']),
      redirects: z.record(z.string().startsWith('/'), z.string()).default({}),
    }),

    // 8. Contact Routing (strict allowlist of recipients, never open relay)
    contact: z.object({
      enabled: z.boolean().default(false),
      mode: z.enum(['none', 'mailto', 'sms', 'resend-api', 'formspree']).default('none'),
      turnstileSiteKey: SafePublicString.optional(),
      rateLimit: z.object({
        limit: z.number().int().positive().default(5),
        periodSeconds: z.union([z.literal(10), z.literal(60)]).default(60),
      }).default({ limit: 5, periodSeconds: 60 }),
      defaultRouteKey: z.string().default('general'),
      routes: z.array(
        z.object({
          key: z.string().regex(/^[a-z0-9-]+$/),
          label: SafePublicString.min(1),
          recipientEmail: z.string().email().optional(),
          defaultSubject: SafePublicString.min(1),
          fromDisplayName: SafePublicString.optional(),
        }),
      ).default([]),
      secretRefs: z.object({
        resendApiKeyEnv: EnvVarName.optional(),
        resendFromEmailEnv: EnvVarName.optional(),
        turnstileSecretEnv: EnvVarName.optional(),
        turnstileCookieSecretEnv: EnvVarName.optional(),
      }).default({}),
    }).default({ enabled: false, mode: 'none' }),

    // 9. Content Sources (strictly scoped by creatorId + brandId)
    contentSources: z.object({
      youtube: z.array(
        z.object({
          sourceKey: z.string().regex(/^[a-z0-9-]+$/),
          brandId: z.string().regex(/^[a-z0-9-]+$/),
          channelId: z.string().regex(/^UC[A-Za-z0-9_-]{20,}$/),
          mode: z.enum(['api-v3', 'atom-longform']).default('api-v3'),
          includeShorts: z.boolean().default(false),
          includeLive: z.boolean().default(false),
          websubEnabled: z.boolean().default(false),
          outputFile: z.string().endsWith('.json'),
          apiKeyEnv: EnvVarName.optional(),
          websubSecretEnv: EnvVarName.optional(),
        }),
      ).default([]),
      substack: z.array(
        z.object({
          sourceKey: z.string().regex(/^[a-z0-9-]+$/),
          brandId: z.string().regex(/^[a-z0-9-]+$/),
          handle: z.string().regex(/^[a-z0-9-]+$/),
          publicationUrl: z.string().url(),
          outputFile: z.string().endsWith('.json'),
          imageManifestFile: z.string().endsWith('.json'),
          mediaDir: z.string().min(1),
          publicMediaPath: z.string().startsWith('/'),
          relayUrl: z.string().url().optional(),
        }),
      ).default([]),
      instagram: z.array(
        z.object({
          sourceKey: z.string().regex(/^[a-z0-9-]+$/),
          brandId: z.string().regex(/^[a-z0-9-]+$/),
          handle: z.string().min(1).optional(),
          graphHost: z.enum(['graph.facebook.com', 'graph.instagram.com']).default('graph.instagram.com'),
          outputFile: z.string().endsWith('.json'),
          mediaOutputDir: z.string().min(1),
          storageMode: z.enum(['src-assets', 'public-manifest']).default('src-assets'),
          accessTokenEnv: EnvVarName,
          userIdEnv: EnvVarName.optional(),
        }),
      ).default([]),
      crossSiteFeeds: z.array(
        z.object({
          brandId: z.string().regex(/^[a-z0-9-]+$/),
          endpointUrl: z.string().url(),
          fallbackSeedFile: z.string().endsWith('.json').optional(),
          maxItems: z.number().int().min(1).max(10).default(2),
        }),
      ).default([]),
    }).default({}),

    // 10. Outbound Publishing Destinations & Guardrails (OFF by default)
    publishing: z.object({
      enabled: z.boolean().default(false),
      workerName: z.string().regex(/^[a-z0-9-]{3,50}$/).optional(),
      requireApprovedTemplates: z.literal(true).default(true),
      livePlatforms: z.array(
        z.enum(['bluesky', 'threads', 'facebook', 'instagram', 'x', 'substack', 'linkedin']),
      ).default([]),
      draftOnlyPlatforms: z.array(
        z.enum(['bluesky', 'threads', 'facebook', 'instagram', 'x', 'substack', 'linkedin', 'youtube']),
      ).default(['youtube']),
      maxAgeHours: z.number().int().min(1).max(168).default(72),
      maxItemsPerRun: z.number().int().min(1).max(5).default(3),
      templatesFile: z.string().endsWith('.json').optional(),
      alertEmail: z.string().email().optional(),
      alertFromEmail: z.string().email().optional(),
      utmCampaign: z.string().default('autopost'),
      secretRefs: z.array(EnvVarName).default([]),
    }).default({ enabled: false }),

    // 11. Brand Voice & Editorial Guardrails
    voice: z.object({
      avoidEmDashes: z.boolean().default(true),
      bannedPhrases: z.array(SafePublicString).default([]),
      stripBoilerplateHeadings: z.boolean().default(true),
      titleMaxChars: z.number().int().min(40).max(70).default(60),
      descriptionMinChars: z.number().int().min(70).max(140).default(120),
      descriptionMaxChars: z.number().int().min(140).max(170).default(155),
      previewMaxChars: z.number().int().min(120).max(400).default(280),
    }).default({}),

    // 12. Optional Newsletter
    newsletter: z.object({
      enabled: z.boolean().default(false),
      provider: z.enum(['none', 'substack-redirect', 'kit']).default('none'),
      name: SafePublicString.optional(),
      subscribeUrl: z.string().url().optional(),
      createDraftsOnly: z.literal(true).default(true),
      topics: z.array(z.object({ key: z.string(), label: SafePublicString })).default([]),
      kit: z.object({
        formId: z.string().optional(),
        emailTemplateId: z.string().optional(),
        topicsCustomField: z.string().optional(),
        syncSignups: z.boolean().default(false),
        personalizeLiquid: z.boolean().default(false),
        workerName: z.string().regex(/^[a-z0-9-]{3,50}$/).optional(),
        cronUtc: z.string().optional(),
        secretRefs: z.object({
          apiKeyEnv: EnvVarName.default('KIT_API_KEY'),
          linkSecretEnv: EnvVarName.default('NEWSLETTER_LINK_SECRET'),
        }).optional(),
      }).optional(),
    }).default({ enabled: false, provider: 'none' }),

    // 13. CMS Mode
    cms: z.object({
      mode: z.enum(['none', 'local-cms', 'sanity-studio-dev']).default('local-cms'),
      imageHost: z.enum(['repo', 'sanity']).default('repo'),
      sanityPublic: z.object({
        projectId: z.string().regex(/^[a-z0-9]{6,16}$/),
        dataset: z.string().min(1),
        apiVersion: z.string().default('2024-03-01'),
        writeTokenEnv: EnvVarName.default('SANITY_WRITE_TOKEN'),
      }).optional(),
      configPath: z.string().default('./local-cms.config.mjs'),
    }).default({ mode: 'local-cms', imageHost: 'repo' }),

    // 14. Analytics
    analytics: z.object({
      provider: z.enum(['none', 'gtm', 'cloudflare-web-analytics']).default('none'),
      gtmId: z.string().regex(/^GTM-[A-Z0-9]+$/).optional(),
      edgeGatewayPrefix: z.string().startsWith('/').optional(),
      requiresConsentBanner: z.boolean().default(false),
    }).default({ provider: 'none' }),

    // 15. Deployment Settings
    deployment: z.object({
      target: z.enum(['cloudflare-workers', 'github-pages', 'both']).default('cloudflare-workers'),
      workerName: z.string().regex(/^[a-z0-9-]{2,40}$/),
      ssrAdapter: z.boolean().default(false),
      compatibilityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      previewUrls: z.boolean().default(true),
      previewDisableExternalWrites: z.literal(true).default(true),
      kvBindings: z.array(z.string()).default([]),
      rateLimiters: z.array(z.object({ name: z.string(), namespaceId: z.string() })).default([]),
      secretRefs: z.array(EnvVarName).default([]),
      deployBlocked: z.boolean().default(false),
      deployBlockedReason: z.string().optional(),
    }),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.cms.imageHost === 'sanity' && !cfg.cms.sanityPublic) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cms', 'sanityPublic'],
        message: 'cms.sanityPublic (projectId and dataset) is required when imageHost is "sanity".',
      });
    }
    if (cfg.contact.enabled && cfg.contact.mode === 'resend-api') {
      if (!cfg.deployment.ssrAdapter) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['deployment', 'ssrAdapter'],
          message: 'contact.mode="resend-api" requires deployment.ssrAdapter=true.',
        });
      }
      if (cfg.contact.routes.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['contact', 'routes'],
          message: 'At least one explicit recipient route is required (no open relay).',
        });
      }
    }
    if (cfg.publishing.enabled && !cfg.publishing.workerName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['publishing', 'workerName'],
        message: 'Publishing requires a dedicated per-creator workerName for DO state isolation.',
      });
    }
    if (cfg.newsletter.enabled && cfg.newsletter.provider === 'kit' && !cfg.newsletter.kit?.formId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newsletter', 'kit', 'formId'],
        message: 'Kit newsletter mode requires kit.formId.',
      });
    }
  });

export type CreatorSiteConfigV1 = z.infer<typeof CreatorSiteConfigV1Schema>;
```

---

## 3. Comparison of 4 Platform Architectures Across 11 Criteria

| Criterion | 1. Independent Site Deployments (Polyrepo + Published Packages) | 2. Config-Driven Monorepo Deployments (Per-Site Workers) | 3. Centrally Hosted Multi-Tenant SaaS (Single Worker + Shared DB) | 4. Hybrid (Monorepo Core + Per-Creator Isolated Automation Workers + Standalone Edge Cases) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Single-Operator Operational Simplicity** | **Low**: managing N repos, package releases, lockfiles, and PR bumps multiplies maintenance. | **High**: one `pnpm` workspace, one lockfile, one `pnpm cf` CLI, instant workspace fixes. | **Low initially**: requires building tenant routing, auth, admin dashboard, DB migrations, and billing UI before serving 3 clients. | **High**: same single-operator monorepo simplicity as #2, while permitting optional per-creator Workers and keeping separate desktop products (Reelay) cleanly outside. |
| **2. Blast Radius & Client Isolation** | **High**: fully isolated repos and Workers. | **High**: each site deploys to its own Cloudflare Worker (`sites/<slug>`), own KV/DO, own secrets; `pnpm cf changed` isolates CI runs. | **Low**: a single bug, Worker crash, quota spike, or tenant query bug affects all creators simultaneously. | **High**: site Workers, social-blast Workers, and dispatch-kit Workers are deployed as isolated per-creator instances with zero shared runtime storage. |
| **3. Per-Client Custom UI / Code Flexibility** | **High**: arbitrary custom Astro/Three/GSAP code per repo. | **High**: each `sites/<slug>` owns its own `theme.css`, pages, and bespoke components (`Netta`, `Venomslab`, `HTIA`, `HQ`). | **Low**: constrained to predefined templates/themes; bespoke experiences like Venomslab 3D or HTIA PhotoElevator are painful. | **High**: full bespoke site autonomy while sharing core building blocks and automation engines. |
| **4. Shared Dependency Propagation & Upgrade Speed** | **Slow**: requires version publish + N dependency PRs per bugfix. | **Instant**: fixing `@andrew/ui` or `@andrew/content-pipeline` updates all consuming sites in one commit and `pnpm cf changed` deploys only affected sites. | **Instant**: one deploy updates all tenants. | **Instant** for all monorepo sites and shared Worker engines; standalone products (Reelay Desktop) upgrade on their own release cadence. |
| **5. Build & CI/CD Complexity** | **Medium-High**: N duplicate `.github/workflows` files that drift (already observed between HQ and HTIA). | **Low-Medium**: one dependency-aware matrix (`pnpm cf changed`) with per-site filtered installs (`pnpm install --filter "<site>..."`). | **High**: database migrations, preview tenant isolation, runtime cache invalidation. | **Medium**: single monorepo CI matrix for sites + templated deploy jobs for opted-in automation Workers. |
| **6. Secret & Credential Isolation** | **High**: separate GitHub repo secrets per site. | **Medium-High**: separate GitHub Environments (`site:<slug>`) or prefixed secrets per site; each Worker receives only its `secretRefs` via `--secrets-file`. | **Low-Medium**: centralized encrypted credential vault required; high security/compliance liability for OAuth tokens (Meta/Google/Kit). | **High**: GitHub Environments per creator isolate CI secrets; each creator's site and automation Workers receive strictly their own credentials. |
| **7. Hosting Cost & Cloudflare Limits** | **Very Low**: static Workers on Cloudflare Workers plans (see verified provider pricing in `CREATOR-ONBOARDING.md`). | **Very Low**: static assets served at edge, zero always-on database server, zero SaaS platform overhead. | **Medium-High**: requires managed DB (D1/Postgres), auth service, queue/scheduler, monitoring stack, plus higher paid tier overhead. | **Very Low**: static/SSR Workers per creator; optional Durable Object Workers (`social-blast`, `dispatch-kit`) only provisioned for creators who opt in. |
| **8. Local CMS / Editorial UX** | **Medium**: each repo must keep `@andrew/local-cms` updated. | **High**: `@andrew/local-cms` runs identically across every site via `astro dev`; Git-backed JSON snapshots preserve zero-egress builds. | **High for non-technical clients**: hosted web admin, but huge engineering investment to build & secure. | **High**: `@andrew/local-cms` handles Git-based sites immediately; clients needing hosted editing can opt into Sanity Studio or a future hosted CMS adapter without changing site runtime. |
| **9. Client Handoff / Offboarding Portability** | **Very High**: transfer repo + Cloudflare account. | **High**: `sites/<slug>` + `packages/*` can be exported cleanly to a standalone repo; Worker + KV/DO deletion cleanly offboards client. | **Low**: hard to export a tenant out of a multi-tenant DB/runtime. | **High**: per-creator folder + per-creator Workers/KV/DO make transfer or clean deletion straightforward. |
| **10. Custom Domain & SSL Management** | **High**: standard Cloudflare DNS/Custom Domains per Worker. | **High**: `"customDomain"` in config + Cloudflare Workers Custom Domains (automatic TLS). | **Medium**: requires Cloudflare for SaaS (Custom Hostnames) setup & domain verification flows. | **High**: standard Cloudflare Custom Domains per Worker; zero Cloudflare for SaaS complexity needed initially. |
| **11. Migration Risk from Current HQ + Personal Monorepo** | **High**: abandons the working monorepo (`andrew-sites`) and `pnpm cf` pipeline already built. | **Low**: builds directly on existing `packages/*`, `sites/*`, `templates/site-starter`, and `scripts/cloudflare.mjs`. | **Very High**: full rewrite of both `BeUnconventionalHQ` and `hey-this-is-andrew`, violating HQ V4 design lock and HTIA protected components. | **Low**: incremental evolution of #2: consolidate monorepo packages first, keep `BeUnconventionalHQ` deploy blocked until parity, add isolated per-creator automation Worker templates as needed. |

### 3.1 Recommended Initial Architecture (Single-Operator Practical Choice)

**Recommendation: Architecture 2 evolving naturally into Architecture 4 (Config-Driven Monorepo Deployments with Per-Creator Isolated Cloudflare Workers).**

**Why:**
- Andrew is a single operator managing a handful of personal brands (`hey-this-is-andrew`, `be-unconventional-hq`, `reelay`) and early client sites (`netta-henna-and-feathered-soul`, `venomslab`, future creator clients).
- Building a centrally hosted multi-tenant SaaS (Architecture 3) with tenant auth, billing, shared DB, and a web dashboard would consume months of engineering and introduce unacceptable cross-client blast radius and OAuth credential liability for zero immediate revenue benefit.
- Config-driven monorepo deployments (Architecture 2 + isolated optional Workers from Architecture 4) leverage **100% of what already works**: `pnpm` workspaces, `@andrew/tokens`, `@andrew/ui`, `@andrew/content-pipeline`, `@andrew/local-cms`, `scripts/cloudflare.mjs`, and `BeUnconventionalHQ`'s parameterized Durable Object Workers (`social-blast-worker`, `dispatch-kit-worker`).

```mermaid
flowchart LR
    subgraph Repo["Monorepo (hey-this-is-andrew / andrew-sites)"]
        Pkgs["Shared Packages (@andrew/tokens, site-config, ui, local-cms, content-pipeline, automation)"]
        S1["sites/hey-this-is-andrew (site.config.ts)"]
        S2["sites/be-unconventional-hq (site.config.ts, after M4)"]
        S3["sites/netta-henna-and-feathered-soul (site.config.ts)"]
        S4["sites/venomslab (site.config.ts)"]
        S5["sites/reelay (Marketing Site Only)"]
        Pkgs --> S1
        Pkgs --> S2
        Pkgs --> S3
        Pkgs --> S4
        Pkgs --> S5
    end

    subgraph CI["GitHub Actions (Per-Creator GitHub Environments)"]
        Detect["pnpm cf changed (Dependency Graph Matrix)"]
        Env1["Env: site:htia (HTIA Secrets Only)"]
        Env2["Env: site:hq (HQ Secrets Only)"]
        Env3["Env: site:netta (No Runtime Secrets)"]
        Detect --> Env1
        Detect --> Env2
        Detect --> Env3
    end

    subgraph CF["Cloudflare Edge (Strict Per-Creator Isolation)"]
        W1["Worker: hey-this-is-andrew (Static + /api/contact + /api/youtube-webhook)"]
        W2["Worker: beunconventionalhq (Static + Actions + Own KV/RateLimit)"]
        W2B["Worker: hq-social-blast (Own DO BlastState)"]
        W2K["Worker: hq-dispatch-kit (Own DO KitDraftState)"]
        W3["Worker: netta-henna-and-feathered-soul (Static Only)"]
        W4["Worker: venomslab (Static Only)"]
        W5["Worker: reelay (Static Only)"]
    end

    S1 --> Detect
    S2 --> Detect
    S3 --> Detect
    Env1 --> W1
    Env2 --> W2
    Env2 --> W2B
    Env2 --> W2K
    Env3 --> W3
```

---

## 4. Reelay Integration Boundary

Inspection of `sites/reelay/` (`package.json`, `astro.config.mjs`, `wrangler.jsonc`, `src/data/site.ts`, `src/data/operator.ts`, `src/data/release.ts`, `src/layouts/BaseLayout.astro`) establishes a crisp architectural boundary between **Reelay Studio (the desktop software product)** and **the Creator Website Platform**.

### 4.1 Ownership Matrix

| Domain | Owner | Implementation Details (Verified) | Must Never Cross Boundary |
| :--- | :--- | :--- | :--- |
| **Desktop Content Operations App** | **Reelay Repo** (`github.com/HeyThisIsAndrew/reelay`) | Local-first macOS/Windows/Linux desktop app (Python 3.11 + Qt 6, SQLite `~/Library/Application Support/Reelay/reelay.db`, macOS Keychain, local Agent API `127.0.0.1:8471`). | Creator web sites must NEVER require Reelay Desktop running locally to build, sync, or publish. |
| **Platform OAuth Review & Retention Compliance** | **Reelay Repo + `sites/reelay/src/data/operator.ts`** | Dedicated Google/Meta/TikTok OAuth client IDs, `LIMITED_USE` disclosure, `YOUTUBE_30_DAY_REFRESH = true` (`reelay/youtube_retention.py`), `/reviewers`, `/privacy`, `/data-deletion`. | Reelay's OAuth app credentials and 30-day desktop refresh policy must NEVER be shared with `BeUnconventionalHQ` or personal-site Cloudflare Workers. |
| **Reelay Marketing & Compliance Site** | **`sites/reelay/` in Monorepo** | Static Cloudflare Worker (`reelay`, `drop-trailing-slash`). Consumes ONLY `@andrew/tokens` + `@andrew/ui` (`Nav`, `Footer`, `ChromeMeta`, `PageNav`, `section-anchors.ts`, `base.css`) and `@fontsource-variable/inter`. First-party only (zero third-party scripts, no cookie banner, zero `@andrew/local-cms`, zero `@andrew/content-pipeline`). | Must NOT inherit HQ/creator newsletter scripts, analytics trackers, or CMS middleware that would violate Reelay's first-party privacy claims audited by `sites/reelay/scripts/audit-dist.mjs`. |
| **Creator Web Publishing & Ingestion** | **Creator Platform (`@andrew/content-pipeline`, `@andrew/automation`)** | Cloud-automated GitHub Actions + Cloudflare Workers (`sync-youtube`, `sync-substack`, `sync-instagram`, `social-blast`, `dispatch-kit`) driven by `/dispatch.json` and `CreatorSiteConfigV1`. | Must work 100% autonomously for any creator whether or not they use Reelay Desktop. |

### 4.2 Optional Schema Alignment (Never a Mandatory Dependency)

Although Reelay Desktop and the Creator Web Platform are strictly decoupled, both model multi-platform creator content. If Andrew later wants Reelay Desktop to import web drafts or export publishing metadata to a creator site, alignment happens strictly through an **optional, versioned JSON interchange contract**:

- **Shared Platform Key Vocabulary:** Both already use lowercase canonical platform keys (`youtube`, `instagram`, `tiktok`, `bluesky`, `threads`, `facebook`, plus `x`, `substack`, `linkedin`, `snapchat`).
- **Shared Copy-Limit Constants (informational):** Reelay (`sites/reelay/src/data/site.ts:68-75`) and HQ `social-blast-worker/copy-engine.mjs:160` both track per-platform character limits (Bluesky 300, Threads 500, Instagram 2,200, YouTube title 100).
- **Optional Read-Only Feed Bridge:** Reelay Desktop may optionally consume a creator site's public `/dispatch.json` as a read-only source of new website articles/videos to create `"Inbox"` tickets on the user's Mac, without any push webhook or server coupling back into the website.
- **No Bidirectional Lock-In:** Neither system imports the other's runtime database, credentials, or deployment lifecycle.

```mermaid
flowchart LR
    subgraph ReelayProduct["Reelay Product Boundary (Independent)"]
        RApp["Reelay Desktop App (github.com/HeyThisIsAndrew/reelay, Python/Qt6, SQLite, Keychain)"]
        ROAuth["Reelay OAuth App IDs (Google/Meta/TikTok Review Compliance)"]
        RSite["sites/reelay/ (Static Marketing & Compliance Site)"]
        RApp --- ROAuth
        RApp -. "Release metadata & verified claims" .-> RSite
    end

    subgraph Platform["Creator Web Platform Boundary"]
        UI["@andrew/tokens + @andrew/ui"]
        Core["@andrew/site-config + @andrew/content-pipeline + @andrew/automation"]
        CreatorSites["Creator Sites (HTIA, HQ, Client Sites)"]
        Dispatch["Public /dispatch.json (Versioned Read-Only Feed)"]
        Core --> CreatorSites
        CreatorSites --> Dispatch
    end

    UI -->|"Presentation Chrome Only"| RSite
    Dispatch -. "Optional read-only import (never mandatory)" .-> RApp
```

---

## 5. Phase 3 Implementation Contracts (Approved A2 Design Direction)

Per the owner's approved **A2 design direction**, Phase 3 preserves `hey-this-is-andrew`'s dark monochrome square identity, `BrandAccordion`, and `PhotoElevator` (reused for Sip the Magic) while extracting and applying HQ's `30bf5551` PR #322-#327 UI upgrades through tokenized `@andrew/ui` subpaths.

### 5.1 `@andrew/ui/VideoCard.astro` & `@andrew/ui/CinematicPlayMark.astro`

Adapted from `BeUnconventionalHQ/src/components/tiles/ArtTile.astro` + `ContentCard.astro` + `CinematicPlayMark.astro`, parameterized exclusively via `@andrew/tokens` (`--color-accent`, `--color-surface`, `--ink`, `--muted`, `--font-display`, `--font-mono`, `--radius`) so `hey-this-is-andrew` renders crisp monochrome while `BeUnconventionalHQ` renders crimson red.

**Package exports (`packages/ui/package.json`):**
```json
{
  "./VideoCard.astro": "./src/VideoCard.astro",
  "./CinematicPlayMark.astro": "./src/CinematicPlayMark.astro"
}
```

**TypeScript Props Contract (`packages/ui/src/VideoCard.astro`):**
```ts
export interface VideoCardArt {
  src: string;
  srcset?: string;
  width?: number;
  height?: number;
  focus?: 'left' | 'center' | 'right';
}

export interface VideoCardProps {
  /** Video or story title (already normalized, no raw HTML entities or em dashes). */
  title: string;
  /** Destination URL (direct YouTube watch URL or internal article/page URL). */
  href: string;
  /** Interaction mode: 'link' navigates directly (recommended for HTIA YouTube cards); 'inline' plays in-place via inline-player.ts; 'modal' triggers [data-video-player]. */
  mode?: 'link' | 'inline' | 'modal';
  /** YouTube video ID (required when mode is 'inline' or 'modal'). */
  videoId?: string;
  /** Responsive poster image; omitted renders typographic fallback card (never a black box). */
  art?: VideoCardArt | null;
  /** Optional format badge chip (e.g. "VIDEO", "SHORT", "ARTICLE"). */
  format?: string;
  /** Eyebrow metadata line (e.g. formatted publish date or brand label). */
  meta?: string;
  /** Optional duration badge (e.g. "12:45") rendered in bottom-right corner of art. */
  duration?: string;
  /** Optional footer caption line (e.g. channel name or watch CTA text). */
  foot?: string;
  /** Responsive image `sizes` attribute. */
  sizes?: string;
  /** Screen-reader verb prefix before title (e.g. "Watch video" or "Read article"). */
  verb?: string;
  /** True for above-the-fold LCP candidate cards. */
  eager?: boolean;
  /** Open external links in a new tab with rel="noopener noreferrer". */
  external?: boolean;
  /** Aspect ratio of media box: '16/9' (default long-form video) or '9/16' (Short). */
  aspect?: '16/9' | '9/16';
  /** Show standardized play mark overlay (default true for video modes). */
  showPlayMark?: boolean;
}
```

**Behavioral & Accessibility Invariants:**
- Never nest an `<a>` inside a `role="button"` (WCAG `nested-interactive`). When `mode === 'inline'`, the card uses a `<button type="button">` play trigger beside a sibling `<a href={href}>Watch on YouTube</a>` link.
- `CinematicPlayMark.astro` exports `variant?: 'card' | 'stage' | 'compact'` and reads `--color-accent` for hover glow (monochrome white/silver on HTIA, red on HQ).
- Touch target meets `>= 44px` on coarse pointers; focus ring uses `--focus-ring` (`3px` outline + dark halo).

### 5.2 `@andrew/ui/ShortsOverlay.astro` & `@andrew/ui/scripts/inline-player.ts`

Adapted directly from `BeUnconventionalHQ/src/components/tiles/ShortsPlayerRail.astro` + `src/lib/inline-player.ts` + `src/styles/modules/hub-tiles.css` (commits `666db58e`, `d3d0bcf1`, `b69df68c`).

**Package exports (`packages/ui/package.json`):**
```json
{
  "./ShortsOverlay.astro": "./src/ShortsOverlay.astro",
  "./scripts/inline-player.ts": "./src/scripts/inline-player.ts",
  "./scripts/youtube-start.ts": "./src/scripts/youtube-start.ts"
}
```

**TypeScript Props Contract (`packages/ui/src/ShortsOverlay.astro`):**
```ts
export interface ShortItem {
  youtubeId: string;
  title: string;
  date?: string;
  duration?: string;
  src: string;
  srcset?: string;
  /** Optional override URL; defaults to `https://www.youtube.com/shorts/${youtubeId}`. */
  href?: string;
}

export interface ShortsOverlayProps {
  /** Unique DOM id for the section and aria-labelledby heading. */
  id: string;
  heading: string;
  /** Accessible label for the horizontal track (e.g. "YouTube Shorts"). */
  label: string;
  /** Optional count or kicker beside the heading. */
  meta?: string;
  shorts: ShortItem[];
  /** Optional link to the channel's Shorts tab (e.g. "All Shorts"). */
  allHref?: string;
  allLabel?: string;
  /** Label for the external YouTube escape link (always rendered, never gated). */
  watchLabel?: string;
  /** Event namespace for cross-player stop coordination (default 'andrew:player-start'). */
  playerEventName?: string;
}
```

**Behavioral & Hard-Rule Invariants:**
1. **Desktop (`>= 900px`):** Clicking a Short tile mounts the `youtube-nocookie.com` iframe inline inside the tile's `[data-inline-mount]` (`playInline` -> `playWhenReady` handshake, zero `autoplay=1`). One player plays at a time across the page (`playerEventName` event stops other active players).
2. **Mobile Portrait (`< 900px`):** Clicking a Short opens top-layer `<dialog class="short-dialog">` rising from the tile without shifting the background carousel. Dismissible via bare `×` close button, `Escape`, or backdrop tap; teardown runs on the dialog's `close` event so scroll lock can never stick.
3. **Mobile Landscape (`@media (max-height: 599px) and (orientation: landscape)`):** Uses `--short-open-w: calc((100dvh - 24px) * 9 / 16)` in a two-column grid (`video` left at full height, `copy` + `watch` link right, bare `×` pinned `top: 12px; right: 12px`).
4. **Hard Rule 3 & 4 Compliance:**
   - Blurred backdrop `.short-dialog-glow` MUST remain a **sibling** of `.short-dialog-frame` (`z-index: -1`), NEVER an ancestor of the iframe (iOS Safari black-box clip bug).
   - Unloading sets `frame.src = 'about:blank'` before `frame.remove()` (never `''`).
   - External "Watch on YouTube" escape link is ALWAYS rendered in both the dialog and rail footer, and `isEmbedRefusal` (`onError`) cleanly restores the poster + link if YouTube blocks embedding.
5. **Cleanup across View Transitions:** Binds via `@andrew/ui/scripts/page-scope.ts` and unloads any active iframe on `astro:before-swap`.

### 5.3 `@andrew/ui/Nav.astro`, `@andrew/ui/Footer.astro` & `@andrew/ui/styles/base.css` (4K Masthead, Link Hover & A11y Polish)

Incorporates HQ commits `8fa7a7e8` (4K centering & edge-to-edge footer), `d61837b3` (single link hover & even no-All filter grid), and `src/styles/modules/a11y.css` without altering `hey-this-is-andrew`'s monochrome identity or protected sections:

**Additional Optional Props on `@andrew/ui/Nav.astro`:**
```ts
interface NavEnhancementProps {
  /** 'classic' (logo left, links right; default, backward compatible) or 'masthead-centered' (centered primary nav row that stays centered on 2560px/3840px 4K displays). */
  layout?: 'classic' | 'masthead-centered';
  /** Optional right-side CTA link (e.g. Subscribe or Work With Me). */
  cta?: { label: string; href: string; external?: boolean };
}
```

**CSS Contracts Applied in `@andrew/ui`:**
1. **4K Centering (`8fa7a7e8`):** `.nav-inner`, `.nav-subrow-inner`, and `.footer-inner` remove restrictive `max-width` caps on `>= 2240px` (`max-width: none` with responsive `padding-inline: clamp(1.5rem, 3.5vw, 4rem)`), preventing nav links from drifting off-center on `2560px` and `3840px` monitors.
2. **Single Link Hover (`d61837b3`):** Primary nav links and editorial text links carry no resting underline; on `:hover` / `:focus-visible`, color transitions to `var(--color-accent-text)` and a `2px` underline (`var(--nav-underline)`) grows smoothly from `transform-origin: left` (`scaleX(0)` -> `scaleX(1)`).
3. **Even Single-Row Filter Grid (`d61837b3`):** Optional `.ui-filter-row` utility (`display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;`) in `@andrew/ui/FilterTabs.astro` allows sites to opt into equal-width single-row filters where pressing the active filter clears it (no redundant "All" button).
4. **WCAG 2.5.8 Touch Target & Focus Polish (`a11y.css`):** `@andrew/ui/styles/base.css` adopts the dual-halo `:focus-visible` (`outline: 3px solid var(--focus-ring); outline-offset: 2px; box-shadow: 0 0 0 5px rgba(0, 0, 0, 0.6);`) and provides `.ui-hit-block` (`::before` with `inset-block: -5px; inset-inline: 0;`) so inline text links clear the `24px` WCAG AA target floor without altering visual spacing or colliding with `::after` hover underlines.

