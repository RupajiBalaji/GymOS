'use client';

import Link from 'next/link';
import { QrCode, UserCheck } from 'lucide-react';
import { formatRelative } from '@/lib/format';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface FeedItem {
  id: string;
  member_id: string;
  checked_in_at: string;
  method: 'qr' | 'desk';
  members: { full_name: string; phone: string | null } | null;
}

export function LiveCheckinFeed({
  slug,
  initialItems,
}: {
  slug: string;
  initialItems: FeedItem[];
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Live Check-ins</CardTitle>
            <CardDescription>Updates in real time</CardDescription>
          </div>
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-success animate-pulse" />
        </div>
      </CardHeader>
      <CardContent>
        {initialItems.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No check-ins yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {initialItems.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <Link
                    href={`/gym/${slug}/members/${item.member_id}`}
                    className="block truncate text-sm font-medium text-text hover:text-accent"
                  >
                    {item.members?.full_name ?? 'Member'}
                  </Link>
                  <span className="text-xs text-muted">{formatRelative(item.checked_in_at)}</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium uppercase text-muted">
                  {item.method === 'qr' ? (
                    <QrCode className="h-3 w-3 text-accent" />
                  ) : (
                    <UserCheck className="h-3 w-3 text-info" />
                  )}
                  {item.method}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
