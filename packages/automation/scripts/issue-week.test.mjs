import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isoWeekOf,
  isoWeekStart,
  isoWeeksInYear,
  issueWeek,
  issueWeekLabel,
  zonedYmd,
} from '../src/issue-week.mjs';

test('ISO week boundaries across year transition (Dec 28 / Jan 4)', () => {
  assert.deepEqual(isoWeekOf('2026-12-28'), { year: 2026, week: 53 });
  assert.deepEqual(isoWeekOf('2027-01-03'), { year: 2026, week: 53 });
  assert.deepEqual(isoWeekOf('2027-01-04'), { year: 2027, week: 1 });
  assert.equal(isoWeeksInYear(2026), 53);
  assert.equal(isoWeeksInYear(2027), 52);
  assert.equal(isoWeekStart(2027, 1), '2027-01-04');
  assert.equal(issueWeekLabel(2027, 1), '2027 | WEEK 01');
});

test('issueWeek respects timeZone for UTC instants near midnight', () => {
  // 2027-01-04T06:00:00Z is still 2027-01-03 22:00 PST in Los Angeles.
  assert.equal(zonedYmd('2027-01-04T06:00:00Z', 'America/Los_Angeles'), '2027-01-03');
  assert.equal(issueWeek('2027-01-04T06:00:00Z', 'America/Los_Angeles').label, '2026 | WEEK 53');
  assert.equal(issueWeek('2027-01-04T09:00:00Z', 'America/Los_Angeles').label, '2027 | WEEK 01');
  assert.equal(issueWeek('2027-01-04', 'America/Los_Angeles').weekId, '2027-W01');
  assert.equal(issueWeek('2027-01-04', 'America/Los_Angeles').start, '2027-01-04');
  assert.equal(issueWeek('2027-01-04', 'America/Los_Angeles').end, '2027-01-10');
});
