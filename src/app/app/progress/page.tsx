'use client';

import { useEffect, useState } from 'react';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getProgressBundle } from '@/lib/api';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { ProgressClient } from '@/components/member-app/ProgressClient';
import type { BodyMetric, Checkin, MyStats, WorkoutSession, WorkoutSet } from '@/types/domain';

export default function ProgressPage() {
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();

  const [bundle, setBundle] = useState<{
    metrics: BodyMetric[];
    checkins: Checkin[];
    stats: MyStats;
    sets: WorkoutSet[];
    sessions: WorkoutSession[];
  } | null>(null);

  useEffect(() => {
    if (!hydrated || !ctx.user) return;
    let active = true;
    getProgressBundle()
      .then((res) => {
        if (active) setBundle(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hydrated, ctx.user?.id, dbVersion, ctx.user]);

  if (!hydrated || !bundle) return <MemberHomeSkeleton />;

  return (
    <ProgressClient
      metrics={bundle.metrics}
      checkins={bundle.checkins}
      stats={bundle.stats}
      sets={bundle.sets}
      sessions={bundle.sessions}
    />
  );
}
