'use client';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { GymPeakHour } from '@/types/database';
import { formatDateIST } from '@/lib/format';

export function DailyCheckinsAreaChart({
  data,
}: {
  data: { date: string; count: number }[];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: formatDateIST(d.date, 'd MMM'),
  }));

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Check-ins — Last 30 Days</CardTitle>
        <CardDescription>Daily member attendance (IST)</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full" aria-label="Area chart of daily check-ins over the last 30 days">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={formatted} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="limeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: 'var(--text)',
                }}
              />
              <Area
                type="monotone"
                dataKey="count"
                name="Check-ins"
                stroke="var(--accent)"
                strokeWidth={2}
                fill="url(#limeFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

// PostgreSQL extract(dow): 0 = Sunday, 1 = Monday ... 6 = Saturday
const DAYS_MON_FIRST = [
  { dow: 1, label: 'Mon' },
  { dow: 2, label: 'Tue' },
  { dow: 3, label: 'Wed' },
  { dow: 4, label: 'Thu' },
  { dow: 5, label: 'Fri' },
  { dow: 6, label: 'Sat' },
  { dow: 0, label: 'Sun' },
];

const HOURS = Array.from({ length: 18 }, (_, i) => i + 5); // 05:00 to 22:00

export function PeakHoursHeatmap({ data }: { data: GymPeakHour[] }) {
  const map = new Map<string, number>();
  let maxVisits = 1;
  for (const row of data) {
    const v = Number(row.visits);
    map.set(`${row.dow}-${row.hour}`, v);
    if (v > maxVisits) maxVisits = v;
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Peak Hours Heatmap</CardTitle>
        <CardDescription>Visits by day &amp; hour (IST, last 56 days)</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <div className="min-w-[540px] space-y-1.5">
            <div className="grid grid-cols-[40px_repeat(18,minmax(0,1fr))] gap-1 text-[10px] font-mono text-muted">
              <div />
              {HOURS.map((h) => (
                <div key={h} className="text-center">
                  {h % 2 === 1 ? `${h}` : ''}
                </div>
              ))}
            </div>
            {DAYS_MON_FIRST.map((day) => (
              <div
                key={day.dow}
                className="grid grid-cols-[40px_repeat(18,minmax(0,1fr))] items-center gap-1"
              >
                <span className="text-xs font-medium text-muted">{day.label}</span>
                {HOURS.map((h) => {
                  const visits = map.get(`${day.dow}-${h}`) ?? 0;
                  const ratio = visits / maxVisits;
                  const bgClass =
                    visits === 0
                      ? 'bg-surface-2'
                      : ratio < 0.25
                        ? 'bg-accent/25'
                        : ratio < 0.5
                          ? 'bg-accent/50'
                          : ratio < 0.75
                            ? 'bg-accent/75'
                            : 'bg-accent';
                  return (
                    <div
                      key={h}
                      title={`${day.label} ${String(h).padStart(2, '0')}:00 — ${visits} visits`}
                      className={`h-6 rounded-[4px] ${bgClass} transition-colors`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function ChurnReasonsChart({
  data,
}: {
  data: { reason: string; count: number }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Churn Reasons (90 d)</CardTitle>
        <CardDescription>Removed &amp; shifted-out breakdown</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted">No churn recorded in the last 90 days.</p>
        ) : (
          <div className="h-56 w-full" aria-label="Horizontal bar chart of churn reasons">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
                <XAxis type="number" hide allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="reason"
                  width={90}
                  tick={{ fill: 'var(--text)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: 'var(--text)',
                  }}
                />
                <Bar dataKey="count" name="Members" fill="var(--ember)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
