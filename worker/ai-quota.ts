import { DurableObject, env } from 'cloudflare:workers';
import { readAllowanceUsage, reserveAllowance, type AiAllowance, type AiFeature, type AiQuotaDenial, type AiUsage } from '../app/api/ai/allowance';

type AiQuotaBinding = {
  AI_QUOTA: {
    getByName(name: string): {
      reserve(userId: string, feature: AiFeature, timeZone: string | null): Promise<AiQuotaDenial | null>;
      readUsage(userId: string, timeZone: string | null): Promise<AiUsage>;
    };
  };
};

export class AiQuota extends DurableObject {
  reserve(userId: string, feature: AiFeature, timeZone: string | null): AiQuotaDenial | null {
    const { kv } = this.ctx.storage;
    const result = reserveAllowance(kv.get<AiAllowance>('allowance'), userId, undefined, undefined, feature, timeZone);
    if ('retryAfter' in result) return result;
    kv.put('allowance', result.state);
    kv.put(`usage:${result.state.day}`, {
      requests: Array.from(result.state.accounts.values()).reduce((sum, count) => sum + count, 0),
      byFeature: result.state.appFeatures,
    });
    return null;
  }

  readUsage(userId: string, timeZone: string | null): AiUsage {
    return readAllowanceUsage(this.ctx.storage.kv.get<AiAllowance>('allowance'), userId, undefined, undefined, timeZone);
  }
}

function quota() {
  return (env as AiQuotaBinding).AI_QUOTA.getByName('meditrack');
}

export async function reserveAiRequest(userId: string, feature: AiFeature, timeZone: string | null): Promise<AiQuotaDenial | null> {
  return quota().reserve(userId, feature, timeZone);
}

export async function readAiUsage(userId: string, timeZone: string | null): Promise<AiUsage> {
  return quota().readUsage(userId, timeZone);
}
