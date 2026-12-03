'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Dumbbell, Clock } from 'lucide-react';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { listWorkouts } from '@/lib/api';
import { formatDateIST } from '@/lib/format';
import { EmptyState } from '@/components/shared/EmptyState';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { WorkoutSession, WorkoutSet } from '@/types/domain';

export default function WorkoutsPage() {
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();
  const [sessions, setSessions] = useState<
    Array<WorkoutSession & { workout_sets: WorkoutSet[] }> | null
  >(null);

  useEffect(() => {
    if (!hydrated || !ctx.user) return;
    let active = true;
    listWorkouts()
      .then((res) => {
        if (active) setSessions(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hydrated, ctx.user?.id, dbVersion, ctx.user]);

  if (!hydrated || !sessions) return <MemberHomeSkeleton />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide">Workouts</h1>
          <p className="text-xs text-muted">Private to you · {sessions.length} sessions</p>
        </div>
        <Button size="sm" asChild>
          <Link href="/app/workouts/new">
            <Plus className="h-4 w-4" />
            Log Workout
          </Link>
        </Button>
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          title="No workouts logged yet"
          description="Log your sets, reps, and weights to track personal records over time."
          icon={<Dumbbell className="h-6 w-6" />}
          action={
            <Button asChild>
              <Link href="/app/workouts/new">Log your first workout</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const exerciseNames = new Set(s.workout_sets.map((st) => st.exercise_name));
            const volume = s.workout_sets.reduce(
              (sum, st) => sum + Number(st.weight_kg ?? 0) * Number(st.reps ?? 0),
              0,
            );
            return (
              <Link key={s.id} href={`/app/workouts/${s.id}`} className="block">
                <Card className="transition hover:border-accent/50">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-text">{s.title || 'Workout'}</p>
                        <p className="text-xs text-muted">
                          {formatDateIST(s.performed_on, 'EEE, d MMM yyyy')}
                        </p>
                      </div>
                      {s.duration_min && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-muted">
                          <Clock className="h-3 w-3" />
                          {s.duration_min}m
                        </span>
                      )}
                    </div>

                    {s.muscle_groups.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {s.muscle_groups.map((mg) => (
                          <span
                            key={mg}
                            className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent"
                          >
                            {mg}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 flex items-center gap-4 border-t border-border pt-2.5 text-xs text-muted">
                      <span>
                        <strong className="font-mono text-text">{exerciseNames.size}</strong>{' '}
                        exercises
                      </span>
                      <span>
                        <strong className="font-mono text-text">{s.workout_sets.length}</strong>{' '}
                        sets
                      </span>
                      <span>
                        <strong className="font-mono text-accent">
                          {Math.round(volume).toLocaleString('en-IN')}
                        </strong>{' '}
                        kg vol
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
