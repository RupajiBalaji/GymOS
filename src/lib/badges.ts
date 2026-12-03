import type { Checkin, MyStats } from '@/types/database';
import { format, toZonedTime } from 'date-fns-tz';
import { parseISO } from 'date-fns';
import { IST_TZ } from './format';

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progress: number;
  target: number;
  icon: string;
}

export function computeBadges(params: {
  stats: MyStats;
  checkins: Checkin[];
  hasPr: boolean;
}): BadgeDef[] {
  const { stats, checkins, hasPr } = params;

  let earlyBirdCount = 0;
  let nightOwlCount = 0;

  for (const c of checkins) {
    try {
      const zoned = toZonedTime(parseISO(c.checked_in_at), IST_TZ);
      const hour = Number(format(zoned, 'H'));
      if (hour < 7) earlyBirdCount++;
      if (hour >= 20) nightOwlCount++;
    } catch {
      // ignore invalid timestamp
    }
  }

  return [
    {
      id: 'first-checkin',
      title: 'First Step',
      description: 'Complete your very first gym check-in',
      unlocked: stats.total_visits >= 1,
      progress: Math.min(stats.total_visits, 1),
      target: 1,
      icon: 'footprints',
    },
    {
      id: 'streak-7',
      title: '7-Day Streak',
      description: 'Check in 7 days in a row',
      unlocked: stats.longest_streak >= 7,
      progress: Math.min(stats.longest_streak, 7),
      target: 7,
      icon: 'flame',
    },
    {
      id: 'streak-30',
      title: '30-Day Streak',
      description: 'Check in 30 days in a row',
      unlocked: stats.longest_streak >= 30,
      progress: Math.min(stats.longest_streak, 30),
      target: 30,
      icon: 'zap',
    },
    {
      id: 'visits-50',
      title: 'Half Century',
      description: 'Reach 50 total gym check-ins',
      unlocked: stats.total_visits >= 50,
      progress: Math.min(stats.total_visits, 50),
      target: 50,
      icon: 'award',
    },
    {
      id: 'visits-100',
      title: 'Centurion',
      description: 'Reach 100 total gym check-ins',
      unlocked: stats.total_visits >= 100,
      progress: Math.min(stats.total_visits, 100),
      target: 100,
      icon: 'crown',
    },
    {
      id: 'early-bird',
      title: 'Early Bird',
      description: '10 check-ins before 7:00 AM IST',
      unlocked: earlyBirdCount >= 10,
      progress: Math.min(earlyBirdCount, 10),
      target: 10,
      icon: 'sunrise',
    },
    {
      id: 'night-owl',
      title: 'Night Owl',
      description: '10 check-ins after 8:00 PM IST',
      unlocked: nightOwlCount >= 10,
      progress: Math.min(nightOwlCount, 10),
      target: 10,
      icon: 'moon',
    },
    {
      id: 'iron-regular',
      title: 'Iron Regular',
      description: '12+ visits in the last 30 days',
      unlocked: stats.visits_30d >= 12,
      progress: Math.min(stats.visits_30d, 12),
      target: 12,
      icon: 'dumbbell',
    },
    {
      id: 'first-pr',
      title: 'First PR',
      description: 'Log a workout and set a personal record',
      unlocked: hasPr,
      progress: hasPr ? 1 : 0,
      target: 1,
      icon: 'trophy',
    },
  ];
}
