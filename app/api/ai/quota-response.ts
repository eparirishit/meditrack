import { reserveAiRequest } from '#ai-quota';
import type { AiFeature } from './allowance';

export async function checkAiQuota(userId: string, feature: AiFeature, request: Request): Promise<Response | null> {
  try {
    const denial = await reserveAiRequest(userId, feature, request.headers.get('X-Meditrack-Time-Zone'));
    if (!denial) return null;

    const { reason, retryAfter } = denial;
    const error = reason === 'burst'
      ? `Too many AI requests in a short time. Try again in ${retryAfter} ${retryAfter === 1 ? 'second' : 'seconds'}.`
      : reason === 'daily'
        ? 'You’ve used your daily AI allowance. It resets at midnight. Check AI Usage for the reset time.'
        : 'MediTrack has reached its shared AI limit. Check AI Usage for the reset time.';
    return Response.json(
      { error },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } },
    );
  } catch {
    console.error('AI quota store unavailable.');
    return Response.json(
      { error: 'AI features are temporarily unavailable. Please try again later.' },
      { status: 503 },
    );
  }
}
