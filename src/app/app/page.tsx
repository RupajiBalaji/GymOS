'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Flame,
  Dumbbell,
  Utensils,
  Scale,
  Megaphone,
  ArrowRightLeft,
  QrCode,
  AlertCircle,
  Clock,
  ScanLine,
} from 'lucide-react';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getMemberHomeBundle } from '@/lib/api';
import { pickPrimaryMembership } from '@/lib/membership';
import { buildWeekDots } from '@/lib/streaks';
import { daysLeft, formatDateIST, nowIST } from '@/lib/format';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Ring } from '@/components/shared/Ring';
import { CrowdMeter } from '@/components/shared/CrowdMeter';
import { EmptyState } from '@/components/shared/EmptyState';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { Announcement, DietTarget, Gym, MyStats } from '@/types/domain';

function getGreeting(): string {
  const hr = nowIST().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function MemberHomePage() {
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();
  const membership = pickPrimaryMembership(ctx.memberships);

  const [bundle, setBundle] = useState<{
    stats: MyStats;
    recentCheckinDates: string[];
    caloriesToday: number;
    waterMlToday: number;
    target: DietTarget;
    gym: Gym | null;
    announcements: Announcement[];
    crowd: number | null;
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated || !ctx.user) return;
    let active = true;
    setLoadError(null);
    getMemberHomeBundle(membership)
      .then((res) => {
        if (active) setBundle(res);
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Failed to load home data');
      });
    return () => {
      active = false;
    };
  }, [hydrated, ctx.user?.id, membership?.id, membership?.membership_state, dbVersion, ctx.user, membership]);

  if (loadError) {
    return (
      <div className="rounded-[14px] border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
        {loadError}
      </div>
    );
  }
  if (!hydrated || !ctx.user || !bundle) {
    return <MemberHomeSkeleton />;
  }

  const fullName = ctx.profile?.full_name || 'Athlete';
  const firstName = fullName.split(' ')[0];
  const weekDots = buildWeekDots(bundle.recentCheckinDates);

  const left = daysLeft(membership?.current_ends_on);
  const calProgress = bundle.target.calories > 0 ? bundle.caloriesToday / bundle.target.calories : 0;
  const waterProgress = bundle.target.water_ml > 0 ? bundle.waterMlToday / bundle.target.water_ml : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-text">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-xs text-muted">{formatDateIST(new Date(), 'EEEE, d MMMM')}</p>
        </div>
        <Button size="sm" asChild>
          <Link href="/app/scan">
            <ScanLine className="h-4 w-4" />
            Scan QR
          </Link>
        </Button>
      </div>

      {!membership ? (
        <EmptyState
          title="No Gym Linked Yet"
          description={`Ask your gym desk to add your email (${ctx.user.email}) — your pass links automatically.`}
          icon={<QrCode className="h-6 w-6" />}
        />
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-border bg-surface bg-gym-hatch p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                {bundle.gym?.name ?? 'My Gym'} {bundle.gym?.city ? `· ${bundle.gym.city}` : ''}
              </p>
              <h2 className="mt-0.5 font-display text-2xl font-bold text-text">
                {membership.full_name}
              </h2>
            </div>
            <StatusBadge status={membership.membership_state} />
          </div>

          <div className="my-4 ticket-divider" />

          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted">Current Plan</p>
              <p className="font-semibold text-text">
                {membership.current_plan ?? 'No active plan'}
              </p>
              <p className="font-mono text-xs text-muted">
                {membership.current_ends_on
                  ? `Valid till ${formatDateIST(membership.current_ends_on)}`
                  : 'Ask desk to activate'}
              </p>
            </div>
            <Ring
              progress={left !== null ? Math.max(0, Math.min(1, left / 30)) : 0}
              label={left !== null ? Math.max(0, left) : '—'}
              sublabel="days"
              colorClass={
                membership.membership_state === 'expired'
                  ? 'stroke-danger'
                  : membership.membership_state === 'expiring'
                    ? 'stroke-ember'
                    : 'stroke-accent'
              }
            />
          </div>

          <div aria-hidden="true" className="mt-4 flex h-3 w-full items-center gap-0.5 opacity-25">
            {Array.from({ length: 28 }).map((_, i) => (
              <div
                key={i}
                className="h-full bg-text"
                style={{ width: i % 3 === 0 ? '4px' : i % 2 === 0 ? '2px' : '1px' }}
              />
            ))}
          </div>

          {membership.membership_state === 'expiring' && (
            <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-ember-soft px-3 py-2 text-xs font-medium text-ember">
              <Clock className="h-4 w-4 shrink-0" />
              <span>
                Expires in {left === 0 ? '0 days (today)' : `${left} days`} — renew at the desk.
              </span>
            </div>
          )}

          {membership.membership_state === 'expired' && (
            <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Plan expired. Renew at the front desk to check in.</span>
            </div>
          )}

          {membership.membership_state === 'pending' && (
            <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-info-soft px-3 py-2 text-xs font-medium text-info">
              <Clock className="h-4 w-4 shrink-0" />
              <span>Waiting for {bundle.gym?.name ?? 'the gym'} desk to activate your plan.</span>
            </div>
          )}
        </div>
      )}

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-ember animate-flame" />
              <div>
                <p className="font-display text-lg font-bold leading-none text-text">
                  {bundle.stats.current_streak > 0
                    ? `Nice one. Day ${bundle.stats.current_streak} 🔥`
                    : 'Start your streak'}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Best: {bundle.stats.longest_streak} days · {bundle.stats.total_visits} total visits
                </p>
              </div>
            </div>
            <Link
              href="/app/scan"
              className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] text-accent hover:underline"
            >
              <QrCode className="h-3 w-3" />
              Check in
            </Link>
          </div>

          <div className="grid grid-cols-7 gap-1.5 pt-1">
            {weekDots.map((dot) => (
              <div key={dot.date} className="flex flex-col items-center gap-1">
                <span className="text-[10px] font-medium text-muted">{dot.label}</span>
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full border font-mono text-xs font-semibold',
                    dot.checkedIn
                      ? 'border-accent bg-accent text-accent-contrast'
                      : dot.isToday
                        ? 'border-accent/60 bg-surface-2 text-text'
                        : 'border-border bg-surface-2/50 text-muted',
                  )}
                >
                  {dot.checkedIn ? '✓' : ''}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/app/diet"
          className="rounded-[14px] border border-border bg-surface p-4 transition hover:border-accent/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Calories
            </span>
            <Ring progress={calProgress} size={36} strokeWidth={4} />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-text tabular-nums">
            {bundle.caloriesToday}
          </p>
          <p className="text-xs text-muted">/ {bundle.target.calories} kcal</p>
        </Link>

        <Link
          href="/app/diet"
          className="rounded-[14px] border border-border bg-surface p-4 transition hover:border-accent/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Water
            </span>
            <Ring progress={waterProgress} size={36} strokeWidth={4} colorClass="stroke-info" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-text tabular-nums">
            {bundle.waterMlToday} <span className="text-xs font-normal text-muted">ml</span>
          </p>
          <p className="text-xs text-muted">/ {bundle.target.water_ml} ml</p>
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <Button variant="secondary" size="touch" className="flex-col h-auto py-3 gap-1.5" asChild>
          <Link href="/app/workouts/new">
            <Dumbbell className="h-5 w-5 text-accent" />
            <span className="text-xs">Log Workout</span>
          </Link>
        </Button>
        <Button variant="secondary" size="touch" className="flex-col h-auto py-3 gap-1.5" asChild>
          <Link href="/app/diet">
            <Utensils className="h-5 w-5 text-ember" />
            <span className="text-xs">Add Meal</span>
          </Link>
        </Button>
        <Button variant="secondary" size="touch" className="flex-col h-auto py-3 gap-1.5" asChild>
          <Link href="/app/progress">
            <Scale className="h-5 w-5 text-info" />
            <span className="text-xs">Log Weight</span>
          </Link>
        </Button>
      </div>

      {bundle.gym && bundle.crowd !== null && (
        <Card>
          <CardContent className="p-4">
            <p className="mb-2 font-display text-sm font-semibold tracking-wider text-muted">
              GYM LIVE
            </p>
            <CrowdMeter inGym={bundle.crowd} capacity={bundle.gym.capacity} />
          </CardContent>
        </Card>
      )}

      {bundle.announcements.length > 0 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2 text-accent">
              <Megaphone className="h-4 w-4" />
              <p className="font-display text-sm font-semibold tracking-wider">ANNOUNCEMENTS</p>
            </div>
            <ul className="space-y-2.5">
              {bundle.announcements.map((a) => (
                <li key={a.id} className="border-l-2 border-accent pl-3">
                  <p className="text-sm font-semibold text-text">{a.title}</p>
                  {a.body && <p className="text-xs text-muted">{a.body}</p>}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {membership && membership.state === 'active' && (
        <div className="pt-2 text-center">
          <Link
            href="/app/shift"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-accent"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            Moving to another gym? Request a shift
          </Link>
        </div>
      )}
    </div>
  );
}
