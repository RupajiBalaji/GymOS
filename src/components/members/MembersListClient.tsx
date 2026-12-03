'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Download, Phone, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import type { MemberOverview } from '@/types/domain';
import { formatDateIST, formatPhone, formatRelative } from '@/lib/format';
import { listMembers } from '@/lib/api';
import { Avatar } from '@/components/shared/Avatar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { SearchInput } from '@/components/shared/SearchInput';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

const STATE_FILTERS = [
  { value: 'all', label: 'All Current' },
  { value: 'active', label: 'Active' },
  { value: 'expiring', label: 'Expiring' },
  { value: 'expired', label: 'Expired' },
  { value: 'pending', label: 'Pending' },
  { value: 'removed', label: 'Removed' },
  { value: 'shifted_out', label: 'Shifted Out' },
];

export function MembersListClient({
  slug,
  gymId,
  members,
  total,
  page,
  pageSize,
  currentState,
  currentSort,
  currentQ,
}: {
  slug: string;
  gymId: string;
  members: MemberOverview[];
  total: number;
  page: number;
  pageSize: number;
  currentState: string;
  currentSort: string;
  currentQ: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [exporting, setExporting] = useState(false);

  const setParam = (key: string, val: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (val === 'all' && key === 'state') {
      params.delete('state');
    } else {
      params.set(key, val);
    }
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await listMembers({
        gymId,
        q: currentQ,
        state: currentState,
        sort: currentSort,
        page: 1,
        pageSize: 2000,
      });
      const header = ['Name', 'Phone', 'Email', 'Status', 'Plan', 'Ends On', 'Joined On', 'Last Check-in'];
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [
        header.join(','),
        ...res.members.map((r) =>
          [
            r.full_name,
            r.phone,
            r.email,
            r.membership_state,
            r.current_plan,
            r.current_ends_on,
            r.joined_on,
            r.last_checkin_at,
          ]
            .map(esc)
            .join(','),
        ),
      ].join('\n');

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-members.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput placeholder="Search name, phone, email…" className="sm:w-80" />
        <div className="flex flex-wrap items-center gap-2">
          <Select value={currentSort} onValueChange={(v) => setParam('sort', v)}>
            <SelectTrigger className="w-40" aria-label="Sort members">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name (A–Z)</SelectItem>
              <SelectItem value="ends_soon">Ends soon</SelectItem>
              <SelectItem value="joined">Newest joined</SelectItem>
              <SelectItem value="last_visit">Last visit</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="default" onClick={handleExport} disabled={exporting}>
            <Download className="h-4 w-4" />
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {STATE_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setParam('state', f.value)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
              currentState === f.value
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border bg-surface text-muted hover:text-text',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {members.length === 0 ? (
        <EmptyState
          title="No members match"
          description="Try clearing your search or switching status filters."
          action={
            <Button asChild>
              <Link href={`/gym/${slug}/members/new`}>
                <UserPlus className="h-4 w-4" />
                Add Member
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-[14px] border border-border bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-2 text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Member</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Phone</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Plan</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Ends On</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Last Check-in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {members.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => router.push(`/gym/${slug}/members/${m.id}`)}
                    className="cursor-pointer transition-colors hover:bg-surface-2/50"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={m.full_name} size="sm" />
                        <div>
                          <p className="font-medium text-text">{m.full_name}</p>
                          {m.email && <p className="text-xs text-muted">{m.email}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">
                      {m.phone ? (
                        <a
                          href={`tel:${m.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 hover:text-text"
                        >
                          <Phone className="h-3 w-3" />
                          {formatPhone(m.phone)}
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={m.membership_state} />
                    </td>
                    <td className="px-4 py-3 text-xs text-text">{m.current_plan ?? '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-muted">
                      {formatDateIST(m.current_ends_on)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {formatRelative(m.last_checkin_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {members.map((m) => (
              <Link
                key={m.id}
                href={`/gym/${slug}/members/${m.id}`}
                className="block rounded-[14px] border border-border bg-surface p-4 transition hover:border-accent/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <Avatar name={m.full_name} size="sm" />
                    <div>
                      <p className="font-medium text-text">{m.full_name}</p>
                      <p className="font-mono text-xs text-muted">{formatPhone(m.phone)}</p>
                    </div>
                  </div>
                  <StatusBadge status={m.membership_state} />
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-xs text-muted">
                  <span>{m.current_plan ?? 'No plan'}</span>
                  <span className="font-mono">Ends {formatDateIST(m.current_ends_on)}</span>
                </div>
              </Link>
            ))}
          </div>

          <Pagination page={page} pageSize={pageSize} total={total} />
        </>
      )}
    </div>
  );
}
