import { format, startOfWeek, addDays } from 'date-fns';
import { toISTDate, todayISTString } from './format';

export interface WeekDot {
  date: string;
  label: string;
  checkedIn: boolean;
  isToday: boolean;
}

export function buildWeekDots(checkinDates: string[]): WeekDot[] {
  const todayStr = todayISTString();
  const today = toISTDate(todayStr);
  const monday = startOfWeek(today, { weekStartsOn: 1 });
  const set = new Set(checkinDates);

  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    const dateStr = format(d, 'yyyy-MM-dd');
    return {
      date: dateStr,
      label: format(d, 'EEEEE'), // M, T, W, T, F, S, S
      checkedIn: set.has(dateStr),
      isToday: dateStr === todayStr,
    };
  });
}

export function computeE1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}
