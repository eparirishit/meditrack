import { readAllowanceUsage, reserveAllowance, type AiAllowance, type AiFeature, type AiQuotaDenial, type AiUsage } from './allowance';

// shortcut: process-local Node quota, use the Worker for durable shared production limits.
let current: AiAllowance | undefined;

export async function reserveAiRequest(userId: string, feature: AiFeature, timeZone: string | null): Promise<AiQuotaDenial | null> {
  const result = reserveAllowance(current, userId, undefined, undefined, feature, timeZone);
  if ('retryAfter' in result) return result;
  current = result.state;
  return null;
}

export async function readAiUsage(userId: string, timeZone: string | null): Promise<AiUsage> {
  return readAllowanceUsage(current, userId, undefined, undefined, timeZone);
}
