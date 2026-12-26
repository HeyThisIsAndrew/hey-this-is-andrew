export const ARCHIVE_PAGE_SIZE = 12;

export interface ArchiveSortable {
  isoDate?: string;
}

export interface YearGroup<T> {
  year: string;
  items: T[];
}

export interface PaginatedArticles<T> {
  items: T[];
  totalArticles: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  prevPage: number | null;
  nextPage: number | null;
  groupsByYear: YearGroup<T>[];
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function normalizeBase(base: string): string {
  const trimmed = String(base ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function archivePageHref(base: string, page: number): string {
  const cleanBase = normalizeBase(base);
  if (!Number.isFinite(page) || page <= 1) {
    return `${cleanBase}/writing/archive/`;
  }
  return `${cleanBase}/writing/archive/page/${Math.floor(page)}/`;
}

export function extraArchivePages(
  totalArticles: number,
  pageSize: number = ARCHIVE_PAGE_SIZE,
): number[] {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const safeTotal = Math.max(0, Math.floor(totalArticles));
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeSize));
  if (totalPages <= 1) return [];
  const pages: number[] = [];
  for (let p = 2; p <= totalPages; p += 1) {
    pages.push(p);
  }
  return pages;
}

function parseArticleTimestamp(isoDate?: string): number {
  if (!isoDate) return Number.NaN;
  const ts = Date.parse(isoDate);
  return Number.isFinite(ts) ? ts : Number.NaN;
}

function extractArticleYear(isoDate?: string): string {
  if (!isoDate) return 'Undated';
  const trimmed = isoDate.trim();
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return 'Undated';
  const timeZone = DATE_ONLY.test(trimmed) ? 'UTC' : 'America/Los_Angeles';
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone }).format(date);
}

export function sortArticlesNewestFirst<T extends ArchiveSortable>(
  articles: readonly T[],
): T[] {
  return articles
    .map((item, index) => ({
      item,
      index,
      ts: parseArticleTimestamp(item.isoDate),
    }))
    .sort((a, b) => {
      const aValid = Number.isFinite(a.ts);
      const bValid = Number.isFinite(b.ts);
      if (aValid && bValid) {
        if (b.ts !== a.ts) return b.ts - a.ts;
        return a.index - b.index;
      }
      if (aValid) return -1;
      if (bValid) return 1;
      return a.index - b.index;
    })
    .map((entry) => entry.item);
}

export function groupArticlesByYear<T extends ArchiveSortable>(
  articles: readonly T[],
): YearGroup<T>[] {
  const groups: YearGroup<T>[] = [];
  for (const item of articles) {
    const year = extractArticleYear(item.isoDate);
    const last = groups[groups.length - 1];
    if (last && last.year === year) {
      last.items.push(item);
    } else {
      const existing = groups.find((g) => g.year === year);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.push({ year, items: [item] });
      }
    }
  }
  return groups;
}

export function paginateArticles<T extends ArchiveSortable>(
  articles: readonly T[],
  page: number,
  pageSize: number = ARCHIVE_PAGE_SIZE,
): PaginatedArticles<T> {
  const sorted = sortArticlesNewestFirst(articles);
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalArticles = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalArticles / safeSize));
  const rawPage = Number.isFinite(page) ? Math.floor(page) : 1;
  const clampedPage = Math.min(totalPages, Math.max(1, rawPage));
  const start = (clampedPage - 1) * safeSize;
  const items = sorted.slice(start, start + safeSize);
  const hasPrev = clampedPage > 1;
  const hasNext = clampedPage < totalPages;

  return {
    items,
    totalArticles,
    page: clampedPage,
    pageSize: safeSize,
    totalPages,
    hasPrev,
    hasNext,
    prevPage: hasPrev ? clampedPage - 1 : null,
    nextPage: hasNext ? clampedPage + 1 : null,
    groupsByYear: groupArticlesByYear(items),
  };
}
