// The greeting of the home page (web/shared/time-of-day.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greetingAt } from '../../../web/shared/time-of-day.ts';

test('greeting follows the real time of day (00:33 is late night, not morning)', () => {
  assert.match(greetingAt(0), /Khuya/);
  assert.equal(greetingAt(6), 'Chào buổi sáng sớm');
  assert.equal(greetingAt(9), 'Chào buổi sáng');
  assert.equal(greetingAt(12), 'Chào buổi trưa');
  assert.equal(greetingAt(15), 'Chào buổi chiều');
  assert.equal(greetingAt(19), 'Chào buổi tối');
  assert.equal(greetingAt(23), 'Chào buổi tối');
});
