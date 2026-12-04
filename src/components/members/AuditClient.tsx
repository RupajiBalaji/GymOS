'use client';

import { useState } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { AuditEvent } from '@/types/database';
import { formatDateTimeIST } from '@/lib/format';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const ACTION_LABELS: Record<string, string> = {
  'member.created': 'Member created',
  'subscription.recorded': 'Subscription recorded',
  'subscription.voided': 'Subscription voided',
  'member.removed': 'Member removed',
  'member.restored': 'Member restored',
  'checkin.desk': 'Manual desk check-in',
  'shift.requested': 'Shift requested',
  'shift.approved_out': 'Shift approved out',
  'shift.incoming': 'Incoming shift approved',
  'shift.rejected': 'Shift rejected',
  'gym.qr_rotated': 'QR key rotated',
};

export function AuditClient({
  events,
  total,
  page,
  pageSize,
  currentAction,
}: {
  events: AuditEvent[];
  total: number;
  page: number;
  pageSize: number;
  currentAction: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const handleActionChange = (val: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (val === 'all') params.delete('action');
    else params.set('action', val);
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Select value={currentAction} onValueChange={handleActionChange}>
          <SelectTrigger className="w-56" aria-label="Filter audit action">
            <SelectValue placeholder="All actions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All actions</SelectItem>
            {Object.entries(ACTION_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {events.length === 0 ? (
        <EmptyState
          title="No audit events"
          description="Important staff and system actions will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-2 text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Time (IST)</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {events.map((ev) => {
                const isOpen = expandedId === ev.id;
                const actorName = (ev.meta?.actor_name as string) || 'System';
                return (
                  <tr
                    key={ev.id}
                    onClick={() => setExpandedId(isOpen ? null : ev.id)}
                    className="cursor-pointer hover:bg-surface-2/40"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-muted whitespace-nowrap">
                      {formatDateTimeIST(ev.created_at)}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-text">{actorName}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-text">
                        {ACTION_LABELS[ev.action] ?? ev.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      <div className="flex items-center gap-1">
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                        <span className="font-mono">{ev.entity ?? 'event'}</span>
                      </div>
                      {isOpen && (
                        <pre className="mt-2 max-w-md overflow-x-auto rounded-[8px] bg-surface-2 p-2.5 font-mono text-[11px] text-text">
                          {JSON.stringify(ev.meta, null, 2)}
                        </pre>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} pageSize={pageSize} total={total} />
    </div>
  );
}
