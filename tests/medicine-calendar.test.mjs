import assert from 'node:assert/strict';
import test from 'node:test';
import { getExpiryStatus, getMedicineExpiryEntries, summarizeExpiryBatches } from '../lib/medicine-utils.ts';
import { readTakenDoses, toggleTakenDose } from '../lib/dose-completion.ts';

test('missing, partial and impossible dates have an unknown expiry', () => {
  for (const expiry of ['', '2027-02', '2027-02-30']) {
    assert.equal(getExpiryStatus(expiry), 'unknown');
  }
});

test('expiry is assessed against the displayed local day', () => {
  assert.equal(getExpiryStatus('2027-01-31', 0, new Date(2027, 0, 31)), 'soon');
  assert.equal(getExpiryStatus('2027-01-31', 0, new Date(2027, 1, 1)), 'expired');
});

test('expiry batches preserve counts by date and keep the earliest date for cabinet sorting', () => {
  const summary = summarizeExpiryBatches([
    { expiry: '2027-08-01', tablets: 12 },
    { expiry: '2027-01-01', tablets: 3 },
    { expiry: '2027-08-01', tablets: 7 },
  ]);
  assert.deepEqual(summary, {
    expiry: '2027-01-01',
    quantity: '22 tablets',
    expiryBatches: [{ expiry: '2027-01-01', tablets: 3 }, { expiry: '2027-08-01', tablets: 19 }],
  });
  assert.deepEqual(getMedicineExpiryEntries(summary), [
    { expiry: '2027-01-01', quantity: '3 tablets' },
    { expiry: '2027-08-01', quantity: '19 tablets' },
  ]);
  assert.deepEqual(getMedicineExpiryEntries({ expiry: '2027-01-01', quantity: '1 bottle' }), [
    { expiry: '2027-01-01', quantity: '1 bottle' },
  ]);
  assert.equal(summarizeExpiryBatches([{ expiry: '2027-02-30', tablets: 2 }]), null);
  assert.equal(summarizeExpiryBatches([{ expiry: '2027-03-01', tablets: 0 }]), null);
  assert.equal(summarizeExpiryBatches([{ expiry: '2027-03-01', tablets: 1.5 }]), null);
});

test('dose toggles preserve other doses, reset by day and stay scoped to the account', () => {
  const entries = new Map([['meditrack-taken-2027-01-31', '{"a::08:00":true}']]);
  const storage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  };
  const day = '2027-01-31';
  const keys = ['a::08:00', 'b::20:00', 'a::13:00'];
  assert.deepEqual(readTakenDoses(storage, 'owner', day, keys), [keys[0]]);
  toggleTakenDose(storage, 'owner', day, keys[1]);
  toggleTakenDose(storage, 'owner', day, keys[2]);
  assert.deepEqual(readTakenDoses(storage, 'owner', day, keys), keys);
  toggleTakenDose(storage, 'owner', day, keys[0]);
  assert.deepEqual(readTakenDoses(storage, 'owner', day, keys), keys.slice(1));
  assert.deepEqual(readTakenDoses(storage, 'owner', '2027-02-01', keys), []);
  assert.deepEqual(readTakenDoses(storage, 'other', day, keys.slice(1)), []);
});
