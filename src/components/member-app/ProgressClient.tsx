'use client';

import { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Trophy, Flame, Award, Scale, Lock } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import type { BodyMetric, Checkin, MyStats } from '@/types/database';
import { logBodyMetric } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { computeBadges } from '@/lib/badges';
import { formatDateIST, toISTDate, todayISTString } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export function ProgressClient({
  metrics,
  checkins,
  stats,
  sets,
  sessions,
}: {
  metrics: BodyMetric[];
  checkins: Checkin[];
  stats: MyStats;
  sets: Array<{ exercise_name: string; reps: number | null; weight_kg: number | null; session_id: string }>;
  sessions: Array<{ id: string; performed_on: string }>;
}) {
  const [weightDate, setWeightDate] = useState(todayISTString());
  const [weightKg, setWeightKg] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [saving, setSaving] = useState(false);

  const exerciseNames = Array.from(new Set(sets.map((s) => s.exercise_name))).sort();
  const [selectedEx, setSelectedEx] = useState(exerciseNames[0] ?? '');

  const badges = computeBadges({
    stats,
    checkins,
    hasPr: sets.length > 0,
  });

  const handleLogWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await logBodyMetric({
        measured_on: weightDate,
        weight_kg: Number(weightKg),
        body_fat_pct: bodyFat ? Number(bodyFat) : null,
      });
      toast.success('Weight logged');
      setWeightKg('');
      setBodyFat('');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // 12-week (84 days) consistency heatmap
  const checkinSet = new Set(checkins.map((c) => c.checkin_date));
  const today = toISTDate(todayISTString());
  const heatmapDays = Array.from({ length: 84 }, (_, i) => {
    const d = subDays(today, 83 - i);
    const ds = format(d, 'yyyy-MM-dd');
    return { date: ds, active: checkinSet.has(ds) };
  });

  // Strength chart for selected exercise
  const sessionDateMap = new Map(sessions.map((s) => [s.id, s.performed_on]));
  const strengthPointsMap = new Map<string, number>();
  for (const s of sets) {
    if (s.exercise_name !== selectedEx) continue;
    const dt = sessionDateMap.get(s.session_id);
    if (!dt) continue;
    const w = Number(s.weight_kg ?? 0);
    if (w > (strengthPointsMap.get(dt) ?? 0)) {
      strengthPointsMap.set(dt, w);
    }
  }
  const strengthData = Array.from(strengthPointsMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dt, weight]) => ({ date: formatDateIST(dt, 'd MMM'), weight }));

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold tracking-wide">Progress</h1>

      <Tabs defaultValue="body">
        <TabsList className="w-full grid grid-cols-4">
          <TabsTrigger value="body">Body</TabsTrigger>
          <TabsTrigger value="consistency">Streak</TabsTrigger>
          <TabsTrigger value="strength">Strength</TabsTrigger>
          <TabsTrigger value="badges">Badges</TabsTrigger>
        </TabsList>

        <TabsContent value="body" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Scale className="h-4 w-4 text-accent" />
                Log Weight
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogWeight} className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="bm-date">Date</Label>
                  <Input
                    id="bm-date"
                    type="date"
                    value={weightDate}
                    onChange={(e) => setWeightDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="bm-wt">Weight (kg) *</Label>
                  <Input
                    id="bm-wt"
                    type="number"
                    step="0.1"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="74.5"
                  />
                </div>
                <div className="space-y-1 col-span-2">
                  <Label htmlFor="bm-bf">Body Fat % (optional)</Label>
                  <Input
                    id="bm-bf"
                    type="number"
                    step="0.1"
                    value={bodyFat}
                    onChange={(e) => setBodyFat(e.target.value)}
                    placeholder="18.5"
                  />
                </div>
                <Button type="submit" className="col-span-2" disabled={saving}>
                  {saving ? 'Saving…' : 'Save Measurement'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Weight Trend</CardTitle>
            </CardHeader>
            <CardContent>
              {metrics.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">Log your weight to see the chart.</p>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={metrics.map((m) => ({
                        date: formatDateIST(m.measured_on, 'd MMM'),
                        weight: m.weight_kg,
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                      <YAxis domain={['auto', 'auto']} tick={{ fill: 'var(--muted)', fontSize: 11 }} width={36} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="weight"
                        stroke="var(--accent)"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="consistency" className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <Card>
              <CardContent className="p-3 text-center">
                <p className="font-mono text-2xl font-bold text-ember">{stats.current_streak}</p>
                <p className="text-[11px] text-muted">Current</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 text-center">
                <p className="font-mono text-2xl font-bold text-accent">{stats.longest_streak}</p>
                <p className="text-[11px] text-muted">Best Streak</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 text-center">
                <p className="font-mono text-2xl font-bold text-text">{stats.total_visits}</p>
                <p className="text-[11px] text-muted">Total Visits</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Flame className="h-4 w-4 text-ember" />
                12-Week Check-in Heatmap
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-12 gap-1.5">
                {heatmapDays.map((d) => (
                  <div
                    key={d.date}
                    title={`${d.date}${d.active ? ' · Checked in' : ''}`}
                    className={cn(
                      'aspect-square rounded-[4px]',
                      d.active ? 'bg-accent' : 'bg-surface-2',
                    )}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="strength" className="space-y-4">
          {exerciseNames.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted">
                Log workouts to see strength progression.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-accent" />
                  Max Weight Over Time
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select value={selectedEx} onValueChange={setSelectedEx}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose exercise" />
                  </SelectTrigger>
                  <SelectContent>
                    {exerciseNames.map((n) => (
                      <SelectItem key={n} value={n}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={strengthData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                      <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} width={36} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="weight"
                        name="Max kg"
                        stroke="var(--accent)"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="badges">
          <div className="grid grid-cols-2 gap-3">
            {badges.map((b) => (
              <Card
                key={b.id}
                className={cn(
                  b.unlocked ? 'border-accent/40 bg-accent-soft/20' : 'opacity-60',
                )}
              >
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-xl',
                        b.unlocked ? 'bg-accent text-accent-contrast' : 'bg-surface-2 text-muted',
                      )}
                    >
                      {b.unlocked ? <Award className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                    </div>
                    <span className="font-mono text-xs text-muted">
                      {b.progress}/{b.target}
                    </span>
                  </div>
                  <p className="font-semibold text-sm text-text">{b.title}</p>
                  <p className="text-xs text-muted">{b.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
