// Guard: prevents audience data divergence between About/press.json and the
// Press & Media Kit data modules, and enforces strict house copy/provenance rules.
// Run: node scripts/kit-data-consistency.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  APPROVED_BRAND_ASSETS,
  AUDIENCE_VERIFIED_DATE,
  AUTOMATIC_SNAPSHOT_PROVENANCE,
  CANONICAL_SITE_URL,
  COMMERCIAL_PRODUCTION_GEAR,
  CREATOR_IDENTITY,
  PLATFORM_PROFILES,
  PRODUCTION_GEAR,
  VERIFIED_ANALYTICS_METRICS,
} from '../src/data/creator-profile.ts';
import {
  PRESS_AUDIENCE_SUMMARY,
  PRESS_AVAILABILITY,
  PRESS_COVERAGE_CATEGORIES,
  PRESS_EDITORIAL_STANDARDS,
  PRESS_INQUIRY,
  PRESS_KIT_META,
  PRESS_KIT_PROFILE,
  PRESS_SELECTED_COVERAGE,
} from '../src/data/press-kit.ts';
import {
  MEDIA_KIT_DISCOVERY_INSIGHTS,
  MEDIA_KIT_EDITORIAL_DISTINCTION,
  MEDIA_KIT_FEATURED_WORK,
  MEDIA_KIT_FOLLOWER_TABLE,
  MEDIA_KIT_INQUIRY,
  MEDIA_KIT_INTRO,
  MEDIA_KIT_META,
  MEDIA_KIT_PARTNERSHIP_FORMATS,
  MEDIA_KIT_RATES_NOTE,
  MEDIA_KIT_SOURCE_NOTE,
  MEDIA_KIT_VIEW_METRICS,
  PRESS_HUB_DATA,
} from '../src/data/media-kit.ts';

const siteRoot = path.resolve(new URL('..', import.meta.url).pathname);
const pressJson = JSON.parse(fs.readFileSync(path.join(siteRoot, 'src/data/press.json'), 'utf8'));
const pressSectionSrc = fs.readFileSync(path.join(siteRoot, 'src/components/PressSection.astro'), 'utf8');
const gearJson = JSON.parse(fs.readFileSync(path.join(siteRoot, 'src/data/gear.json'), 'utf8'));
const resumeJson = JSON.parse(fs.readFileSync(path.join(siteRoot, 'src/data/resume.json'), 'utf8'));
const videosJson = JSON.parse(fs.readFileSync(path.join(siteRoot, 'src/data/videos.json'), 'utf8'));
const shortsJson = JSON.parse(fs.readFileSync(path.join(siteRoot, 'src/data/shorts.json'), 'utf8'));
const articlesJson = JSON.parse(fs.readFileSync(path.join(siteRoot, 'src/data/articles.json'), 'utf8'));

// 1. Every verified metric has complete provenance fields
assert.ok(VERIFIED_ANALYTICS_METRICS.length >= 10, 'expected all 10 verified metrics');
for (const m of VERIFIED_ANALYTICS_METRICS) {
  assert.ok(m.platform, `missing platform on ${m.id}`);
  assert.ok(m.metric, `missing metric kind on ${m.id}`);
  assert.ok(m.value, `missing value on ${m.id}`);
  assert.equal(typeof m.numericValue, 'number', `numericValue must be a number on ${m.id}`);
  assert.ok(m.measurementPeriod, `missing measurementPeriod on ${m.id}`);
  assert.match(m.observationDate, /^\d{4}-\d{2}-\d{2}/, `ISO observationDate required on ${m.id}`);
  assert.equal(m.verificationDate, AUDIENCE_VERIFIED_DATE, `verificationDate mismatch on ${m.id}`);
  assert.ok(m.dataSource, `missing dataSource on ${m.id}`);
  assert.ok(m.origin === 'manual' || m.origin === 'automatic', `invalid origin on ${m.id}`);
}

// 2. Automatic snapshot provenance is explicitly separate from manual dashboard analytics
assert.equal(AUTOMATIC_SNAPSHOT_PROVENANCE.origin, 'automatic');
assert.ok(Number.isFinite(Date.parse(AUTOMATIC_SNAPSHOT_PROVENANCE.generatedAt)));
assert.equal(
  pressSectionSrc.includes('getSocialLatest'),
  false,
  'PressSection.astro must read verified analytics from creator-profile, not mix raw social-latest.json with stale fallbacks',
);

// 3. Zero divergence between press.json (About) and centralized verified platform profiles
const profileByPlatform = new Map(PLATFORM_PROFILES.map((p) => [p.platform, p]));
for (const platform of ['YouTube', 'Instagram', 'TikTok']) {
  const pressRow = pressJson.stats.find((s) => s.label === platform);
  assert.ok(pressRow, `press.json missing ${platform}`);
  const canonical = profileByPlatform.get(platform);
  assert.ok(canonical, `creator-profile missing ${platform}`);
  assert.equal(
    pressRow.value,
    canonical.audienceCount,
    `press.json ${platform} (${pressRow.value}) diverged from creator-profile (${canonical.audienceCount})`,
  );
}
assert.equal(pressJson.email, CREATOR_IDENTITY.email, 'press.json email must match CREATOR_IDENTITY.email');
assert.equal(
  pressJson.assets[0]?.href,
  APPROVED_BRAND_ASSETS.logoPackZip.path,
  'press.json primary brand asset must point to the complete logo pack ZIP, not og-image.png',
);
assert.equal(
  pressSectionSrc.includes('/og-image.png'),
  false,
  'PressSection.astro must not point Brand assets directly to /og-image.png',
);

// 4. Press Kit structure & verified editorial coverage
assert.equal(PRESS_COVERAGE_CATEGORIES.length, 4, 'Press Kit must define exactly 4 coverage categories');
assert.deepEqual(
  PRESS_COVERAGE_CATEGORIES.map((c) => c.title),
  ['Gaming', 'Camera & Audio', 'Software & AI', 'Creator Workflows'],
);
assert.equal(PRESS_AVAILABILITY.rows.length, 6, 'Press Kit availability must define 6 structured rows');
assert.equal(PRESS_EDITORIAL_STANDARDS.length, 6, 'Press Kit editorial standards must define 6 rules');
assert.equal(PRESS_SELECTED_COVERAGE.length, 3, 'Press Kit must list exactly 3 verified editorial pieces');
const knownVideoIds = new Set([...videosJson, ...shortsJson].map((v) => v.id));
const knownArticleSlugs = new Set(articlesJson.map((a) => a.slug));
for (const item of PRESS_SELECTED_COVERAGE) {
  assert.equal(item.editorialStatus, 'independent', `Selected Coverage item ${item.id} must be independent`);
  assert.equal(/shure|cohley/i.test(item.title), false, 'Selected Coverage must not include paid Shure UGC');
  if (item.href.includes('youtube.com')) {
    const idMatch = item.href.match(/(?:v=|shorts\/)([A-Za-z0-9_-]{11})/);
    assert.ok(
      idMatch && knownVideoIds.has(idMatch[1]),
      `Selected Coverage YouTube ID not found in videos/shorts.json: ${item.href}`,
    );
  } else if (item.href.includes('/writing/')) {
    const slugMatch = item.href.match(/\/writing\/([^/]+)\//);
    assert.ok(
      slugMatch && knownArticleSlugs.has(slugMatch[1]),
      `Selected Coverage article slug not found in articles.json: ${item.href}`,
    );
  }
}

// 5. Media Kit structure & commercial separation
assert.equal(MEDIA_KIT_VIEW_METRICS.length, 3, 'Media Kit must present 3 primary verified view totals');
assert.deepEqual(
  MEDIA_KIT_VIEW_METRICS.map((m) => [m.platform, m.value, m.measurementPeriod]),
  [
    ['TikTok', '70K', 'Last 28 days'],
    ['YouTube', '35.1K', 'Last 28 days'],
    ['Facebook', '81.2K', 'Last 30 days'],
  ],
);
assert.equal(MEDIA_KIT_FOLLOWER_TABLE.length, 4, 'Media Kit follower table must include all 4 platforms');
assert.deepEqual(
  MEDIA_KIT_DISCOVERY_INSIGHTS.map((d) => [d.platform, d.value]),
  [
    ['TikTok', '28.6%'],
    ['YouTube', '43%'],
    ['Instagram', '+189%'],
  ],
);
assert.equal(MEDIA_KIT_FEATURED_WORK.commercial.kind, 'commercial');
assert.equal(MEDIA_KIT_FEATURED_WORK.organicExample.kind, 'organic');
assert.match(MEDIA_KIT_FEATURED_WORK.commercial.description, /Cohley/i);
assert.equal(MEDIA_KIT_RATES_NOTE, 'Rates and usage rights are available on request.');

// 6. Verified gear matches gear.json and resume.json
const allGearNames = gearJson.flatMap((cat) =>
  cat.items.flatMap((it) => [it.name, it.shortName].filter(Boolean)),
);
const resumeSoftware = resumeJson.skills.find((s) => s.group === 'Video and photo')?.items ?? '';
for (const gearSet of [PRODUCTION_GEAR, COMMERCIAL_PRODUCTION_GEAR]) {
  for (const group of gearSet) {
    for (const item of group.items) {
      const normalizedSoftware = item.replace(/^Adobe\s+/i, '');
      const inResume = resumeSoftware.toLowerCase().includes(normalizedSoftware.toLowerCase());
      const inGear = allGearNames.some((n) => n.toLowerCase().includes(item.toLowerCase()));
      assert.ok(
        inGear || inResume,
        `Equipment item "${item}" in "${group.label}" not verified in gear.json or resume.json`,
      );
    }
  }
}

// 7. Strict copy & boundary rules across all kit modules
const collectStrings = (value) => {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(collectStrings);
  return [];
};

const allKitStrings = collectStrings({
  CREATOR_IDENTITY,
  VERIFIED_ANALYTICS_METRICS,
  PLATFORM_PROFILES,
  PRODUCTION_GEAR,
  COMMERCIAL_PRODUCTION_GEAR,
  APPROVED_BRAND_ASSETS,
  PRESS_KIT_META,
  PRESS_KIT_PROFILE,
  PRESS_COVERAGE_CATEGORIES,
  PRESS_AUDIENCE_SUMMARY,
  PRESS_SELECTED_COVERAGE,
  PRESS_EDITORIAL_STANDARDS,
  PRESS_AVAILABILITY,
  PRESS_INQUIRY,
  MEDIA_KIT_META,
  MEDIA_KIT_INTRO,
  MEDIA_KIT_VIEW_METRICS,
  MEDIA_KIT_DISCOVERY_INSIGHTS,
  MEDIA_KIT_SOURCE_NOTE,
  MEDIA_KIT_FEATURED_WORK,
  MEDIA_KIT_PARTNERSHIP_FORMATS,
  MEDIA_KIT_EDITORIAL_DISTINCTION,
  MEDIA_KIT_RATES_NOTE,
  MEDIA_KIT_INQUIRY,
  PRESS_HUB_DATA,
});

for (const text of allKitStrings) {
  assert.equal(text.includes('\u2014'), false, `Em dash forbidden in kit data: "${text}"`);
  assert.equal(/\bhonest(?:ly)?\b/i.test(text), false, `"honest" forbidden in kit data: "${text}"`);
  assert.equal(/\bcinematic\b/i.test(text), false, `"cinematic" forbidden in kit data: "${text}"`);
  assert.equal(
    /be unconventional|beunconventionalhq|122 timelines|heythisisandrew\.studio|unique reach/i.test(text),
    false,
    `Forbidden HQ/legacy/unverified claim in kit data: "${text}"`,
  );
}

// Zero creator rates/prices anywhere in commercial Media Kit data (Press Kit
// Selected Coverage preserves the verbatim YouTube title "Worth $250 in 2026?").
const mediaKitStrings = collectStrings({
  MEDIA_KIT_META,
  MEDIA_KIT_INTRO,
  MEDIA_KIT_VIEW_METRICS,
  MEDIA_KIT_DISCOVERY_INSIGHTS,
  MEDIA_KIT_SOURCE_NOTE,
  MEDIA_KIT_FEATURED_WORK,
  MEDIA_KIT_PARTNERSHIP_FORMATS,
  MEDIA_KIT_EDITORIAL_DISTINCTION,
  MEDIA_KIT_RATES_NOTE,
  MEDIA_KIT_INQUIRY,
  PRESS_HUB_DATA,
});
for (const text of mediaKitStrings) {
  assert.equal(/\$\s?\d/.test(text), false, `Prices forbidden in Media Kit data: "${text}"`);
}

// Canonical site URL is consistent everywhere
assert.equal(CREATOR_IDENTITY.websiteUrl, CANONICAL_SITE_URL);
assert.equal(PRESS_INQUIRY.websiteUrl, CANONICAL_SITE_URL);
assert.equal(MEDIA_KIT_INQUIRY.websiteUrl, CANONICAL_SITE_URL);

console.log('kit-data-consistency: ok');
