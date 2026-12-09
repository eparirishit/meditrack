import assert from 'node:assert/strict';
import test from 'node:test';
import { medicineScanOutput, readMedicineScan } from '../app/api/ai/scan/scan-details.ts';

const scan = {
  brandName: ' Example Cold Relief ',
  genericName: 'Paracetamol and phenylephrine',
  composition: ' Paracetamol 500 mg\nPhenylephrine 5 mg ',
  purpose: 'Cold symptom relief',
  expiryLabel: 'EXP',
  expiryPrinted: '08/28',
  quantity: '10 tablets',
  manufacturer: 'Example Labs',
};

test('the scan keeps the brand name and printed composition in separate fields', () => {
  assert.ok(medicineScanOutput.schema.required.includes('composition'));
  const parsed = readMedicineScan(JSON.stringify(scan));
  assert.equal(parsed.name, 'Example Cold Relief');
  assert.equal(parsed.composition, 'Paracetamol 500 mg\nPhenylephrine 5 mg');
  assert.equal(parsed.purpose, 'Cold symptom relief');
});

test('a generic label may supply the name but an ingredient list alone cannot', () => {
  const generic = readMedicineScan(JSON.stringify({ ...scan, brandName: '', genericName: 'Paracetamol' }));
  const ingredientsOnly = readMedicineScan(JSON.stringify({ ...scan, brandName: '', genericName: '' }));
  assert.equal(generic.name, 'Paracetamol');
  assert.equal(ingredientsOnly.name, '');
  assert.equal(ingredientsOnly.composition, 'Paracetamol 500 mg\nPhenylephrine 5 mg');
  assert.throws(() => readMedicineScan(JSON.stringify({ ...scan, composition: null })));
});
