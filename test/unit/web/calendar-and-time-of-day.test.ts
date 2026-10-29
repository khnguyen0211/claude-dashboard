// The home page clock's maths and the time-of-day palette every page shares (web/shared/time-of-day.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isoWeek, progressOf } from '../../../web/home/calendar-progress.ts';
import { PERIOD_NAMES, periodOf } from '../../../web/shared/time-of-day.ts';

test('greeting follows the real time of day (00:33 is late night, not morning)', () => {
  assert.equal(periodOf(0).key, 'night');
  assert.match(periodOf(0).greeting, /Khuya/);
  assert.equal(periodOf(6).key, 'dawn');
  assert.equal(periodOf(9).greeting, 'Chào buổi sáng');
  assert.equal(periodOf(12).greeting, 'Chào buổi trưa');
  assert.equal(periodOf(15).greeting, 'Chào buổi chiều');
  assert.equal(periodOf(19).greeting, 'Chào buổi tối');
  assert.equal(periodOf(23).key, 'night');
});

test('ISO week numbers, including year boundaries', () => {
  assert.equal(isoWeek(new Date(2026, 9, 4)), 40); // Sun 4 Oct 2026
  assert.equal(isoWeek(new Date(2026, 0, 1)), 1); // Thu 1 Jan 2026
  assert.equal(isoWeek(new Date(2027, 0, 1)), 53); // Fri 1 Jan 2027 belongs to 2026-W53
});

test('day and year progress', () => {
  const p = progressOf(new Date(2026, 9, 4, 12, 0, 0));
  assert.equal(p.day, 0.5);
  assert.equal(p.dayOfYear, 277);
  assert.equal(p.daysInYear, 365);
  assert.equal(progressOf(new Date(2028, 11, 31)).daysInYear, 366); // leap year
});

test('every part of the day has a name (the console home page labels its sky window with it)', () => {
  assert.deepEqual(
    [0, 6, 12, 19].map((h) => PERIOD_NAMES[periodOf(h).key]),
    ['Đêm', 'Sáng sớm', 'Ban ngày', 'Chiều tối'],
  );
});
