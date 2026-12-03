'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Trash2, Clock } from 'lucide-react';
import { toast } from 'sonner';
import type { WorkoutSession, WorkoutSet } from '@/types/database';
import { deleteWorkoutSession } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { formatDateIST } from '@/lib/format';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function WorkoutDetailClient({
  session,
}: {
  session: WorkoutSession & { workout_sets: WorkoutSet[] };
}) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const grouped = new Map<string, WorkoutSet[]>();
  for (const s of session.workout_sets) {
    const arr = grouped.get(s.exercise_name) ?? [];
    arr.push(s);
    grouped.set(s.exercise_name, arr);
  }

  const totalVolume = session.workout_sets.reduce(
    (sum, st) => sum + Number(st.weight_kg ?? 0) * Number(st.reps ?? 0),
    0,
  );

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteWorkoutSession(session.id);
      toast.success('Workout deleted');
      router.push('/app/workouts');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/app/workouts">
            <ArrowLeft className="h-4 w-4" />
            Workouts
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setDeleteOpen(true)}
          className="text-danger hover:text-danger"
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 space-y-2">
          <h1 className="font-display text-2xl font-bold text-text">
            {session.title || 'Workout'}
          </h1>
          <p className="text-xs text-muted">
            {formatDateIST(session.performed_on, 'EEEE, d MMM yyyy')}
          </p>
          <div className="flex flex-wrap gap-4 pt-2 text-xs text-muted">
            <span>
              <strong className="font-mono text-text">{session.workout_sets.length}</strong> sets
            </span>
            <span>
              <strong className="font-mono text-accent">
                {Math.round(totalVolume).toLocaleString('en-IN')}
              </strong>{' '}
              kg volume
            </span>
            {session.duration_min && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                <strong className="font-mono text-text">{session.duration_min}</strong> min
              </span>
            )}
          </div>
          {session.notes && <p className="pt-2 text-sm text-text">{session.notes}</p>}
        </CardContent>
      </Card>

      {Array.from(grouped.entries()).map(([exName, sets]) => (
        <Card key={exName}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{exName}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {sets
              .sort((a, b) => a.set_no - b.set_no)
              .map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-[8px] bg-surface-2 px-3 py-2 text-xs"
                >
                  <span className="font-mono text-muted">Set {s.set_no}</span>
                  <span className="font-mono font-semibold text-text">
                    {s.weight_kg ?? 0} kg × {s.reps ?? 0} reps
                  </span>
                </div>
              ))}
          </CardContent>
        </Card>
      ))}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Workout?"
        description="This permanently removes this workout session and its sets."
        confirmLabel="Delete"
        destructive
        pending={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
