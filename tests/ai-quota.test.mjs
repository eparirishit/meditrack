import assert from 'node:assert/strict';
import test from 'node:test';
import { readAllowanceUsage, reserveAllowance } from '../app/api/ai/allowance.ts';

const jan31 = new Date('2027-01-31T23:59:30Z');
const feb1 = new Date('2027-02-01T00:00:00Z');
const limits = { accountDaily: 2, accountPerMinute: 8, appDaily: 3, appMonthly: 4 };

test('the personal allowance rolls over at the account’s local midnight across daylight saving', () => {
  const timeZone = 'America/New_York';
  const utcMidnight = new Date('2027-03-14T00:00:00Z');
  const localMidnight = new Date('2027-03-14T05:00:00Z');
  const nextLocalMidnight = new Date('2027-03-15T04:00:00Z');
  const { state } = reserveAllowance(undefined, 'alice', jan31, undefined, 'scans', timeZone);
  assert.equal(readAllowanceUsage(state, 'alice', jan31, undefined, timeZone).limit, 30);

  const { state: springState } = reserveAllowance(undefined, 'alice', new Date('2027-03-13T23:59:00Z'), limits, 'scans', timeZone);
  assert.equal(readAllowanceUsage(springState, 'alice', utcMidnight, limits, 'UTC').used, 1);
  assert.equal(readAllowanceUsage(springState, 'alice', utcMidnight, limits, 'UTC').resetsAt, localMidnight.toISOString());
  assert.equal(readAllowanceUsage(springState, 'alice', localMidnight, limits, timeZone).used, 0);
  assert.equal(readAllowanceUsage(springState, 'alice', localMidnight, limits, timeZone).resetsAt, nextLocalMidnight.toISOString());
});

test('bursts are throttled across midnight without consuming the new daily allowance', () => {
  const start = new Date('2027-02-01T04:59:30Z');
  const timeZone = 'America/New_York';
  let state;
  for (let attempt = 0; attempt < 8; attempt++) {
    ({ state } = reserveAllowance(state, 'alice', start, undefined, 'scans', timeZone));
  }
  const midnight = new Date('2027-02-01T05:00:00Z');
  assert.deepEqual(reserveAllowance(state, 'alice', midnight, undefined, 'reports', 'UTC'), { retryAfter: 30, reason: 'burst' });
  assert.equal(readAllowanceUsage(state, 'alice', midnight, undefined, 'UTC').used, 0);
  assert.ok(reserveAllowance(state, 'bob', midnight, undefined, 'scans', timeZone).state);
  const afterOneMinute = new Date(start.getTime() + 60_000);
  const { state: afterBurst } = reserveAllowance(state, 'alice', afterOneMinute, undefined, 'reports', timeZone);
  assert.deepEqual(readAllowanceUsage(afterBurst, 'alice', afterOneMinute, undefined, timeZone).byFeature, {
    scans: 0, reports: 1, questions: 0,
  });
});

test('usage shows only the account’s admitted requests and resets without consuming a request', () => {
  let { state } = reserveAllowance(undefined, 'alice', jan31, limits, 'scans');
  ({ state } = reserveAllowance(state, 'bob', jan31, limits, 'reports'));
  ({ state } = reserveAllowance(state, 'alice', jan31, limits, 'questions'));
  assert.deepEqual(reserveAllowance(state, 'alice', jan31, limits, 'scans'), { retryAfter: 30, reason: 'shared' });
  assert.deepEqual(readAllowanceUsage(state, 'alice', jan31, limits), {
    used: 2, limit: 2, resetsAt: feb1.toISOString(), timeZone: 'UTC', sharedResetsAt: feb1.toISOString(),
    byFeature: { scans: 1, reports: 0, questions: 1 },
  });
  assert.deepEqual(state.appFeatures, { scans: 1, reports: 1, questions: 1 });
  assert.equal(readAllowanceUsage(state, 'alice', feb1, limits).used, 0);
  assert.equal(readAllowanceUsage(state, 'unknown', jan31, limits).used, 0);
});

test('stored UTC usage carries into the first local allowance, including any existing breakdown', () => {
  const legacy = {
    day: '2027-01-31', monthRequests: 1, accounts: new Map([['alice', 1]]),
    accountFeatures: new Map([['alice', { scans: 1, reports: 0, questions: 0 }]]),
  };
  const timeZone = 'America/New_York';
  const { state } = reserveAllowance(legacy, 'alice', jan31, limits, 'reports', timeZone);
  const { used, byFeature } = readAllowanceUsage(state, 'alice', feb1, limits, timeZone);
  assert.equal(used, 2);
  assert.deepEqual(byFeature, { scans: 1, reports: 1, questions: 0 });
  assert.deepEqual(reserveAllowance(state, 'alice', feb1, limits, 'questions', 'UTC'), { retryAfter: 18_000, reason: 'daily' });
});

test('the shared daily limit resets at UTC midnight and leaves other accounts unblocked until reached', () => {
  let { state } = reserveAllowance(undefined, 'alice', jan31, limits);
  ({ state } = reserveAllowance(state, 'alice', jan31, limits));
  assert.deepEqual(reserveAllowance(state, 'alice', jan31, limits), { retryAfter: 30, reason: 'daily' });
  ({ state } = reserveAllowance(state, 'bob', jan31, limits));
  assert.deepEqual(reserveAllowance(state, 'charlie', jan31, limits), { retryAfter: 30, reason: 'shared' });
  assert.equal(reserveAllowance(state, 'alice', feb1, limits).state.monthRequests, 1);
});

test('the app monthly limit persists across days and resets next month', () => {
  const previousDay = new Date('2027-01-30T23:59:30Z');
  let state;
  for (const uid of ['alice', 'bob', 'charlie']) {
    ({ state } = reserveAllowance(state, uid, previousDay, limits));
  }
  ({ state } = reserveAllowance(state, 'alice', jan31, limits));
  assert.deepEqual(reserveAllowance(state, 'charlie', jan31, limits), { retryAfter: 30, reason: 'shared' });
  assert.equal(readAllowanceUsage(state, 'charlie', jan31, limits).sharedResetsAt, feb1.toISOString());
  assert.equal(reserveAllowance(state, 'charlie', feb1, limits).state.monthRequests, 1);
});
