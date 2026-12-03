import { format, formatDistanceToNow, differenceInCalendarDays, parseISO } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';

export const IST_TZ = 'Asia/Kolkata';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(paise: number, showDecimals = false): string {
  const rupees = paise / 100;
  if (showDecimals || paise % 100 !== 0) {
    return inrDecimalFormatter.format(rupees);
  }
  return inrFormatter.format(rupees);
}

export function rupeesToPaise(rupees: number | string): number {
  const num = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export function nowIST(): Date {
  return toZonedTime(new Date(), IST_TZ);
}

export function todayISTString(): string {
  return format(nowIST(), 'yyyy-MM-dd');
}

export function toISTDate(dateInput: string | Date): Date {
  if (typeof dateInput === 'string') {
    // If date-only YYYY-MM-DD, parse safely as local date
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
      const [y, m, d] = dateInput.split('-').map(Number);
      return new Date(y, m - 1, d);
    }
    return toZonedTime(parseISO(dateInput), IST_TZ);
  }
  return toZonedTime(dateInput, IST_TZ);
}

export function formatDateIST(dateInput: string | Date | null | undefined, pattern = 'd MMM yyyy'): string {
  if (!dateInput) return '—';
  try {
    return format(toISTDate(dateInput), pattern);
  } catch {
    return '—';
  }
}

export function formatTimeIST(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  try {
    return format(toZonedTime(typeof dateInput === 'string' ? parseISO(dateInput) : dateInput, IST_TZ), 'h:mm a');
  } catch {
    return '—';
  }
}

export function formatDateTimeIST(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  try {
    return format(
      toZonedTime(typeof dateInput === 'string' ? parseISO(dateInput) : dateInput, IST_TZ),
      'd MMM yyyy, h:mm a',
    );
  } catch {
    return '—';
  }
}

export function formatRelative(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return 'Never';
  try {
    const d = typeof dateInput === 'string' ? parseISO(dateInput) : dateInput;
    return formatDistanceToNow(d, { addSuffix: true });
  } catch {
    return '—';
  }
}

export function daysLeft(endsOn: string | null | undefined): number | null {
  if (!endsOn) return null;
  const end = toISTDate(endsOn);
  const today = toISTDate(todayISTString());
  return differenceInCalendarDays(end, today);
}

export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '—';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return phone;
}

export function formatDurationDays(days: number): string {
  if (days === 30) return '1 month (30 d)';
  if (days === 90) return '3 months (90 d)';
  if (days === 180) return '6 months (180 d)';
  if (days === 365) return '1 year (365 d)';
  return `${days} days`;
}

export function computeEndDate(startsOn: string, durationDays: number): string {
  const start = toISTDate(startsOn);
  const end = new Date(start);
  end.setDate(end.getDate() + durationDays - 1);
  return format(end, 'yyyy-MM-dd');
}

export function computeDefaultStartDate(currentEndsOn: string | null | undefined): string {
  const todayStr = todayISTString();
  if (!currentEndsOn) return todayStr;
  if (currentEndsOn >= todayStr) {
    const d = toISTDate(currentEndsOn);
    d.setDate(d.getDate() + 1);
    return format(d, 'yyyy-MM-dd');
  }
  return todayStr;
}
