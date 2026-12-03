'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { recordSubscription } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import {
  computeDefaultStartDate,
  computeEndDate,
  formatDateIST,
  formatINR,
  paiseToRupees,
  rupeesToPaise,
} from '@/lib/format';
import type { PaymentMode, Plan } from '@/types/domain';
import { cn } from '@/lib/utils';

const MODES: Array<{ value: PaymentMode; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'bank', label: 'Bank' },
  { value: 'other', label: 'Other' },
];

export function RecordSubscriptionDialog({
  open,
  onOpenChange,
  memberId,
  memberName,
  currentEndsOn,
  plans,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  memberId: string;
  memberName: string;
  currentEndsOn: string | null | undefined;
  plans: Plan[];
  onSuccess?: () => void;
}) {
  const defaultPlan = plans[0];
  const [planId, setPlanId] = useState(defaultPlan?.id ?? '');
  const [startsOn, setStartsOn] = useState(computeDefaultStartDate(currentEndsOn));
  const [amountRupees, setAmountRupees] = useState(
    defaultPlan ? String(paiseToRupees(defaultPlan.price_paise)) : '0',
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('upi');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      const p = plans.find((pl) => pl.id === planId) ?? plans[0];
      if (p) {
        setPlanId(p.id);
        setAmountRupees(String(paiseToRupees(p.price_paise)));
      }
      setStartsOn(computeDefaultStartDate(currentEndsOn));
      setNote('');
      setError('');
    }
  }, [open, currentEndsOn, plans, planId]);

  const selectedPlan = plans.find((p) => p.id === planId);
  const previewEnd =
    selectedPlan && startsOn ? computeEndDate(startsOn, selectedPlan.duration_days) : null;

  const handlePlanChange = (id: string) => {
    setPlanId(id);
    const p = plans.find((pl) => pl.id === id);
    if (p) {
      setAmountRupees(String(paiseToRupees(p.price_paise)));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPending(true);
    try {
      await recordSubscription({
        memberId,
        planId,
        startsOn,
        amountPaise: rupeesToPaise(amountRupees),
        mode: paymentMode,
        note,
      });
      toast.success(`Subscription recorded for ${memberName}`);
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Subscription</DialogTitle>
          <DialogDescription>
            Manual payment entry for <span className="font-semibold text-text">{memberName}</span>.
          </DialogDescription>
        </DialogHeader>

        {plans.length === 0 ? (
          <p className="py-4 text-sm text-danger">
            No active plans found. Ask the gym owner to create an active plan first.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-3 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="sub-plan">Plan</Label>
              <Select value={planId} onValueChange={handlePlanChange}>
                <SelectTrigger id="sub-plan">
                  <SelectValue placeholder="Choose a plan" />
                </SelectTrigger>
                <SelectContent>
                  {plans.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} · {p.duration_days}d · {formatINR(p.price_paise)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sub-start">Start Date</Label>
                <Input
                  id="sub-start"
                  type="date"
                  required
                  value={startsOn}
                  onChange={(e) => setStartsOn(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sub-amount">Amount (₹)</Label>
                <Input
                  id="sub-amount"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step="1"
                  required
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Payment Mode</Label>
              <div className="grid grid-cols-5 gap-1.5 rounded-[10px] border border-border bg-surface-2 p-1">
                {MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setPaymentMode(m.value)}
                    className={cn(
                      'rounded-[8px] py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                      paymentMode === m.value
                        ? 'bg-accent text-accent-contrast'
                        : 'text-muted hover:text-text',
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub-note">Note (optional)</Label>
              <Input
                id="sub-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Receipt # or remarks"
                maxLength={300}
              />
            </div>

            {previewEnd && (
              <div className="rounded-[10px] border border-accent/30 bg-accent-soft/50 px-3 py-2.5 text-xs text-text">
                Valid{' '}
                <span className="font-mono font-semibold">{formatDateIST(startsOn)}</span> →{' '}
                <span className="font-mono font-semibold">{formatDateIST(previewEnd)}</span> ·{' '}
                <span className="font-mono font-semibold text-accent">
                  {formatINR(rupeesToPaise(amountRupees))}
                </span>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={pending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? 'Recording…' : 'Confirm & Record'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
