// Unit tests for Build Journal article pagination and chronological grouping.
// Run: node --experimental-strip-types scripts/article-archive.test.mjs
import assert from 'node:assert/strict';
import {
  ARCHIVE_PAGE_SIZE,
  archivePageHref,
  extraArchivePages,
  paginateArticles,
} from '../src/lib/article-archive.ts';

assert.equal(ARCHIVE_PAGE_SIZE, 12);

// archivePageHref normalization across base paths and page numbers
assert.equal(archivePageHref('', 1), '/writing/archive/');
assert.equal(archivePageHref('/', 1), '/writing/archive/');
assert.equal(archivePageHref('/hey-this-is-andrew', 1), '/hey-this-is-andrew/writing/archive/');
assert.equal(archivePageHref('/hey-this-is-andrew/', 1), '/hey-this-is-andrew/writing/archive/');
assert.equal(archivePageHref('', 0), '/writing/archive/');
assert.equal(archivePageHref('', -3), '/writing/archive/');
assert.equal(archivePageHref('', 2), '/writing/archive/page/2/');
assert.equal(archivePageHref('/', 3), '/writing/archive/page/3/');
assert.equal(archivePageHref('/hey-this-is-andrew/', 2), '/hey-this-is-andrew/writing/archive/page/2/');
assert.equal(archivePageHref('hey-this-is-andrew/', 4), '/hey-this-is-andrew/writing/archive/page/4/');

// extraArchivePages generation threshold
assert.deepEqual(extraArchivePages(0), []);
assert.deepEqual(extraArchivePages(1), []);
assert.deepEqual(extraArchivePages(9), []);
assert.deepEqual(extraArchivePages(12), []);
assert.deepEqual(extraArchivePages(13), [2]);
assert.deepEqual(extraArchivePages(25), [2, 3]);

function makeFixtures(count) {
  // Build deterministic dates spanning 2024..2026 in intentionally shuffled order.
  const ordered = Array.from({ length: count }, (_, idx) => {
    const year = 2026 - Math.floor(idx / 10);
    const month = 12 - (idx % 10);
    const day = 28 - (idx % 20);
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return {
      slug: `article-${String(idx + 1).padStart(2, '0')}`,
      title: `Article ${idx + 1}`,
      isoDate: `${year}-${mm}-${dd}T18:00:00.000Z`,
    };
  });
  // Reverse/shuffle deterministically so sorting is thoroughly exercised.
  const shuffled = [];
  for (let i = ordered.length - 1; i >= 0; i -= 2) shuffled.push(ordered[i]);
  for (let i = ordered.length - 2; i >= 0; i -= 2) shuffled.push(ordered[i]);
  return { ordered, shuffled };
}

for (const count of [0, 1, 9, 12, 13, 25]) {
  const { ordered, shuffled } = makeFixtures(count);
  const expectedTotalPages = Math.max(1, Math.ceil(count / ARCHIVE_PAGE_SIZE));
  const extra = extraArchivePages(count);
  assert.equal(extra.length, expectedTotalPages - 1, `extra pages count for ${count}`);

  const seenSlugs = [];
  for (let page = 1; page <= expectedTotalPages; page += 1) {
    const result = paginateArticles(shuffled, page);
    assert.equal(result.totalArticles, count);
    assert.equal(result.totalPages, expectedTotalPages);
    assert.equal(result.page, page);
    assert.equal(result.pageSize, ARCHIVE_PAGE_SIZE);
    assert.equal(result.hasPrev, page > 1);
    assert.equal(result.hasNext, page < expectedTotalPages);
    assert.equal(result.prevPage, page > 1 ? page - 1 : null);
    assert.equal(result.nextPage, page < expectedTotalPages ? page + 1 : null);

    const expectedSliceLen =
      count === 0
        ? 0
        : page < expectedTotalPages
          ? ARCHIVE_PAGE_SIZE
          : count - (expectedTotalPages - 1) * ARCHIVE_PAGE_SIZE;
    assert.equal(result.items.length, expectedSliceLen, `slice length for count=${count}, page=${page}`);

    // Confirm year groups contain the exact items in chronological order.
    const flattenedGroups = result.groupsByYear.flatMap((g) => g.items);
    assert.deepEqual(
      flattenedGroups.map((a) => a.slug),
      result.items.map((a) => a.slug),
    );
    const years = result.groupsByYear.map((g) => Number(g.year));
    for (let i = 1; i < years.length; i += 1) {
      assert.ok(years[i - 1] > years[i], `years should be strictly descending for count=${count}, page=${page}`);
    }

    seenSlugs.push(...result.items.map((a) => a.slug));
  }

  // Zero missing, zero duplicates, strictly newest-first across all pages.
  assert.deepEqual(
    seenSlugs,
    ordered.map((a) => a.slug),
    `complete newest-first ordering for count=${count}`,
  );
  assert.equal(new Set(seenSlugs).size, count);
}

// Clamping behavior for out-of-range page requests
const { shuffled: twentyFive } = makeFixtures(25);
assert.equal(paginateArticles(twentyFive, 0).page, 1);
assert.equal(paginateArticles(twentyFive, -5).page, 1);
assert.equal(paginateArticles(twentyFive, 99).page, 3);
assert.equal(paginateArticles(twentyFive, Number.NaN).page, 1);

// Tie-breaking preserves original input order and invalid dates sink to Undated
const tied = [
  { slug: 'missing-date', title: 'Missing' },
  { slug: 'tie-first', title: 'First', isoDate: '2026-06-15T12:00:00.000Z' },
  { slug: 'tie-second', title: 'Second', isoDate: '2026-06-15T12:00:00.000Z' },
  { slug: 'invalid-date', title: 'Invalid', isoDate: 'not-a-date' },
  { slug: 'la-year-boundary', title: 'Boundary', isoDate: '2026-01-01T02:00:00.000Z' },
  { slug: 'date-only-new-year', title: 'Date Only', isoDate: '2026-01-01' },
];
const edge = paginateArticles(tied, 1, 12);
assert.deepEqual(
  edge.items.map((a) => a.slug),
  [
    'tie-first',
    'tie-second',
    'la-year-boundary',
    'date-only-new-year',
    'missing-date',
    'invalid-date',
  ],
);
assert.deepEqual(
  edge.groupsByYear.map((g) => [g.year, g.items.map((i) => i.slug)]),
  [
    ['2026', ['tie-first', 'tie-second', 'date-only-new-year']],
    ['2025', ['la-year-boundary']],
    ['Undated', ['missing-date', 'invalid-date']],
  ],
);

console.log('article-archive: ok (fixtures 0, 1, 9, 12, 13, 25 + edge cases)');
