import { auth } from './firebase';
import type { AiUsage } from '@/app/api/ai/allowance';
import type { ChatContextMessage } from './ai-chat';

export const AI_USAGE_CHANGED = 'meditrack-ai-usage-changed';

export interface ScannedMedicineResult {
  name: string;
  composition: string;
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

async function requestMedicineAi(path: string, userId: string, body?: object, signal?: AbortSignal) {
  const user = auth.currentUser;
  if (user?.uid !== userId) throw new Error('Your account changed. Please try again.');
  const token = await user.getIdToken();
  if (auth.currentUser !== user) throw new Error('Your account changed. Please try again.');

  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Meditrack-Time-Zone': Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
    signal,
  });
  if (body) window.dispatchEvent(new Event(AI_USAGE_CHANGED));
  return response;
}

export async function getAiUsage(userId: string, signal: AbortSignal): Promise<AiUsage> {
  const response = await requestMedicineAi('/api/ai/usage', userId, undefined, signal);
  if (!response.ok) throw new Error('Could not load AI usage.');
  return response.json();
}

export async function scanMedicine(
  imageBase64: string,
  userId: string
): Promise<ScannedMedicineResult> {
  const res = await requestMedicineAi('/api/ai/scan', userId, { imageBase64 });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to analyze medicine image.');
  }

  return {
    name: data.name || '',
    composition: data.composition || '',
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
    history?: ChatContextMessage[];
  }
): Promise<string> {
  const res = await requestMedicineAi('/api/ai/details', userId, {
    query,
    mode: options?.mode ?? 'report',
    cabinet: options?.cabinet,
    history: options?.history,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to get medicine details.');
  }

  return data.text || 'No details available.';
}
