'use client';

import { useRouter } from 'next/navigation';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import type { PlatformOverviewGym } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function AdminOverviewClient({ gyms }: { gyms: PlatformOverviewGym[] }) {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Check-ins Last 30 Days by Gym</CardTitle>
          <CardDescription>Cross-platform attendance comparison</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full" aria-label="Bar chart comparing 30-day check-ins across gyms">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gyms}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="checkins_30d" name="Check-ins (30d)" fill="var(--accent)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="overflow-hidden rounded-[14px] border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-2 text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Gym</th>
              <th className="px-4 py-3 font-semibold">City</th>
              <th className="px-4 py-3 font-semibold text-right">Active</th>
              <th className="px-4 py-3 font-semibold text-right">Expiring 7d</th>
              <th className="px-4 py-3 font-semibold text-right">Today</th>
              <th className="px-4 py-3 font-semibold text-right">30 d</th>
              <th className="px-4 py-3 font-semibold text-right">Shifts In/Out</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {gyms.map((g) => (
              <tr
                key={g.gym_id}
                onClick={() => router.push(`/admin/gyms/${g.gym_id}`)}
                className="cursor-pointer hover:bg-surface-2/50"
              >
                <td className="px-4 py-3 font-semibold text-text">{g.name}</td>
                <td className="px-4 py-3 text-xs text-muted">{g.city ?? '—'}</td>
                <td className="px-4 py-3 text-right font-mono text-accent">{g.active_members}</td>
                <td className="px-4 py-3 text-right font-mono text-ember">{g.expiring_7d}</td>
                <td className="px-4 py-3 text-right font-mono">{g.checkins_today}</td>
                <td className="px-4 py-3 text-right font-mono">{g.checkins_30d}</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-muted">
                  +{g.shifted_in_30d} / -{g.shifted_out_30d}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
