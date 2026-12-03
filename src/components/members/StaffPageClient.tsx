'use client';

import { useState } from 'react';
import { UserPlus, Trash2, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import type { GymStaffMember } from '@/types/domain';
import { addDeskStaff, removeDeskStaff } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { formatDateIST } from '@/lib/format';
import { CopyButton } from '@/components/shared/CopyButton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

export function StaffPageClient({
  gymId,
  staff,
}: {
  gymId: string;
  staff: GymStaffMember[];
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [creds, setCreds] = useState<{ email: string; tempPassword: string } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<GymStaffMember | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    try {
      const res = await addDeskStaff(gymId, { full_name: fullName, email });
      setCreds(res);
      setAddOpen(false);
      setFullName('');
      setEmail('');
      toast.success('Desk executive added — temp password works on /login');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    setPending(true);
    try {
      await removeDeskStaff(gymId, removeTarget.user_id);
      toast.success('Desk access removed');
      setRemoveTarget(null);
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setAddOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Add Desk Executive
        </Button>
      </div>

      {creds && (
        <Card className="border-accent/50 bg-accent-soft/30">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-accent" />
              Credentials Created (Shown Once)
            </CardTitle>
            <CardDescription>
              Share these with your desk executive. They can log in immediately on `/login`.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="font-mono text-xs">
              <p>Email: {creds.email}</p>
              <p>Temp Password: {creds.tempPassword}</p>
            </div>
            <CopyButton
              text={`Email: ${creds.email}\nPassword: ${creds.tempPassword}`}
              label="Copy credentials"
            />
          </CardContent>
        </Card>
      )}

      <div className="overflow-hidden rounded-[14px] border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-2 text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Added</th>
              <th className="px-4 py-3 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {staff.map((s) => (
              <tr key={`${s.user_id}-${s.role}`}>
                <td className="px-4 py-3 font-medium text-text">{s.full_name ?? '—'}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{s.email}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      s.role === 'gym_owner'
                        ? 'bg-accent-soft text-accent'
                        : 'bg-info-soft text-info'
                    }`}
                  >
                    {s.role === 'gym_owner' ? 'Owner' : 'Desk'}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-muted">{formatDateIST(s.created_at)}</td>
                <td className="px-4 py-3 text-right">
                  {s.role === 'gym_desk' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRemoveTarget(s)}
                      className="text-danger hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Desk Executive</DialogTitle>
            <DialogDescription>
              Creates a desk login with limited permissions (members, subscriptions, check-ins,
              shifts).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="st-name">Full Name</Label>
              <Input
                id="st-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Anil Kumar"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-email">Email</Label>
              <Input
                id="st-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="desk.new@gymos.test"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? 'Creating…' : 'Create Desk Account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!removeTarget}
        onOpenChange={(o) => !o && setRemoveTarget(null)}
        title="Remove Desk Access?"
        description={`Remove ${removeTarget?.full_name ?? removeTarget?.email} from desk access at this gym?`}
        confirmLabel="Remove Access"
        destructive
        pending={pending}
        onConfirm={handleRemove}
      />
    </div>
  );
}
