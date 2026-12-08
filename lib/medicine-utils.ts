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

export type ExpiryStatus = 'expired' | 'soon' | 'good' | 'unknown';
export const LEGACY_EXPIRY_REMINDER_DAYS = 30;

export function getLocalDay(date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function parseExpiryDate(expiry: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(expiry)) return null;
  const parsed = parseISO(expiry);
  return isValid(parsed) ? startOfDay(parsed) : null;
}

export function getExpiryStatus(
  expiry: string,
  warningWindowDays = LEGACY_EXPIRY_REMINDER_DAYS,
  today = new Date()
): ExpiryStatus {
  const daysLeft = getDaysRemaining(expiry, today);
  if (daysLeft === null) return 'unknown';
  if (daysLeft < 0) return 'expired';
  if (daysLeft <= warningWindowDays) return 'soon';
  return 'good';
}

export function getDaysRemaining(expiry: string, today = new Date()): number | null {
  const expiryDate = parseExpiryDate(expiry);
  if (!expiryDate) return null;
  return differenceInCalendarDays(expiryDate, today);
}

export function formatExpiryDate(expiry: string): string {
  const parsed = parseExpiryDate(expiry);
  if (!parsed) return expiry || 'No date';
  return format(parsed, 'MMM d, yyyy');
}

export function formatRelativeExpiry(expiry: string, today = new Date()): string {
  const days = getDaysRemaining(expiry, today);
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
): 'error' | 'warning' | 'success' | 'neutral' {
  if (status === 'expired') return 'error';
  if (status === 'soon') return 'warning';
  if (status === 'unknown') return 'neutral';
  return 'success';
}

export function getStatusLabel(status: ExpiryStatus): string {
  if (status === 'expired') return 'Expired';
  if (status === 'soon') return 'Expiring soon';
  if (status === 'unknown') return 'Unknown expiry';
  return 'Good';
}
