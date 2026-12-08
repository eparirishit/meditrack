import { DurableObject, env } from 'cloudflare:workers';
import { reserveAllowance, type AiAllowance } from '../app/api/ai/allowance';

type AiQuotaBinding = {
  AI_QUOTA: {
    getByName(name: string): {
      reserve(userId: string): Promise<number | null>;
    };
  };
};

export class AiQuota extends DurableObject {
  reserve(userId: string): number | null {
    const { kv } = this.ctx.storage;
    const result = reserveAllowance(kv.get<AiAllowance>('allowance'), userId);
    if ('retryAfter' in result) return result.retryAfter;
    kv.put('allowance', result.state);
    return null;
  }
}

export async function reserveAiRequest(userId: string): Promise<number | null> {
  const quota = (env as AiQuotaBinding).AI_QUOTA.getByName('meditrack');
  return quota.reserve(userId);
}
