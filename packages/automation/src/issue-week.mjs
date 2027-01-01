/**
 * Annual ISO 8601 issue numbering: "2027 | WEEK 01".
 *
 * Pure module (zero external dependencies, pure Date.UTC day math) so Node
 * scripts, Astro builds, and Cloudflare Workers all share one definition.
 */

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY = 86400000;

/** YYYY-MM-DD for an instant, read as a calendar day in `timeZone`. */
export function zonedYmd(now = Date.now(), timeZone = 'America/Los_Angeles') {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now instanceof Date ? now : new Date(now));
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

const dayNumber = (ymd) => {
  const m = YMD.exec(ymd);
  if (!m) throw new Error(`issue-week: not a YYYY-MM-DD date: ${ymd}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY;
};

const ymdOf = (day) => {
  const d = new Date(day * DAY);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

/** 1 = Monday ... 7 = Sunday. */
const isoWeekday = (day) => ((new Date(day * DAY).getUTCDay() + 6) % 7) + 1;

/** ISO week-year and week number for a YYYY-MM-DD calendar day. */
export function isoWeekOf(ymd) {
  const day = dayNumber(ymd);
  const thursday = day + 4 - isoWeekday(day);
  const year = new Date(thursday * DAY).getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1) / DAY;
  return { year, week: Math.floor((thursday - jan1) / 7) + 1 };
}

/** Number of ISO weeks in `year` (52 or 53). */
export function isoWeeksInYear(year) {
  return isoWeekOf(`${year}-12-28`).week;
}

/** Monday YYYY-MM-DD of ISO week `week` in ISO week-year `year`. */
export function isoWeekStart(year, week) {
  const jan4 = Date.UTC(year, 0, 4) / DAY;
  const week1Monday = jan4 - (isoWeekday(jan4) - 1);
  return ymdOf(week1Monday + (week - 1) * 7);
}

export function issueWeekLabel(year, week) {
  return `${year} | WEEK ${String(week).padStart(2, '0')}`;
}

/** Issue week metadata for a YYYY-MM-DD string, Date, or epoch ms in `timeZone`. */
export function issueWeek(when, timeZone = 'America/Los_Angeles') {
  const ymd = typeof when === 'string' && YMD.test(when) ? when : zonedYmd(when, timeZone);
  const { year, week } = isoWeekOf(ymd);
  const start = isoWeekStart(year, week);
  return {
    weekId: `${year}-W${String(week).padStart(2, '0')}`,
    year,
    week,
    label: issueWeekLabel(year, week),
    start,
    end: ymdOf(dayNumber(start) + 6),
  };
}
