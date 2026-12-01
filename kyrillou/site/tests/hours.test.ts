import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStatus } from '../src/lib/hours.ts';

const at = (iso: string) => openStatus(new Date(iso));

test('Mon 10:00 open until 13:00', () => {
  assert.deepEqual(at('2026-12-07T08:00Z'), { open: true, closesAt: '13:00' });
});
test('Mon 13:30 closed, reopens 15:00 today', () => {
  assert.deepEqual(at('2026-12-07T11:30Z'), { open: false, opensAt: '15:00', when: 'today' });
});
test('Wed 14:00 closed, opens 09:00 the next day', () => {
  assert.deepEqual(at('2026-12-09T12:00Z'), { open: false, opensAt: '09:00', when: 'tomorrow' });
});
test('Sat 13:59 open until 14:00', () => {
  assert.deepEqual(at('2026-12-12T11:59Z'), { open: true, closesAt: '14:00' });
});
test('Sat 14:00 closed, opens Monday', () => {
  assert.deepEqual(at('2026-12-12T12:00Z'), { open: false, opensAt: '09:00', when: 'mon' });
});
test('Sunday closed, opens tomorrow', () => {
  assert.deepEqual(at('2026-12-13T10:00Z'), { open: false, opensAt: '09:00', when: 'tomorrow' });
});
test('summer offset: Mon 09:30 open', () => {
  assert.equal(at('2026-07-06T06:30Z').open, true);
});
test('winter offset: Mon 08:30 closed, opens 09:00 today', () => {
  assert.deepEqual(at('2026-01-05T06:30Z'), { open: false, opensAt: '09:00', when: 'today' });
});
