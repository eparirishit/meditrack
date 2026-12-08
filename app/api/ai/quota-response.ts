import { reserveAiRequest } from '#ai-quota';

export async function checkAiQuota(userId: string): Promise<Response | null> {
  try {
    const retryAfter = await reserveAiRequest(userId);
    if (retryAfter === null) return null;
    return Response.json(
      { error: 'The AI request limit has been reached. Please try again later.' },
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
