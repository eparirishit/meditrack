export type AiAllowance = {
  day: string;
  monthRequests: number;
  accounts: Map<string, number>;
  accountFeatures?: Map<string, AiUsageByFeature>;
  accountQuotas?: Map<string, AccountQuota>;
  appFeatures?: AiUsageByFeature;
};

type AiUsageByFeature = { scans: number; reports: number; questions: number };
type AccountQuota = {
  used: number;
  byFeature: AiUsageByFeature;
  timeZone: string;
  resetsAt: number;
  recentRequests: number[];
};

export type AiFeature = keyof AiUsageByFeature;
export type AiQuotaDenial = { retryAfter: number; reason: 'shared' | 'daily' | 'burst' };
export type AiUsage = {
  used: number;
  limit: number;
  resetsAt: string;
  timeZone: string;
  sharedResetsAt?: string;
  byFeature: AiUsageByFeature;
};

const emptyBreakdown: AiUsageByFeature = { scans: 0, reports: 0, questions: 0 };
const limits = { accountDaily: 30, accountPerMinute: 8, appDaily: 100, appMonthly: 1000 };
const burstWindow = 60_000;
const zoneRetention = 48 * 60 * 60 * 1000;

function nextUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
}

function getSharedReset(dayRequests: number, monthRequests: number, now: Date, caps: typeof limits): number | undefined {
  if (monthRequests >= caps.appMonthly) return Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  if (dayRequests >= caps.appDaily) return nextUtcDay(now);
}

function resolveTimeZone(value: string | null | undefined): string {
  if (!value || !/^[A-Za-z0-9_+/-]{1,64}$/.test(value)) return 'UTC';
  try {
    const timeZone = new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone;
    return /^[+-]/.test(timeZone) ? 'UTC' : timeZone;
  } catch {
    return 'UTC';
  }
}

function nextLocalMidnight(now: Date, timeZone: string): number {
  if (timeZone === 'UTC') return nextUtcDay(now);
  const calendar = new Intl.DateTimeFormat('en', { timeZone, dateStyle: 'short' });
  const today = calendar.format(now);
  let lo = Math.floor(now.getTime() / 1000);
  let hi = lo + 36 * 60 * 60;
  // Find the calendar boundary without assuming a local day always lasts 24 hours.
  while (hi - lo > 1) {
    const middle = Math.floor((lo + hi) / 2);
    if (calendar.format(middle * 1000) === today) lo = middle;
    else hi = middle;
  }
  return hi * 1000;
}

function getAccountQuota(
  previous: AiAllowance | undefined, userId: string, now: Date, requestedZone?: string | null,
): AccountQuota {
  const stored = previous?.accountQuotas?.get(userId);
  if (stored && stored.resetsAt > now.getTime()) return stored;

  // Keep active accounts in the same zone so changing a device setting cannot reset the quota.
  const timeZone = stored && (stored.recentRequests.at(-1) ?? 0) + zoneRetention > now.getTime()
    ? stored.timeZone
    : resolveTimeZone(requestedZone);
  const legacy = !stored && previous?.day === now.toISOString().slice(0, 10) ? previous : undefined;
  return {
    used: legacy?.accounts.get(userId) ?? 0,
    byFeature: legacy?.accountFeatures?.get(userId) ?? emptyBreakdown,
    timeZone,
    resetsAt: nextLocalMidnight(now, timeZone),
    recentRequests: stored?.recentRequests ?? [],
  };
}

function getAppUsage(previous: AiAllowance | undefined, day: string) {
  return {
    dayRequests: previous?.day === day ? Array.from(previous.accounts.values()).reduce((sum, count) => sum + count, 0) : 0,
    monthRequests: previous?.day.startsWith(day.slice(0, 7)) ? previous.monthRequests : 0,
  };
}

export function readAllowanceUsage(
  previous: AiAllowance | undefined,
  userId: string,
  now = new Date(),
  caps = limits,
  timeZone?: string | null,
): AiUsage {
  const day = now.toISOString().slice(0, 10);
  const app = getAppUsage(previous, day);
  const sharedReset = getSharedReset(app.dayRequests, app.monthRequests, now, caps);
  const account = getAccountQuota(previous, userId, now, timeZone);
  return {
    used: account.used,
    limit: caps.accountDaily,
    resetsAt: new Date(account.resetsAt).toISOString(),
    timeZone: account.timeZone,
    ...(sharedReset && { sharedResetsAt: new Date(sharedReset).toISOString() }),
    byFeature: account.byFeature,
  };
}

export function reserveAllowance(
  previous: AiAllowance | undefined,
  userId: string,
  now = new Date(),
  caps = limits,
  feature?: AiFeature,
  timeZone?: string | null,
): { state: AiAllowance } | AiQuotaDenial {
  const day = now.toISOString().slice(0, 10);
  const timestamp = now.getTime();
  const current = previous?.day === day ? previous : undefined;
  const accounts = current?.accounts ?? new Map<string, number>();
  const { dayRequests, monthRequests } = getAppUsage(previous, day);
  const account = getAccountQuota(previous, userId, now, timeZone);
  const recentRequests = account.recentRequests.filter((request) => request > timestamp - burstWindow);

  const sharedReset = getSharedReset(dayRequests, monthRequests, now, caps);
  const blocks: { until: number; reason: AiQuotaDenial['reason'] }[] = [];
  if (sharedReset !== undefined) blocks.push({ until: sharedReset, reason: 'shared' });
  if (account.used >= caps.accountDaily) blocks.push({ until: account.resetsAt, reason: 'daily' });
  if (recentRequests.length >= caps.accountPerMinute) {
    blocks.push({ until: recentRequests[recentRequests.length - caps.accountPerMinute] + burstWindow, reason: 'burst' });
  }
  const block = blocks.sort((a, b) => b.until - a.until)[0];
  if (block) return { retryAfter: Math.ceil((block.until - timestamp) / 1000), reason: block.reason };

  const accountQuotas = new Map(previous?.accountQuotas);
  if (!current) {
    for (const [id, quota] of accountQuotas) {
      if ((quota.recentRequests.at(-1) ?? 0) + zoneRetention <= timestamp) accountQuotas.delete(id);
    }
  }
  const app = current?.appFeatures ?? emptyBreakdown;
  const state: AiAllowance = {
    day,
    monthRequests: monthRequests + 1,
    accounts: new Map(accounts).set(userId, (accounts.get(userId) ?? 0) + 1),
    accountFeatures: current?.accountFeatures,
    accountQuotas: accountQuotas.set(userId, {
      ...account,
      used: account.used + 1,
      byFeature: feature ? { ...account.byFeature, [feature]: account.byFeature[feature] + 1 } : account.byFeature,
      recentRequests: [...recentRequests, timestamp],
    }),
    appFeatures: feature ? { ...app, [feature]: app[feature] + 1 } : current?.appFeatures,
  };
  return { state };
}
