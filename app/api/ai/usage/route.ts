import { readAiUsage } from '#ai-quota';
import { getFirebaseUserId } from '../firebase-session';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const userId = await getFirebaseUserId(request.headers.get('authorization'));
  if (!userId) {
    return Response.json({ error: 'Sign in to see your AI usage.' }, { status: 401, headers });
  }
  try {
    return Response.json(await readAiUsage(userId, request.headers.get('X-Meditrack-Time-Zone')), { headers });
  } catch {
    console.error('AI quota store unavailable.');
    return Response.json({ error: 'AI usage is temporarily unavailable.' }, { status: 503, headers });
  }
}
