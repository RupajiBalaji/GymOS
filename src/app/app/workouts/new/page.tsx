'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/use-gymos';
import { getExercisesAndHistory } from '@/lib/api';
import { pickPrimaryMembership } from '@/lib/membership';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { NewWorkoutClient } from '@/components/member-app/NewWorkoutClient';
import type { Exercise, WorkoutSession, WorkoutSet } from '@/types/domain';

export default function NewWorkoutPage() {
  const { hydrated, ctx } = useAuth();
  const membership = pickPrimaryMembership(ctx.memberships);

  const [data, setData] = useState<{
    exercises: Exercise[];
    lastSetMap: Record<string, { reps: number | null; weight_kg: number | null }>;
    lastSession: (WorkoutSession & { workout_sets: WorkoutSet[] }) | null;
  } | null>(null);

  useEffect(() => {
    if (!hydrated || !ctx.user) return;
    let active = true;
    getExercisesAndHistory()
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hydrated, ctx.user?.id, ctx.user]);

  if (!hydrated || !data) return <MemberHomeSkeleton />;

  return (
    <NewWorkoutClient
      gymId={membership?.gym_id ?? null}
      initialExercises={data.exercises}
      lastSetMap={data.lastSetMap}
      lastSession={data.lastSession}
    />
  );
}
