import { reserveAllowance, type AiAllowance } from './allowance';

// shortcut: process-local Node quota, use the Worker for durable shared production limits.
let current: AiAllowance | undefined;

export async function reserveAiRequest(userId: string): Promise<number | null> {
  const result = reserveAllowance(current, userId);
  if ('retryAfter' in result) return result.retryAfter;
  current = result.state;
  return null;
}
