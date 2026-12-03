'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QrCode, UserCheck, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';
import { deskCheckin, listMembers } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { formatTimeIST, todayISTString } from '@/lib/format';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import type { MemberOverview } from '@/types/domain';

interface CheckinRow {
  id: string;
  gym_id: string;
  member_id: string;
  checked_in_at: string;
  checkin_date: string;
  method: 'qr' | 'desk';
  members: { full_name: string; phone: string | null } | null;
}

export function CheckinsClient({
  slug,
  gymId,
  date,
  initialRows,
}: {
  slug: string;
  gymId: string;
  date: string;
  initialRows: CheckinRow[];
}) {
  const router = useRouter();
  const [filterText, setFilterText] = useState('');
  const [manualQuery, setManualQuery] = useState('');
  const [candidates, setCandidates] = useState<MemberOverview[]>([]);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const isToday = date === todayISTString();

  const searchMembers = useDebouncedCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setCandidates([]);
      return;
    }
    try {
      const res = await listMembers({ gymId, q: q.trim(), page: 1, pageSize: 6 });
      setCandidates(res.members);
    } catch {
      setCandidates([]);
    }
  }, 150);

  const handleManualCheckin = async (m: MemberOverview) => {
    setPendingId(m.id);
    try {
      const res = await deskCheckin(m.id);
      if (res.status === 'ok') {
        toast.success(`${m.full_name} checked in!`);
        setManualQuery('');
        setCandidates([]);
      } else if (res.status === 'already') {
        toast.info(`${m.full_name} is already checked in today.`);
      } else if (res.status === 'expired') {
        toast.error(`${m.full_name}'s plan is expired.`);
      } else {
        toast.error(`${m.full_name} is not active.`);
      }
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPendingId(null);
    }
  };

  const filteredRows = filterText.trim()
    ? initialRows.filter(
        (r) =>
          r.members?.full_name.toLowerCase().includes(filterText.toLowerCase()) ||
          r.members?.phone?.includes(filterText),
      )
    : initialRows;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Manual Desk Check-in</CardTitle>
            <CardDescription>Search a member by name or phone to check them in for today.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                value={manualQuery}
                onChange={(e) => {
                  setManualQuery(e.target.value);
                  searchMembers(e.target.value);
                }}
                placeholder="Type member name or 10-digit phone…"
                className="pl-9"
              />
            </div>

            {candidates.length > 0 && (
              <ul className="divide-y divide-border rounded-[10px] border border-border bg-surface-2">
                {candidates.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="truncate text-sm font-medium text-text">{m.full_name}</span>
                      <span className="font-mono text-xs text-muted">{m.phone}</span>
                      <StatusBadge status={m.membership_state} />
                    </div>
                    <Button
                      size="sm"
                      disabled={pendingId === m.id}
                      onClick={() => handleManualCheckin(m)}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      {pendingId === m.id ? 'Checking…' : 'Check in'}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Date &amp; Total</CardTitle>
            <CardDescription>{isToday ? 'Live today' : 'Historical log'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              type="date"
              value={date}
              onChange={(e) => router.push(`/gym/${slug}/checkins?date=${e.target.value}`)}
              aria-label="Select check-in date"
            />
            <div className="rounded-[10px] bg-surface-2 p-3">
              <p className="text-xs text-muted">Total Check-ins</p>
              <p className="font-mono text-3xl font-bold text-accent">{initialRows.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <Input
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filter today's list…"
          className="max-w-sm"
        />

        {filteredRows.length === 0 ? (
          <EmptyState
            title="No check-ins"
            description="No check-ins recorded for this date yet."
          />
        ) : (
          <div className="overflow-hidden rounded-[14px] border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-2 text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Time</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Member</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Phone</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRows.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-2/40">
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {formatTimeIST(r.checked_in_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/gym/${slug}/members/${r.member_id}`}
                        className="font-medium text-text hover:text-accent"
                      >
                        {r.members?.full_name ?? 'Member'}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {r.members?.phone ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] uppercase text-muted">
                        {r.method === 'qr' ? (
                          <QrCode className="h-3 w-3 text-accent" />
                        ) : (
                          <UserCheck className="h-3 w-3 text-info" />
                        )}
                        {r.method}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
