import { auth } from './firebase';

export interface ScannedMedicineResult {
  name: string;
  expiry: string;
  purpose: string;
  quantity?: string;
  manufacturer?: string;
}

export interface CabinetContextItem {
  name: string;
  purpose?: string;
  expiry?: string;
}

async function postMedicineAi(path: string, body: object, userId: string) {
  const user = auth.currentUser;
  if (user?.uid !== userId) throw new Error('Your account changed. Please try again.');
  const token = await user.getIdToken();
  if (auth.currentUser !== user) throw new Error('Your account changed. Please try again.');

  return fetch(path, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

export async function scanMedicine(
  imageBase64: string,
  userId: string
): Promise<ScannedMedicineResult> {
  const res = await postMedicineAi('/api/ai/scan', { imageBase64 }, userId);

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to analyze medicine image.');
  }

  return {
    name: data.name || '',
    expiry: data.expiry || '',
    purpose: data.purpose || '',
    quantity: data.quantity || '',
    manufacturer: data.manufacturer || '',
  };
}

export async function getMedicineDetails(
  query: string,
  userId: string,
  options?: {
    mode?: 'report' | 'chat';
    cabinet?: CabinetContextItem[];
  }
): Promise<string> {
  const res = await postMedicineAi('/api/ai/details', {
    query,
    mode: options?.mode ?? 'report',
    cabinet: options?.cabinet,
  }, userId);

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to get medicine details.');
  }

  return data.text || 'No details available.';
}
