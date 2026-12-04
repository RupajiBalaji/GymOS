'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Users,
  ScanLine,
  Activity,
  Clock,
  UserPlus,
  TrendingUp,
  QrCode,
  ArrowUpRight,
} from 'lucide-react';
import { useAuth, useDbVersion, useGym } from '@/hooks/use-gymos';
import { gymDashboard } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { CrowdMeter } from '@/components/shared/CrowdMeter';
import { DashboardSkeleton } from '@/components/shared/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DailyCheckinsAreaChart,
  PeakHoursHeatmap,
  ChurnReasonsChart,
} from '@/components/charts/DashboardCharts';
import { LiveCheckinFeed, type FeedItem } from '@/components/members/LiveCheckinFeed';
import { WhatsAppButton } from '@/components/shared/WhatsAppButton';
import { daysLeft, formatDateIST, formatRelative } from '@/lib/format';
import type { GymAtRiskMember, GymDashboardData, GymPeakHour, MemberOverview } from '@/types/domain';

export default function GymDashboardPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { hydrated } = useAuth();
  const dbVersion = useDbVersion();

  const [bundle, setBundle] = useState<{
    dashboard: GymDashboardData;
    peakHours: GymPeakHour[];
    atRisk: GymAtRiskMember[];
    expiringMembers: MemberOverview[];
    recentCheckins: FeedItem[];
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const { gym } = useGym(slug);

  useEffect(() => {
    if (!gym) return;
    let active = true;
    setLoadError(null);
    gymDashboard(gym.id)
      .then((res) => {
        if (active) setBundle(res);
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Failed to load dashboard');
      });
    return () => {
      active = false;
    };
  }, [gym?.id, dbVersion, gym]);

  if (loadError) {
    return (
      <div className="rounded-[14px] border border-danger/30 bg-danger-soft p-6 text-sm text-danger">
        {loadError}
      </div>
    );
  }

  if (!hydrated || !gym || !bundle) {
    return <DashboardSkeleton />;
  }

  const { dashboard, peakHours, atRisk, expiringMembers, recentCheckins } = bundle;
  const base = `/gym/${slug}`;
  const movementTotal = Math.max(
    1,
    dashboard.new_30d + dashboard.shifted_in_30d + dashboard.shifted_out_30d + dashboard.removed_30d,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`${gym.name} · ${gym.city ?? 'Live overview'}`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`${base}/qr`}>
                <QrCode className="h-4 w-4" />
                QR Poster
              </Link>
            </Button>
            <Button asChild>
              <Link href={`${base}/members/new`}>
                <UserPlus className="h-4 w-4" />
                Add Member
              </Link>
            </Button>
          </>
        }
      />

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Active Members"
          value={dashboard.active_members}
          accent="lime"
          href={`${base}/members`}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Check-ins Today"
          value={dashboard.checkins_today}
          href={`${base}/checkins`}
          icon={<ScanLine className="h-4 w-4" />}
        />
        <StatCard
          label="In Gym Now"
          value={dashboard.in_gym_now}
          icon={<Activity className="h-4 w-4" />}
        >
          <CrowdMeter inGym={dashboard.in_gym_now} capacity={gym.capacity} className="mt-2" />
        </StatCard>
        <StatCard
          label="Expiring 7d"
          value={dashboard.expiring_7d}
          accent={dashboard.expiring_7d > 0 ? 'ember' : 'default'}
          href={`${base}/renewals?window=7`}
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          label="Pending Activation"
          value={dashboard.pending}
          accent={dashboard.pending > 0 ? 'info' : 'default'}
          href={`${base}/shifts`}
          icon={<ArrowUpRight className="h-4 w-4" />}
        />
        <StatCard
          label="Retention 30d"
          value={dashboard.retention_30d}
          suffix="%"
          icon={<TrendingUp className="h-4 w-4" />}
        />
      </div>

      {/* Row 2: Area chart + Member movement */}
      <div className="grid gap-4 lg:grid-cols-3">
        <DailyCheckinsAreaChart data={dashboard.daily_checkins} />

        <Card>
          <CardHeader>
            <CardTitle>Member Movement (30 d)</CardTitle>
            <CardDescription>Joins, shifts &amp; removals</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[10px] bg-surface-2 p-3">
                <p className="text-xs text-muted">New Joins</p>
                <p className="mt-1 font-mono text-2xl font-bold text-success">
                  +{dashboard.new_30d}
                </p>
              </div>
              <div className="rounded-[10px] bg-surface-2 p-3">
                <p className="text-xs text-muted">Shifted In</p>
                <p className="mt-1 font-mono text-2xl font-bold text-info">
                  +{dashboard.shifted_in_30d}
                </p>
              </div>
              <div className="rounded-[10px] bg-surface-2 p-3">
                <p className="text-xs text-muted">Shifted Out</p>
                <p className="mt-1 font-mono text-2xl font-bold text-ember">
                  -{dashboard.shifted_out_30d}
                </p>
              </div>
              <div className="rounded-[10px] bg-surface-2 p-3">
                <p className="text-xs text-muted">Removed</p>
                <p className="mt-1 font-mono text-2xl font-bold text-danger">
                  -{dashboard.removed_30d}
                </p>
              </div>
            </div>

            <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className="bg-success"
                style={{ width: `${(dashboard.new_30d / movementTotal) * 100}%` }}
                title={`New: ${dashboard.new_30d}`}
              />
              <div
                className="bg-info"
                style={{ width: `${(dashboard.shifted_in_30d / movementTotal) * 100}%` }}
                title={`Shifted in: ${dashboard.shifted_in_30d}`}
              />
              <div
                className="bg-ember"
                style={{ width: `${(dashboard.shifted_out_30d / movementTotal) * 100}%` }}
                title={`Shifted out: ${dashboard.shifted_out_30d}`}
              />
              <div
                className="bg-danger"
                style={{ width: `${(dashboard.removed_30d / movementTotal) * 100}%` }}
                title={`Removed: ${dashboard.removed_30d}`}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Peak hours heatmap + Churn reasons */}
      <div className="grid gap-4 lg:grid-cols-3">
        <PeakHoursHeatmap data={peakHours} />
        <ChurnReasonsChart data={dashboard.churn_reasons} />
      </div>

      {/* Row 4: Renewals due + At-risk + Live check-in feed */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Renewals Due (7 d)</CardTitle>
              <CardDescription>Members expiring soon</CardDescription>
            </div>
            <Link href={`${base}/renewals`} className="text-xs font-semibold text-accent hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {expiringMembers.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No renewals due in the next 7 days.</p>
            ) : (
              <ul className="divide-y divide-border">
                {expiringMembers.slice(0, 6).map((m) => {
                  const left = daysLeft(m.current_ends_on);
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <Link
                          href={`${base}/members/${m.id}`}
                          className="block truncate text-sm font-medium text-text hover:text-accent"
                        >
                          {m.full_name}
                        </Link>
                        <p className="text-xs text-muted">
                          {m.current_plan} · ends {formatDateIST(m.current_ends_on, 'd MMM')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded-full bg-ember-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-ember">
                          {left === 0 ? 'Today' : `${left}d`}
                        </span>
                        <WhatsAppButton
                          phone={m.phone}
                          label=""
                          message={`Hi ${m.full_name.split(' ')[0]}, your ${gym.name} plan (${m.current_plan}) expires on ${formatDateIST(m.current_ends_on)}. Renew at the front desk!`}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>At-Risk Members</CardTitle>
            <CardDescription>No check-in in 14+ days</CardDescription>
          </CardHeader>
          <CardContent>
            {atRisk.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No at-risk members right now.</p>
            ) : (
              <ul className="divide-y divide-border">
                {atRisk.slice(0, 6).map((m) => (
                  <li key={m.member_id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <Link
                        href={`${base}/members/${m.member_id}`}
                        className="block truncate text-sm font-medium text-text hover:text-accent"
                      >
                        {m.full_name}
                      </Link>
                      <p className="text-xs text-muted">
                        Last visit: {m.last_checkin_at ? formatRelative(m.last_checkin_at) : 'Never'}
                      </p>
                    </div>
                    <WhatsAppButton
                      phone={m.phone}
                      label="Nudge"
                      message={`Hi ${m.full_name.split(' ')[0]}, we miss you at ${gym.name}! 💪 Hope to see you on the floor soon.`}
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <LiveCheckinFeed slug={slug} initialItems={recentCheckins} />
      </div>
    </div>
  );
}
