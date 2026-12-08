import assert from 'node:assert/strict';
import test from 'node:test';
import { reserveAllowance } from '../app/api/ai/allowance.ts';

const jan31 = new Date('2027-01-31T23:59:30Z');
const feb1 = new Date('2027-02-01T00:00:00Z');
const limits = { accountDaily: 2, appDaily: 3, appMonthly: 4 };

test('account and app daily limits share a UTC reset without blocking other accounts early', () => {
  let { state } = reserveAllowance(undefined, 'alice', jan31, limits);
  ({ state } = reserveAllowance(state, 'alice', jan31, limits));
  assert.deepEqual(reserveAllowance(state, 'alice', jan31, limits), { retryAfter: 30 });
  ({ state } = reserveAllowance(state, 'bob', jan31, limits));
  assert.deepEqual(reserveAllowance(state, 'charlie', jan31, limits), { retryAfter: 30 });
  assert.equal(reserveAllowance(state, 'alice', feb1, limits).state.monthRequests, 1);
});

test('the app monthly limit persists across days and resets next month', () => {
  const previousDay = new Date('2027-01-30T23:59:30Z');
  let state;
  for (const uid of ['alice', 'bob', 'charlie']) {
    ({ state } = reserveAllowance(state, uid, previousDay, limits));
  }
  ({ state } = reserveAllowance(state, 'alice', jan31, limits));
  assert.deepEqual(reserveAllowance(state, 'charlie', jan31, limits), { retryAfter: 30 });
  assert.equal(reserveAllowance(state, 'charlie', feb1, limits).state.monthRequests, 1);
});
