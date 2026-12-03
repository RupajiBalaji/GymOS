'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-gymos';
import { getWorkoutDetail } from '@/lib/api';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { EmptyState } from '@/components/shared/EmptyState';
import { WorkoutDetailClient } from '@/components/member-app/WorkoutDetailClient';
import type { WorkoutSession, WorkoutSet } from '@/types/domain';

export default function WorkoutDetailPage() {
  const params = useParams<{ id: string }>();
  const { hydrated, ctx } = useAuth();
  const [session, setSession] = useState<(WorkoutSession & { workout_sets: WorkoutSet[] }) | null>(
    null,
  );
  const [notFoundState, setNotFoundState] = useState(false);

  useEffect(() => {
    if (!hydrated || !ctx.user) return;
    let active = true;
    getWorkoutDetail(params.id)
      .then((res) => {
        if (!active) return;
        if (!res) setNotFoundState(true);
        else setSession(res);
      })
      .catch(() => setNotFoundState(true));
    return () => {
      active = false;
    };
  }, [hydrated, ctx.user?.id, params.id, ctx.user]);

  if (!hydrated || (!session && !notFoundState)) return <MemberHomeSkeleton />;
  if (notFoundState || !session) {
    return <EmptyState title="Workout Not Found" description="This workout session does not exist." />;
  }

  return <WorkoutDetailClient session={session} />;
}
