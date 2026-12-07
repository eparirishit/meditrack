import {
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
  startOfDay,
} from 'date-fns';

export interface Medicine {
  id: string;
  name: string;
  expiry: string;
  purpose: string;
  quantity?: string;
  manufacturer?: string;
  notes?: string;
  aiDetails?: string;
  dosageSchedule?: string[];
  reminderDaysBeforeExpiry?: number;
  userId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MedicineFormValues {
  name: string;
  expiry: string;
  purpose: string;
  quantity: string;
  manufacturer: string;
  notes: string;
  reminderDaysBeforeExpiry: number;
}

export type ExpiryStatus = 'expired' | 'soon' | 'good';

export function parseExpiryDate(expiry: string): Date | null {
  if (!expiry) return null;
  const parsed = parseISO(expiry);
  return isValid(parsed) ? startOfDay(parsed) : null;
}

export function getExpiryStatus(
  expiry: string,
  warningWindowDays = 30
): ExpiryStatus {
  const expiryDate = parseExpiryDate(expiry);
  if (!expiryDate) return 'good';

  const today = startOfDay(new Date());
  const daysLeft = differenceInCalendarDays(expiryDate, today);

  if (daysLeft < 0) return 'expired';
  if (daysLeft <= warningWindowDays) return 'soon';
  return 'good';
}

export function getDaysRemaining(expiry: string): number | null {
  const expiryDate = parseExpiryDate(expiry);
  if (!expiryDate) return null;
  return differenceInCalendarDays(expiryDate, startOfDay(new Date()));
}

export function formatExpiryDate(expiry: string): string {
  const parsed = parseExpiryDate(expiry);
  if (!parsed) return expiry || 'No date';
  return format(parsed, 'MMM d, yyyy');
}

export function formatRelativeExpiry(expiry: string): string {
  const days = getDaysRemaining(expiry);
  if (days === null) return 'Unknown expiry';
  if (days < 0) {
    const abs = Math.abs(days);
    return abs === 1 ? 'Expired 1 day ago' : `Expired ${abs} days ago`;
  }
  if (days === 0) return 'Expires today';
  if (days === 1) return 'Expires tomorrow';
  return `${days}d remaining`;
}

export function getStatusDotVariant(
  status: ExpiryStatus
): 'error' | 'warning' | 'success' {
  if (status === 'expired') return 'error';
  if (status === 'soon') return 'warning';
  return 'success';
}

export function getStatusLabel(status: ExpiryStatus): string {
  if (status === 'expired') return 'Expired';
  if (status === 'soon') return 'Expiring soon';
  return 'Good';
}
