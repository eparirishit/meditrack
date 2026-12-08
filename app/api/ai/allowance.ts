export type AiAllowance = {
  day: string;
  monthRequests: number;
  accounts: Map<string, number>;
};

const limits = { accountDaily: 10, appDaily: 100, appMonthly: 1000 };

export function reserveAllowance(
  previous: AiAllowance | undefined,
  userId: string,
  now = new Date(),
  caps = limits
): { state: AiAllowance } | { retryAfter: number } {
  const day = now.toISOString().slice(0, 10);
  const month = day.slice(0, 7);
  const accounts = previous?.day === day ? previous.accounts : new Map<string, number>();
  const monthRequests = previous?.day.startsWith(month) ? previous.monthRequests : 0;
  const accountRequests = accounts.get(userId) ?? 0;
  const dayRequests = Array.from(accounts.values()).reduce((sum, count) => sum + count, 0);
  const year = now.getUTCFullYear();
  const monthIndex = now.getUTCMonth();

  if (monthRequests >= caps.appMonthly) {
    return { retryAfter: Math.ceil((Date.UTC(year, monthIndex + 1, 1) - now.getTime()) / 1000) };
  }
  if (accountRequests >= caps.accountDaily || dayRequests >= caps.appDaily) {
    return { retryAfter: Math.ceil((Date.UTC(year, monthIndex, now.getUTCDate() + 1) - now.getTime()) / 1000) };
  }
  return {
    state: {
      day,
      monthRequests: monthRequests + 1,
      accounts: new Map(accounts).set(userId, accountRequests + 1),
    },
  };
}
