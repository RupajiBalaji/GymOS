'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CreditCard } from 'lucide-react';
import type { MemberOverview, Plan } from '@/types/database';
import { daysLeft, formatDateIST, formatINR, formatPhone } from '@/lib/format';
import { WhatsAppButton } from '@/components/shared/WhatsAppButton';
import { EmptyState } from '@/components/shared/EmptyState';
import { RecordSubscriptionDialog } from './RecordSubscriptionDialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const WINDOWS: Array<{ value: '7' | '15' | '30' | 'expired'; label: string }> = [
  { value: '7', label: 'Next 7 d' },
  { value: '15', label: 'Next 15 d' },
  { value: '30', label: 'Next 30 d' },
  { value: 'expired', label: 'Recently Expired (30 d)' },
];

export function RenewalsClient({
  slug,
  gymName,
  windowType,
  members,
  plans,
}: {
  slug: string;
  gymName: string;
  windowType: '7' | '15' | '30' | 'expired';
  members: MemberOverview[];
  plans: Plan[];
}) {
  const router = useRouter();
  const [renewMember, setRenewMember] = useState<MemberOverview | null>(null);

  const planPriceMap = new Map(plans.map((p) => [p.name, p.price_paise]));
  const totalPotentialPaise = members.reduce(
    (sum, m) => sum + (m.current_plan ? planPriceMap.get(m.current_plan) ?? 0 : 0),
    0,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {WINDOWS.map((w) => (
            <Link
              key={w.value}
              href={`/gym/${slug}/renewals?window=${w.value}`}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                windowType === w.value
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface text-muted hover:text-text',
              )}
            >
              {w.label}
            </Link>
          ))}
        </div>

        <div className="rounded-[10px] border border-border bg-surface px-3.5 py-2 text-xs">
          <span className="font-mono font-semibold text-text">{members.length}</span> members ·{' '}
          <span className="font-mono font-semibold text-accent">
            {formatINR(totalPotentialPaise)}
          </span>{' '}
          <span className="text-muted">est. renewal</span>
        </div>
      </div>

      {members.length === 0 ? (
        <EmptyState
          title="All clear!"
          description="No memberships expiring or expired in this window."
        />
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-2 text-xs uppercase tracking-wider text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Member</th>
                <th scope="col" className="px-4 py-3 font-semibold hidden sm:table-cell">Plan</th>
                <th scope="col" className="px-4 py-3 font-semibold">Ends On</th>
                <th scope="col" className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {members.map((m) => {
                const left = daysLeft(m.current_ends_on);
                return (
                  <tr key={m.id} className="hover:bg-surface-2/40">
                    <td className="px-4 py-3">
                      <Link
                        href={`/gym/${slug}/members/${m.id}`}
                        className="font-medium text-text hover:text-accent"
                      >
                        {m.full_name}
                      </Link>
                      <p className="font-mono text-xs text-muted">{formatPhone(m.phone)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted hidden sm:table-cell">
                      {m.current_plan ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-text">
                          {formatDateIST(m.current_ends_on, 'd MMM')}
                        </span>
                        {left !== null && (
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold',
                              left < 0
                                ? 'bg-danger-soft text-danger'
                                : 'bg-ember-soft text-ember',
                            )}
                          >
                            {left < 0 ? `${Math.abs(left)}d ago` : left === 0 ? 'Today' : `${left}d`}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <WhatsAppButton
                          phone={m.phone}
                          label="Remind"
                          message={`Hi ${m.full_name.split(' ')[0]}, your ${gymName} plan (${m.current_plan ?? 'membership'}) ${left !== null && left < 0 ? 'expired' : 'expires'} on ${formatDateIST(m.current_ends_on)}. Renew at the front desk!`}
                        />
                        <Button size="sm" onClick={() => setRenewMember(m)}>
                          <CreditCard className="h-3.5 w-3.5" />
                          Renew
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {renewMember && (
        <RecordSubscriptionDialog
          open={!!renewMember}
          onOpenChange={(o) => !o && setRenewMember(null)}
          slug={slug}
          memberId={renewMember.id}
          memberName={renewMember.full_name}
          currentEndsOn={renewMember.current_ends_on}
          plans={plans}
          onSuccess={() => router.refresh()}
        />
      )}
    </div>
  );
}
