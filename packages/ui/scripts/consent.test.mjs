/** The parts of the cookie bar with no browser in them. The rest: e2e-sites/consent.spec.ts. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { cookieDomains, expiry, makeRecord, nameMatches, readRecord } from '../src/consent/consent.ts';

const day = (text) => Date.parse(`${text}T12:00:00Z`);
const iso = (time) => new Date(time).toISOString().slice(0, 10);

test('an answer lasts six months, and month ends do not spill over', () => {
  assert.equal(iso(expiry(day('2026-12-24'))), '2027-06-24');
  assert.equal(iso(expiry(day('2026-08-31'))), '2027-02-28');
});

test('a saved answer counts until it runs out', () => {
  const now = day('2026-12-24');
  for (const answer of ['yes', 'no']) {
    const saved = makeRecord(answer, ['a'], now);
    assert.equal(readRecord(saved, ['a'], day('2027-06-23')), answer);
    assert.equal(readRecord(saved, ['a'], day('2027-06-25')), null);
  }
});

test('a yes covers only the trackers it was given for; a no covers any', () => {
  const now = day('2026-12-24');
  assert.equal(readRecord(makeRecord('yes', ['a'], now), ['a', 'b'], now), null);
  assert.equal(readRecord(makeRecord('yes', ['a', 'b'], now), ['a'], now), 'yes');
  assert.equal(readRecord(makeRecord('no', ['a'], now), ['a', 'b'], now), 'no');
});

test('anything unreadable means: ask', () => {
  for (const raw of [null, '', 'yes', '{}', '{"answer":"yes"}', '{"answer":"maybe","until":9e15}']) assert.equal(readRecord(raw, [], 0), null);
});

test('cookies are matched by name and deleted on every domain they could be on', () => {
  assert.ok(nameMatches('_ga_ABC', ['_ga', '_ga_*']));
  assert.ok(!nameMatches('_gallery', ['_ga', '_ga_*']));
  assert.deepEqual(cookieDomains('www.example.com'), ['', 'www.example.com', 'example.com']);
  assert.deepEqual(cookieDomains('localhost'), ['']);
});
