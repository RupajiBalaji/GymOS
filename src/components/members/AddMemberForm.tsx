'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import type { PaymentMode, Plan } from '@/types/domain';
import { createMember } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { memberSchema } from '@/lib/validation/schemas';
import {
  computeEndDate,
  formatDateIST,
  formatINR,
  paiseToRupees,
  rupeesToPaise,
  todayISTString,
} from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

const MODES: Array<{ value: PaymentMode; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'bank', label: 'Bank' },
  { value: 'other', label: 'Other' },
];

export function AddMemberForm({
  slug,
  gymId,
  plans,
}: {
  slug: string;
  gymId: string;
  plans: Plan[];
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [notes, setNotes] = useState('');
  const [joinedOn, setJoinedOn] = useState(todayISTString());

  const [recordSub, setRecordSub] = useState(plans.length > 0);
  const [planId, setPlanId] = useState(plans[0]?.id ?? '');
  const [startsOn, setStartsOn] = useState(todayISTString());
  const [amountRupees, setAmountRupees] = useState(
    plans[0] ? String(paiseToRupees(plans[0].price_paise)) : '0',
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('upi');
  const [subNote, setSubNote] = useState('');

  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const selectedPlan = plans.find((p) => p.id === planId);
  const previewEnd =
    selectedPlan && startsOn ? computeEndDate(startsOn, selectedPlan.duration_days) : null;

  const handlePlanSelect = (p: Plan) => {
    setPlanId(p.id);
    setAmountRupees(String(paiseToRupees(p.price_paise)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsed = memberSchema.safeParse({
      full_name: fullName,
      phone,
      email: email || undefined,
      emergency_contact: emergencyContact || undefined,
      notes: notes || undefined,
      joined_on: joinedOn,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid member details');
      return;
    }

    setPending(true);
    try {
      const res = await createMember(
        gymId,
        parsed.data,
        recordSub && planId
          ? {
              plan_id: planId,
              starts_on: startsOn,
              amount_paise: rupeesToPaise(amountRupees),
              payment_mode: paymentMode,
              note: subNote || undefined,
            }
          : null,
      );

      toast.success(
        email
          ? `Member added! They'll link automatically when they sign up with ${email}.`
          : 'Member added!',
      );
      router.push(`/gym/${slug}/members/${res.memberId}`);
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
      {error && (
        <div
          role="alert"
          className="rounded-[10px] border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
        >
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>1. Member Details</CardTitle>
          <CardDescription>Basic contact info. Phone must be unique within this gym.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="m-name">Full Name *</Label>
              <Input
                id="m-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rohan Verma"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-phone">Mobile Number (10 digits) *</Label>
              <Input
                id="m-phone"
                required
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="9876543210"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="m-email">Email (for Member App linking)</Label>
              <Input
                id="m-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="demo.new@gymos.test"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-joined">Joined On</Label>
              <Input
                id="m-joined"
                type="date"
                value={joinedOn}
                onChange={(e) => setJoinedOn(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="m-emergency">Emergency Contact (optional)</Label>
            <Input
              id="m-emergency"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="Name & phone"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="m-notes">Notes (optional)</Label>
            <Textarea
              id="m-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Medical notes, preferred slot, etc."
              maxLength={500}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>2. First Subscription (Recommended)</CardTitle>
            <CardDescription>Record cash/UPI/card payment now so they can check in today.</CardDescription>
          </div>
          <Switch
            checked={recordSub}
            onCheckedChange={setRecordSub}
            disabled={plans.length === 0}
            aria-label="Record first subscription"
          />
        </CardHeader>

        {recordSub && plans.length > 0 && (
          <CardContent className="space-y-4">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {plans.map((p) => {
                const selected = p.id === planId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePlanSelect(p)}
                    className={cn(
                      'flex items-center justify-between rounded-[12px] border p-3.5 text-left transition-all cursor-pointer',
                      selected
                        ? 'border-accent bg-accent-soft/50'
                        : 'border-border bg-surface-2 hover:border-muted',
                    )}
                  >
                    <div>
                      <p className="font-semibold text-text">{p.name}</p>
                      <p className="text-xs text-muted">{p.duration_days} days</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-accent">
                        {formatINR(p.price_paise)}
                      </span>
                      {selected && <CheckCircle2 className="h-4 w-4 text-accent" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="s-start">Start Date</Label>
                <Input
                  id="s-start"
                  type="date"
                  value={startsOn}
                  onChange={(e) => setStartsOn(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-amount">Amount Paid (₹)</Label>
                <Input
                  id="s-amount"
                  type="number"
                  inputMode="numeric"
                  min={0}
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
              <Label htmlFor="s-note">Payment Note (optional)</Label>
              <Input
                id="s-note"
                value={subNote}
                onChange={(e) => setSubNote(e.target.value)}
                placeholder="UPI ref or cash receipt"
              />
            </div>

            {previewEnd && (
              <div className="rounded-[10px] border border-accent/30 bg-accent-soft/50 px-3.5 py-2.5 text-xs text-text">
                Valid{' '}
                <span className="font-mono font-semibold">{formatDateIST(startsOn)}</span> →{' '}
                <span className="font-mono font-semibold">{formatDateIST(previewEnd)}</span> ·{' '}
                <span className="font-mono font-semibold text-accent">
                  {formatINR(rupeesToPaise(amountRupees))}
                </span>
              </div>
            )}
          </CardContent>
        )}
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : recordSub ? (
            'Save & Record Payment'
          ) : (
            'Save Member'
          )}
        </Button>
      </div>
    </form>
  );
}
