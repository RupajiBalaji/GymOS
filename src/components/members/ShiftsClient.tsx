'use client';

import { useState } from 'react';
import { Check, X, CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import type { Member, Plan, ShiftRequest } from '@/types/domain';
import { decideShift } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { formatDateTimeIST } from '@/lib/format';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { RecordSubscriptionDialog } from './RecordSubscriptionDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export interface ShiftRow extends ShiftRequest {
  from_gym_name: string;
  to_gym_name: string;
  member_name: string;
}

export function ShiftsClient({
  slug,
  outgoing,
  incomingMembers,
  history,
  plans,
}: {
  slug: string;
  outgoing: ShiftRow[];
  incomingMembers: Member[];
  history: ShiftRow[];
  plans: Plan[];
}) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [activateMember, setActivateMember] = useState<Member | null>(null);

  const handleDecide = async (requestId: string, approve: boolean) => {
    setPendingId(requestId);
    try {
      await decideShift({ requestId, approve, note: notes[requestId] });
      toast.success(approve ? 'Shift approved out' : 'Shift rejected');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Tabs defaultValue="outgoing">
        <TabsList>
          <TabsTrigger value="outgoing">Outgoing ({outgoing.length})</TabsTrigger>
          <TabsTrigger value="incoming">Incoming ({incomingMembers.length})</TabsTrigger>
          <TabsTrigger value="history">History ({history.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="outgoing" className="space-y-3">
          {outgoing.length === 0 ? (
            <EmptyState
              title="No outgoing requests"
              description="No members are currently requesting to shift out of this gym."
            />
          ) : (
            outgoing.map((r) => (
              <Card key={r.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-lg">{r.member_name}</CardTitle>
                    <StatusBadge status={r.status} />
                  </div>
                  <CardDescription>
                    Wants to shift to <span className="font-semibold text-text">{r.to_gym_name}</span>{' '}
                    · {formatDateTimeIST(r.created_at)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {r.reason && (
                    <p className="rounded-[8px] bg-surface-2 px-3 py-2 text-xs text-muted">
                      &ldquo;{r.reason}&rdquo;
                    </p>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      placeholder="Optional note…"
                      value={notes[r.id] ?? ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      className="sm:max-w-xs"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        disabled={pendingId === r.id}
                        onClick={() => handleDecide(r.id, true)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pendingId === r.id}
                        onClick={() => handleDecide(r.id, false)}
                        className="text-danger hover:text-danger"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="incoming" className="space-y-3">
          {incomingMembers.length === 0 ? (
            <EmptyState
              title="No pending activations"
              description="Approved incoming shifts waiting for their first plan will appear here."
            />
          ) : (
            incomingMembers.map((m) => (
              <Card key={m.id}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-text">{m.full_name}</p>
                      <StatusBadge status="pending" />
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {m.phone ?? ''} {m.notes ? `· ${m.notes}` : ''}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => setActivateMember(m)}>
                    <CreditCard className="h-3.5 w-3.5" />
                    Record Subscription
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="history">
          {history.length === 0 ? (
            <EmptyState title="No shift history" description="Decided shifts will appear here." />
          ) : (
            <div className="overflow-hidden rounded-[14px] border border-border bg-surface">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-2 text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Member</th>
                    <th className="px-4 py-3 font-semibold">Route</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {history.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-medium text-text">{r.member_name}</td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {r.from_gym_name} → {r.to_gym_name}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {formatDateTimeIST(r.decided_at ?? r.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {activateMember && (
        <RecordSubscriptionDialog
          open={!!activateMember}
          onOpenChange={(o) => !o && setActivateMember(null)}
          slug={slug}
          memberId={activateMember.id}
          memberName={activateMember.full_name}
          currentEndsOn={null}
          plans={plans}
        />
      )}
    </div>
  );
}
