'use client';

import { useState } from 'react';
import { ArrowRightLeft, CheckCircle2, Clock, MapPin, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { Gym, MemberOverview, ShiftRequest } from '@/types/domain';
import { cancelShift, requestShift } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { formatDateTimeIST } from '@/lib/format';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function ShiftClient({
  currentMembership,
  currentGym,
  otherGyms,
  allGyms,
  requests,
}: {
  currentMembership: MemberOverview | null;
  currentGym: Gym | null;
  otherGyms: Gym[];
  allGyms: Gym[];
  requests: ShiftRequest[];
}) {
  const [selectedGym, setSelectedGym] = useState<Gym | null>(null);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [cancelId, setCancelId] = useState<string | null>(null);

  const gymNameById = new Map(allGyms.map((g) => [g.id, g.name]));
  const activeRequest = requests.find(
    (r) => r.status === 'pending' || r.status === 'approved',
  );
  const pastRequests = requests.filter((r) => r.id !== activeRequest?.id);

  const handleRequestShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMembership || !selectedGym) return;
    setPending(true);
    try {
      await requestShift({
        fromMemberId: currentMembership.id,
        toGymId: selectedGym.id,
        reason,
      });
      toast.success('Shift request sent!');
      setSelectedGym(null);
      setReason('');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelId) return;
    setPending(true);
    try {
      await cancelShift(cancelId);
      toast.success('Shift request cancelled');
      setCancelId(null);
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-wide">Shift Gym</h1>
        <p className="text-xs text-muted">
          Move your membership to another GymOS location. Your workouts &amp; diet history stay with you.
        </p>
      </div>

      {currentGym && (
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Current Gym</CardDescription>
            <CardTitle>{currentGym.name}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted">
            {currentGym.city} {currentGym.address ? `· ${currentGym.address}` : ''}
          </CardContent>
        </Card>
      )}

      {activeRequest && (
        <Card className="border-accent/40">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>
                Shift to {gymNameById.get(activeRequest.to_gym_id) ?? 'Destination Gym'}
              </CardTitle>
              <CardDescription>Requested {formatDateTimeIST(activeRequest.created_at)}</CardDescription>
            </div>
            <StatusBadge status={activeRequest.status} />
          </CardHeader>
          <CardContent className="space-y-4">
            <ol className="space-y-3 border-l-2 border-border pl-4 text-sm">
              <li className="relative">
                <CheckCircle2 className="absolute -left-[25px] top-0.5 h-4 w-4 bg-surface text-accent" />
                <p className="font-semibold text-text">1. Requested</p>
                <p className="text-xs text-muted">{formatDateTimeIST(activeRequest.created_at)}</p>
              </li>
              <li className="relative">
                {activeRequest.status === 'approved' ? (
                  <CheckCircle2 className="absolute -left-[25px] top-0.5 h-4 w-4 bg-surface text-accent" />
                ) : (
                  <Clock className="absolute -left-[25px] top-0.5 h-4 w-4 bg-surface text-muted" />
                )}
                <p className="font-semibold text-text">
                  2. Approved by {gymNameById.get(activeRequest.from_gym_id) ?? 'current gym'}
                </p>
                <p className="text-xs text-muted">
                  {activeRequest.decided_at
                    ? formatDateTimeIST(activeRequest.decided_at)
                    : 'Waiting for current gym desk'}
                </p>
                {activeRequest.decision_note && (
                  <p className="mt-1 text-xs text-text">Note: {activeRequest.decision_note}</p>
                )}
              </li>
              <li className="relative">
                <Clock className="absolute -left-[25px] top-0.5 h-4 w-4 bg-surface text-muted" />
                <p className="font-semibold text-text">
                  3. Activated at {gymNameById.get(activeRequest.to_gym_id) ?? 'new gym'}
                </p>
                <p className="text-xs text-muted">
                  Visit the new gym desk to record your plan and activate.
                </p>
              </li>
            </ol>

            {activeRequest.status === 'pending' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCancelId(activeRequest.id)}
                className="text-danger hover:text-danger"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel Request
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {!activeRequest && currentMembership && currentMembership.state === 'active' && (
        <div className="space-y-3">
          <h2 className="font-display text-lg font-bold tracking-wide text-text">
            Choose Destination Gym
          </h2>
          <div className="space-y-2.5">
            {otherGyms.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGym(g)}
                className="flex w-full items-center justify-between rounded-[14px] border border-border bg-surface p-4 text-left transition hover:border-accent cursor-pointer"
              >
                <div>
                  <p className="font-semibold text-text">{g.name}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                    <MapPin className="h-3 w-3" />
                    {g.city} {g.address ? `· ${g.address}` : ''}
                  </p>
                </div>
                <ArrowRightLeft className="h-4 w-4 shrink-0 text-accent" />
              </button>
            ))}
          </div>
        </div>
      )}

      {pastRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Past Shift Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {pastRequests.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-text">
                      {gymNameById.get(r.from_gym_id)} → {gymNameById.get(r.to_gym_id)}
                    </p>
                    <p className="text-muted">{formatDateTimeIST(r.created_at)}</p>
                  </div>
                  <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!selectedGym} onOpenChange={(o) => !o && setSelectedGym(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Shift to {selectedGym?.name}</DialogTitle>
            <DialogDescription>
              Your current membership at {currentGym?.name} will close once approved. Your
              workouts and diet logs stay with you.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRequestShift} className="mt-3 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="shift-reason">Reason (optional)</Label>
              <Textarea
                id="shift-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Moving closer to work/home…"
                maxLength={300}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSelectedGym(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? 'Sending…' : 'Send Shift Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!cancelId}
        onOpenChange={(o) => !o && setCancelId(null)}
        title="Cancel Shift Request?"
        description="Your current gym membership will remain active."
        confirmLabel="Cancel Request"
        destructive
        pending={pending}
        onConfirm={handleCancel}
      />
    </div>
  );
}
