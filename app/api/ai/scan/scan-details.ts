const properties = {
  brandName: { type: 'string' },
  genericName: { type: 'string' },
  composition: { type: 'string' },
  expiryLabel: { type: 'string' },
  expiryPrinted: { type: 'string' },
  purpose: { type: 'string' },
  quantity: { type: 'string' },
  manufacturer: { type: 'string' },
};
const fields = Object.keys(properties) as Array<keyof typeof properties>;

export const medicineScanOutput = {
  name: 'medicine_scan',
  schema: { type: 'object', properties, required: fields, additionalProperties: false },
};

export function readMedicineScan(text: string) {
  const result: Record<keyof typeof properties, string> = JSON.parse(text);
  if (!result || !fields.every((field) => typeof result[field] === 'string')) {
    throw new Error('AI provider returned invalid medicine details.');
  }

  return {
    name: result.brandName.trim() || result.genericName.trim(),
    composition: result.composition.trim(),
    expiryLabel: result.expiryLabel.trim(),
    expiryPrinted: result.expiryPrinted.trim(),
    purpose: result.purpose.trim(),
    quantity: result.quantity.trim(),
    manufacturer: result.manufacturer.trim(),
  };
}
