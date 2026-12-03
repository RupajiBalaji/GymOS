'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Copy, Play, Square, Trophy, RotateCcw, Search } from 'lucide-react';
import { toast } from 'sonner';
import type { Exercise, WorkoutSession, WorkoutSet } from '@/types/database';
import {
  createCustomExercise,
  saveWorkoutSession,
} from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { todayISTString } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const MUSCLE_GROUPS = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio'];

const PRESETS: Record<string, { title: string; muscles: string[] }> = {
  Push: { title: 'Push Day', muscles: ['Chest', 'Shoulders', 'Arms'] },
  Pull: { title: 'Pull Day', muscles: ['Back', 'Arms'] },
  Legs: { title: 'Leg Day', muscles: ['Legs', 'Core'] },
  Upper: { title: 'Upper Body', muscles: ['Chest', 'Back', 'Shoulders', 'Arms'] },
  Full: { title: 'Full Body', muscles: ['Chest', 'Back', 'Legs'] },
};

interface ExerciseBlock {
  exercise_id: string | null;
  exercise_name: string;
  sets: Array<{ reps: string; weight_kg: string }>;
}

export function NewWorkoutClient({
  gymId,
  initialExercises,
  lastSetMap,
  lastSession,
}: {
  gymId: string | null;
  initialExercises: Exercise[];
  lastSetMap: Record<string, { reps: number | null; weight_kg: number | null }>;
  lastSession: (WorkoutSession & { workout_sets: WorkoutSet[] }) | null;
}) {
  const router = useRouter();
  const [exercises, setExercises] = useState<Exercise[]>(initialExercises);
  const [performedOn, setPerformedOn] = useState(todayISTString());
  const [title, setTitle] = useState('');
  const [muscleGroups, setMuscleGroups] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [blocks, setBlocks] = useState<ExerciseBlock[]>([]);

  // Timer
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [durationMin, setDurationMin] = useState('');

  // Exercise picker
  const [pickerOpen, setPickerOpen] = useState(false);
  const [exSearch, setExSearch] = useState('');

  // Save & PR celebration
  const [saving, setSaving] = useState(false);
  const [prResult, setPrResult] = useState<{
    sessionId: string;
    prs: string[];
    totalVolume: number;
  } | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [timerRunning]);

  const toggleTimer = () => {
    if (timerRunning) {
      setTimerRunning(false);
      setDurationMin(String(Math.max(1, Math.round(elapsedSec / 60))));
    } else {
      setTimerRunning(true);
    }
  };

  const toggleMuscle = (mg: string) => {
    setMuscleGroups((prev) =>
      prev.includes(mg) ? prev.filter((x) => x !== mg) : [...prev, mg],
    );
  };

  const applyPreset = (key: string) => {
    const p = PRESETS[key];
    if (!p) return;
    setTitle(p.title);
    setMuscleGroups(p.muscles);
  };

  const repeatLastWorkout = () => {
    if (!lastSession) return;
    setTitle(lastSession.title ?? 'Workout');
    setMuscleGroups(lastSession.muscle_groups ?? []);
    const grouped = new Map<string, ExerciseBlock>();
    for (const s of lastSession.workout_sets) {
      const existing = grouped.get(s.exercise_name);
      const setItem = {
        reps: s.reps !== null ? String(s.reps) : '',
        weight_kg: s.weight_kg !== null ? String(s.weight_kg) : '',
      };
      if (existing) {
        existing.sets.push(setItem);
      } else {
        grouped.set(s.exercise_name, {
          exercise_id: s.exercise_id,
          exercise_name: s.exercise_name,
          sets: [setItem],
        });
      }
    }
    setBlocks(Array.from(grouped.values()));
    toast.success('Loaded exercises from your last workout');
  };

  const addExerciseBlock = (ex: Exercise) => {
    const last = lastSetMap[ex.name];
    setBlocks((prev) => [
      ...prev,
      {
        exercise_id: ex.id,
        exercise_name: ex.name,
        sets: [
          {
            reps: last?.reps ? String(last.reps) : '10',
            weight_kg: last?.weight_kg ? String(last.weight_kg) : '',
          },
        ],
      },
    ]);
    setPickerOpen(false);
    setExSearch('');
  };

  const handleCreateCustomExercise = async () => {
    if (exSearch.trim().length < 2) return;
    try {
      const created = await createCustomExercise({
        name: exSearch.trim(),
        muscle_group: muscleGroups[0] ?? 'Other',
      });
      setExercises((prev) => [...prev, created]);
      addExerciseBlock(created);
      toast.success(`Created "${created.name}"`);
    } catch (err) {
      toast.error(toUserMessage(err));
    }
  };

  const addSet = (blockIdx: number, copyPrev = false) => {
    setBlocks((prev) =>
      prev.map((b, i) => {
        if (i !== blockIdx) return b;
        const last = b.sets[b.sets.length - 1] ?? { reps: '10', weight_kg: '' };
        return {
          ...b,
          sets: [...b.sets, copyPrev ? { ...last } : { reps: '', weight_kg: '' }],
        };
      }),
    );
  };

  const updateSet = (
    blockIdx: number,
    setIdx: number,
    field: 'reps' | 'weight_kg',
    val: string,
  ) => {
    setBlocks((prev) =>
      prev.map((b, i) => {
        if (i !== blockIdx) return b;
        return {
          ...b,
          sets: b.sets.map((s, si) => (si === setIdx ? { ...s, [field]: val } : s)),
        };
      }),
    );
  };

  const removeSet = (blockIdx: number, setIdx: number) => {
    setBlocks((prev) =>
      prev
        .map((b, i) => {
          if (i !== blockIdx) return b;
          return { ...b, sets: b.sets.filter((_, si) => si !== setIdx) };
        })
        .filter((b) => b.sets.length > 0),
    );
  };

  const handleSave = async () => {
    const setsPayload: Array<{
      exercise_id: string | null;
      exercise_name: string;
      set_no: number;
      reps: number | null;
      weight_kg: number | null;
    }> = [];
    for (const b of blocks) {
      b.sets.forEach((s, idx) => {
        setsPayload.push({
          exercise_id: b.exercise_id,
          exercise_name: b.exercise_name,
          set_no: idx + 1,
          reps: s.reps ? Number(s.reps) : null,
          weight_kg: s.weight_kg ? Number(s.weight_kg) : null,
        });
      });
    }

    if (setsPayload.length === 0) {
      toast.error('Add at least one exercise & set.');
      return;
    }

    setSaving(true);
    try {
      const res = await saveWorkoutSession({
        gym_id: gymId,
        performed_on: performedOn,
        title: title || muscleGroups.join(' / ') || 'Workout',
        muscle_groups: muscleGroups,
        duration_min: durationMin ? Number(durationMin) : null,
        notes,
        sets: setsPayload,
      });

      if (res.prs.length > 0) {
        setPrResult(res);
      } else {
        toast.success('Workout saved!');
        router.push(`/app/workouts/${res.sessionId}`);
      }
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const filteredExercises = exercises.filter((e) =>
    e.name.toLowerCase().includes(exSearch.trim().toLowerCase()),
  );

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-2xl font-bold tracking-wide">Log Workout</h1>
        {lastSession && blocks.length === 0 && (
          <Button type="button" variant="outline" size="sm" onClick={repeatLastWorkout}>
            <RotateCcw className="h-3.5 w-3.5" />
            Repeat Last
          </Button>
        )}
      </div>

      {/* Presets & Muscle Chips */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {Object.keys(PRESETS).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-text hover:border-accent cursor-pointer"
            >
              {key}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MUSCLE_GROUPS.map((mg) => {
            const active = muscleGroups.includes(mg);
            return (
              <button
                key={mg}
                type="button"
                onClick={() => toggleMuscle(mg)}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface-2 text-muted',
                )}
              >
                {mg}
              </button>
            );
          })}
        </div>
      </div>

      {/* Date, Title, Timer */}
      <Card>
        <CardContent className="grid grid-cols-2 gap-3 p-4">
          <div className="col-span-2 space-y-1">
            <Label htmlFor="w-title">Session Title</Label>
            <Input
              id="w-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Push Day, Upper Body…"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="w-date">Date</Label>
            <Input
              id="w-date"
              type="date"
              value={performedOn}
              onChange={(e) => setPerformedOn(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="w-dur">Duration (min)</Label>
            <div className="flex gap-1.5">
              <Input
                id="w-dur"
                type="number"
                min={1}
                max={600}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                placeholder="45"
              />
              <Button
                type="button"
                variant={timerRunning ? 'ember' : 'outline'}
                size="icon"
                onClick={toggleTimer}
                aria-label={timerRunning ? 'Stop timer' : 'Start timer'}
              >
                {timerRunning ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Exercise Blocks */}
      {blocks.map((block, bIdx) => {
        const last = lastSetMap[block.exercise_name];
        return (
          <Card key={`${block.exercise_name}-${bIdx}`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{block.exercise_name}</CardTitle>
              {last && (
                <p className="text-xs text-muted">
                  Last time: {last.reps ?? '—'} × {last.weight_kg ?? '—'} kg
                </p>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="grid grid-cols-[36px_1fr_1fr_36px] gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <span>Set</span>
                <span>Weight (kg)</span>
                <span>Reps</span>
                <span />
              </div>

              {block.sets.map((s, sIdx) => (
                <div key={sIdx} className="grid grid-cols-[36px_1fr_1fr_36px] items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-muted text-center">
                    {sIdx + 1}
                  </span>
                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    value={s.weight_kg}
                    onChange={(e) => updateSet(bIdx, sIdx, 'weight_kg', e.target.value)}
                    placeholder="kg"
                    aria-label={`Set ${sIdx + 1} weight`}
                  />
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={s.reps}
                    onChange={(e) => updateSet(bIdx, sIdx, 'reps', e.target.value)}
                    placeholder="reps"
                    aria-label={`Set ${sIdx + 1} reps`}
                  />
                  <button
                    type="button"
                    onClick={() => removeSet(bIdx, sIdx)}
                    aria-label={`Remove set ${sIdx + 1}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}

              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => addSet(bIdx, false)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Set
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => addSet(bIdx, true)}>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Previous
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Button
        type="button"
        variant="outline"
        size="touch"
        className="w-full border-dashed"
        onClick={() => setPickerOpen(true)}
      >
        <Plus className="h-4 w-4" />
        Add Exercise
      </Button>

      <div className="space-y-1.5">
        <Label htmlFor="w-notes">Notes (optional)</Label>
        <Textarea
          id="w-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="How did the session feel?"
        />
      </div>

      <Button
        type="button"
        size="touch"
        className="w-full"
        disabled={saving || blocks.length === 0}
        onClick={handleSave}
      >
        {saving ? 'Saving Workout…' : 'Save Workout'}
      </Button>

      {/* Exercise Picker Dialog */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Exercise</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                value={exSearch}
                onChange={(e) => setExSearch(e.target.value)}
                placeholder="Search exercises…"
                className="pl-9"
              />
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-border rounded-[10px] border border-border">
              {filteredExercises.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => addExerciseBlock(ex)}
                  className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-surface-2 cursor-pointer"
                >
                  <span className="font-medium text-text">{ex.name}</span>
                  <span className="text-xs text-muted">{ex.muscle_group}</span>
                </button>
              ))}
              {filteredExercises.length === 0 && exSearch.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={handleCreateCustomExercise}
                  className="flex w-full items-center gap-2 px-3 py-3 text-sm font-semibold text-accent hover:bg-surface-2 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Create custom &ldquo;{exSearch.trim()}&rdquo;
                </button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* PR Celebration Dialog */}
      <Dialog
        open={!!prResult}
        onOpenChange={(o) => {
          if (!o && prResult) {
            router.push(`/app/workouts/${prResult.sessionId}`);
            router.refresh();
          }
        }}
      >
        <DialogContent className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Trophy className="h-8 w-8" />
          </div>
          <DialogHeader className="items-center pr-0">
            <DialogTitle className="text-3xl">New Personal Record! 🏆</DialogTitle>
            <DialogDescription>
              Total Volume:{' '}
              <span className="font-mono font-semibold text-text">
                {prResult?.totalVolume.toLocaleString('en-IN')} kg
              </span>
            </DialogDescription>
          </DialogHeader>
          <ul className="mt-2 space-y-1.5 text-sm">
            {prResult?.prs.map((p, i) => (
              <li key={i} className="rounded-[8px] bg-surface-2 px-3 py-2 font-medium text-accent">
                {p}
              </li>
            ))}
          </ul>
          <DialogFooter className="sm:justify-center">
            <Button
              onClick={() => {
                if (prResult) {
                  router.push(`/app/workouts/${prResult.sessionId}`);
                  router.refresh();
                }
              }}
            >
              View Workout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
