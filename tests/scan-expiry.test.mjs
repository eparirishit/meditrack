import assert from 'node:assert/strict';
import test from 'node:test';
import { readPrintedExpiry } from '../app/api/ai/scan/printed-expiry.ts';

test('expiry needs an explicit expiry label and a valid, unambiguous date', () => {
  for (const [label, date] of [['MFG', '03/27'], ['MFD', 'MAR 2027'], ['', '03/27'], ['EXP', '03/04/27'], ['EXP', '2027-02-29'], ['EXP', 'MAR 2027 / APR 2027']]) {
    assert.equal(readPrintedExpiry(label, date), '');
  }
});

test('expiry accepts common package date formats and uses end of month for month-only dates', () => {
  assert.equal(readPrintedExpiry('EXP.', '02/28'), '2028-02-29');
  assert.equal(readPrintedExpiry('Expiry Date:', 'MAR 2027'), '2027-03-31');
  assert.equal(readPrintedExpiry('Use by', '15.03.27'), '2027-03-15');
  assert.equal(readPrintedExpiry('EXP', '2027-03-04'), '2027-03-04');
});
