'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, Phone, Megaphone, ArrowRightLeft } from 'lucide-react';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getMemberGymBundle } from '@/lib/api';
import { pickPrimaryMembership } from '@/lib/membership';
import { formatDateIST, formatINR, formatTimeIST } from '@/lib/format';
import { CrowdMeter } from '@/components/shared/CrowdMeter';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Announcement, Checkin, Gym, Subscription } from '@/types/domain';

export default function MemberGymPage() {
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();
  const membership = pickPrimaryMembership(ctx.memberships);

  const [bundle, setBundle] = useState<{
    gym: Gym;
    subscriptions: Subscription[];
    checkins: Checkin[];
    announcements: Announcement[];
    crowd: number;
  } | null>(null);

  useEffect(() => {
    if (!hydrated || !membership) return;
    let active = true;
    getMemberGymBundle(membership)
      .then((res) => {
        if (active) setBundle(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hydrated, membership?.id, dbVersion, membership]);

  if (!hydrated) return <MemberHomeSkeleton />;

  if (!membership) {
    return (
      <EmptyState
        title="No Gym Linked"
        description={`Ask your gym desk to register your email (${ctx.user?.email}).`}
      />
    );
  }

  if (!bundle) return <MemberHomeSkeleton />;

  const { gym, subscriptions, checkins, announcements, crowd } = bundle;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold tracking-wide">My Gym</h1>
        <StatusBadge status={membership.membership_state} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{gym.name}</CardTitle>
          <CardDescription>{gym.city}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {gym.address && <p className="text-muted">{gym.address}</p>}
          <div className="flex flex-wrap gap-2">
            {gym.phone && (
              <Button variant="outline" size="sm" asChild>
                <a href={`tel:${gym.phone}`}>
                  <Phone className="h-3.5 w-3.5" />
                  {gym.phone}
                </a>
              </Button>
            )}
            {gym.lat && gym.lng && (
              <Button variant="outline" size="sm" asChild>
                <a
                  href={`https://maps.google.com/?q=${gym.lat},${gym.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Open Map
                </a>
              </Button>
            )}
            {membership.state === 'active' && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/app/shift">
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  Shift Gym
                </Link>
              </Button>
            )}
          </div>
          <CrowdMeter inGym={crowd} capacity={gym.capacity} className="pt-2" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Plans &amp; Payments</CardTitle>
          <CardDescription>Recorded by gym desk</CardDescription>
        </CardHeader>
        <CardContent>
          {subscriptions.length === 0 ? (
            <p className="text-sm text-muted">No plans recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {subscriptions.map((s) => (
                <li
                  key={s.id}
                  className={`flex items-center justify-between py-2.5 text-sm ${
                    s.is_void ? 'opacity-50 line-through' : ''
                  }`}
                >
                  <div>
                    <p className="font-semibold text-text">{s.plan_name}</p>
                    <p className="font-mono text-xs text-muted">
                      {formatDateIST(s.starts_on)} → {formatDateIST(s.ends_on)} ·{' '}
                      <span className="uppercase">{s.payment_mode}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-semibold text-accent">
                      {formatINR(s.amount_paise)}
                    </p>
                    {s.is_void && <span className="text-[11px] text-danger">Cancelled</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Attendance History</CardTitle>
          <CardDescription>Recent visits at {gym.name}</CardDescription>
        </CardHeader>
        <CardContent>
          {checkins.length === 0 ? (
            <p className="text-sm text-muted">No check-ins yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {checkins.slice(0, 15).map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2 text-xs">
                  <span className="font-medium text-text">
                    {formatDateIST(c.checkin_date, 'EEE, d MMM yyyy')}
                  </span>
                  <span className="font-mono text-muted">
                    {formatTimeIST(c.checked_in_at)} · {c.method.toUpperCase()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-accent" />
            <CardTitle>Announcements</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {announcements.length === 0 ? (
            <p className="text-sm text-muted">No announcements from your gym.</p>
          ) : (
            <ul className="space-y-3">
              {announcements.map((a) => (
                <li key={a.id} className="border-l-2 border-accent pl-3">
                  <p className="text-sm font-semibold text-text">{a.title}</p>
                  {a.body && <p className="text-xs text-muted">{a.body}</p>}
                  <p className="mt-1 text-[11px] text-muted">{formatDateIST(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
