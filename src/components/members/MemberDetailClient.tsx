'use client';

import { useState } from 'react';
import {
  CreditCard,
  UserCheck,
  Pencil,
  Trash2,
  RotateCcw,
  Phone,
  Mail,
  QrCode,
  CheckCircle2,
  Ban,
  MoreVertical,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AuditEvent, Checkin, MemberOverview, Plan, Subscription } from '@/types/domain';
import {
  daysLeft,
  formatDateIST,
  formatDateTimeIST,
  formatINR,
  formatPhone,
  formatRelative,
  formatTimeIST,
} from '@/lib/format';
import {
  deskCheckin,
  removeMember,
  restoreMember,
  updateMember,
  voidSubscription,
} from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { Avatar } from '@/components/shared/Avatar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { WhatsAppButton } from '@/components/shared/WhatsAppButton';
import { CopyButton } from '@/components/shared/CopyButton';
import { Ring } from '@/components/shared/Ring';
import { ReasonDialog } from '@/components/shared/ReasonDialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { RecordSubscriptionDialog } from './RecordSubscriptionDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const REMOVE_REASONS = ['Relocated', 'Cost', 'Injury', 'Lost interest', 'Switched gym', 'Other'];

export function MemberDetailClient({
  slug,
  gymId,
  gymName,
  member,
  subscriptions,
  checkins,
  plans,
  auditEvents,
  isOwner,
  appUrl,
  onChanged,
}: {
  slug: string;
  gymId: string;
  gymName: string;
  member: MemberOverview;
  subscriptions: Subscription[];
  checkins: Checkin[];
  plans: Plan[];
  auditEvents: AuditEvent[];
  isOwner: boolean;
  appUrl: string;
  onChanged?: () => void;
}) {
  const [subDialogOpen, setSubDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [voidSubId, setVoidSubId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [editName, setEditName] = useState(member.full_name);
  const [editPhone, setEditPhone] = useState(member.phone ?? '');
  const [editEmail, setEditEmail] = useState(member.email ?? '');
  const [editEmergency, setEditEmergency] = useState(member.emergency_contact ?? '');
  const [editNotes, setEditNotes] = useState(member.notes ?? '');

  const left = daysLeft(member.current_ends_on);
  const isRemovedOrShifted = member.state === 'removed' || member.state === 'shifted_out';

  const handleDeskCheckin = async () => {
    setPending(true);
    try {
      const res = await deskCheckin(member.id);
      if (res.status === 'ok') toast.success(`${member.full_name} checked in!`);
      else if (res.status === 'already') toast.info('Already checked in today.');
      else if (res.status === 'expired') toast.error('Subscription expired — renew first.');
      else toast.error('Member is not active.');
      onChanged?.();
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    try {
      await updateMember(gymId, member.id, {
        full_name: editName,
        phone: editPhone,
        email: editEmail,
        emergency_contact: editEmergency,
        notes: editNotes,
      });
      toast.success('Member updated');
      setEditDialogOpen(false);
      onChanged?.();
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  const handleRemove = async (reason: string) => {
    setPending(true);
    try {
      await removeMember(member.id, reason);
      toast.success('Member removed (history preserved)');
      setRemoveDialogOpen(false);
      onChanged?.();
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  const handleRestore = async () => {
    setPending(true);
    try {
      await restoreMember(member.id);
      toast.success('Member restored');
      setRestoreDialogOpen(false);
      onChanged?.();
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  const handleVoid = async (reason: string) => {
    if (!voidSubId) return;
    setPending(true);
    try {
      await voidSubscription(voidSubId, reason);
      toast.success('Subscription voided');
      setVoidSubId(null);
      onChanged?.();
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setPending(false);
    }
  };

  const visits30d = checkins.filter((c) => {
    const d = new Date(c.checked_in_at).getTime();
    return Date.now() - d <= 30 * 86400_000;
  }).length;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Avatar name={member.full_name} size="lg" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl font-bold text-text">{member.full_name}</h2>
                  <StatusBadge status={member.membership_state} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                  {member.phone && (
                    <a
                      href={`tel:${member.phone}`}
                      className="inline-flex items-center gap-1 font-mono hover:text-text"
                    >
                      <Phone className="h-3 w-3" />
                      {formatPhone(member.phone)}
                    </a>
                  )}
                  {member.email && (
                    <a
                      href={`mailto:${member.email}`}
                      className="inline-flex items-center gap-1 hover:text-text"
                    >
                      <Mail className="h-3 w-3" />
                      {member.email}
                    </a>
                  )}
                  <span>Joined {formatDateIST(member.joined_on)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isRemovedOrShifted && (
                <>
                  <Button onClick={() => setSubDialogOpen(true)}>
                    <CreditCard className="h-4 w-4" />
                    Record Subscription
                  </Button>
                  <Button variant="outline" onClick={handleDeskCheckin} disabled={pending}>
                    <UserCheck className="h-4 w-4" />
                    Manual Check-in
                  </Button>
                </>
              )}

              <WhatsAppButton
                phone={member.phone}
                message={`Hi ${member.full_name.split(' ')[0]}, greetings from ${gymName}!`}
              />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="More member actions">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setEditDialogOpen(true)}>
                    <Pencil className="h-4 w-4" />
                    <span>Edit details</span>
                  </DropdownMenuItem>
                  {isRemovedOrShifted ? (
                    <DropdownMenuItem onSelect={() => setRestoreDialogOpen(true)}>
                      <RotateCcw className="h-4 w-4 text-success" />
                      <span>Restore member</span>
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      onSelect={() => setRemoveDialogOpen(true)}
                      className="text-danger focus:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Remove member</span>
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="subscriptions">
            Subscriptions ({subscriptions.length})
          </TabsTrigger>
          <TabsTrigger value="attendance">Attendance ({checkins.length})</TabsTrigger>
          {isOwner && <TabsTrigger value="activity">Activity</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Current Plan</CardTitle>
              <CardDescription>Active or most recent subscription</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              {member.current_plan ? (
                <>
                  <div>
                    <p className="text-lg font-semibold text-text">{member.current_plan}</p>
                    <p className="text-xs text-muted">
                      Ends on{' '}
                      <span className="font-mono font-medium text-text">
                        {formatDateIST(member.current_ends_on)}
                      </span>
                    </p>
                  </div>
                  <Ring
                    progress={left !== null ? Math.max(0, Math.min(1, left / 30)) : 0}
                    label={left !== null ? (left >= 0 ? left : 0) : '—'}
                    sublabel="days"
                    colorClass={
                      member.membership_state === 'expired'
                        ? 'stroke-danger'
                        : member.membership_state === 'expiring'
                          ? 'stroke-ember'
                          : 'stroke-accent'
                    }
                  />
                </>
              ) : (
                <p className="text-sm text-muted">No subscription recorded yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Attendance Summary</CardTitle>
              <CardDescription>Recent activity at {gymName}</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3">
              <div className="rounded-[10px] bg-surface-2 p-3">
                <p className="text-xs text-muted">Last 30 d</p>
                <p className="mt-1 font-mono text-xl font-bold text-text">{visits30d}</p>
              </div>
              <div className="rounded-[10px] bg-surface-2 p-3">
                <p className="text-xs text-muted">Recent total</p>
                <p className="mt-1 font-mono text-xl font-bold text-text">{checkins.length}</p>
              </div>
              <div className="rounded-[10px] bg-surface-2 p-3">
                <p className="text-xs text-muted">Last visit</p>
                <p className="mt-1 text-xs font-semibold text-text">
                  {formatRelative(member.last_checkin_at)}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>App Account &amp; Notes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-surface-2 p-3.5">
                {member.user_id ? (
                  <div className="flex items-center gap-2 text-sm text-success">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Linked to member app account</span>
                  </div>
                ) : (
                  <>
                    <div className="text-sm">
                      <p className="font-medium text-text">Not signed up on the app yet</p>
                      <p className="text-xs text-muted">
                        {member.email
                          ? `Ask them to sign up using ${member.email} to auto-link.`
                          : 'Add an email address so they can sign up and link automatically.'}
                      </p>
                    </div>
                    {member.email && (
                      <CopyButton
                        text={`Sign up for ${gymName} on GymOS at ${appUrl}/signup using ${member.email}`}
                        label="Copy invite"
                      />
                    )}
                  </>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Emergency Contact
                  </p>
                  <p className="mt-1 text-text">{member.emergency_contact || '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">Notes</p>
                  <p className="mt-1 text-text">{member.notes || '—'}</p>
                </div>
              </div>

              {member.removed_reason && (
                <div className="rounded-[10px] border border-danger/30 bg-danger-soft/40 p-3 text-xs text-danger">
                  Status reason: <span className="font-semibold">{member.removed_reason}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscriptions">
          <Card>
            <CardHeader>
              <CardTitle>Subscription History</CardTitle>
              <CardDescription>Immutable ledger — mistakes are voided, never edited.</CardDescription>
            </CardHeader>
            <CardContent>
              {subscriptions.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">No subscriptions yet.</p>
              ) : (
                <div className="divide-y divide-border">
                  {subscriptions.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className={s.is_void ? 'opacity-60 line-through' : ''}>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-text">{s.plan_name}</span>
                          <span className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted">
                            {s.payment_mode}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-muted">
                          {formatDateIST(s.starts_on)} → {formatDateIST(s.ends_on)}
                        </p>
                        {s.note && <p className="mt-0.5 text-xs text-muted">{s.note}</p>}
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono text-sm font-semibold ${
                            s.is_void ? 'text-muted line-through' : 'text-accent'
                          }`}
                        >
                          {formatINR(s.amount_paise)}
                        </span>
                        {s.is_void ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-semibold text-danger">
                            <Ban className="h-3 w-3" />
                            Voided: {s.void_reason}
                          </span>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setVoidSubId(s.id)}
                            className="text-danger hover:text-danger"
                          >
                            Void
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            <CardHeader>
              <CardTitle>Recent Check-ins</CardTitle>
              <CardDescription>Last {checkins.length} visits</CardDescription>
            </CardHeader>
            <CardContent>
              {checkins.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">No check-ins recorded yet.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {checkins.map((c) => (
                    <li key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <span className="font-medium text-text">
                          {formatDateIST(c.checkin_date, 'EEE, d MMM yyyy')}
                        </span>
                        <span className="ml-2 font-mono text-xs text-muted">
                          {formatTimeIST(c.checked_in_at)}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] uppercase text-muted">
                        {c.method === 'qr' ? (
                          <QrCode className="h-3 w-3 text-accent" />
                        ) : (
                          <UserCheck className="h-3 w-3 text-info" />
                        )}
                        {c.method}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {isOwner && (
          <TabsContent value="activity">
            <Card>
              <CardHeader>
                <CardTitle>Audit Activity</CardTitle>
                <CardDescription>Owner-only log for this member</CardDescription>
              </CardHeader>
              <CardContent>
                {auditEvents.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted">No audit events recorded.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {auditEvents.map((ev) => (
                      <li key={ev.id} className="py-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-text">{ev.action}</span>
                          <span className="text-muted">{formatDateTimeIST(ev.created_at)}</span>
                        </div>
                        <p className="mt-0.5 text-muted">
                          By {(ev.meta?.actor_name as string) || 'System'}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      <RecordSubscriptionDialog
        open={subDialogOpen}
        onOpenChange={setSubDialogOpen}
        slug={slug}
        memberId={member.id}
        memberName={member.full_name}
        currentEndsOn={member.current_ends_on}
        plans={plans}
        onSuccess={onChanged}
      />

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Member</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditSave} className="mt-3 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-name">Full Name</Label>
              <Input id="edit-name" required value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-phone">Phone</Label>
              <Input
                id="edit-phone"
                required
                maxLength={10}
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-email">Email</Label>
              <Input id="edit-email" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-emergency">Emergency Contact</Label>
              <Input id="edit-emergency" value={editEmergency} onChange={(e) => setEditEmergency(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-notes">Notes</Label>
              <Textarea id="edit-notes" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? 'Saving…' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ReasonDialog
        open={removeDialogOpen}
        onOpenChange={setRemoveDialogOpen}
        title="Remove Member"
        description="The member's history and ledger are preserved. They will be hidden from default lists and can be restored anytime."
        confirmLabel="Remove Member"
        presets={REMOVE_REASONS}
        pending={pending}
        onSubmit={handleRemove}
      />

      <ConfirmDialog
        open={restoreDialogOpen}
        onOpenChange={setRestoreDialogOpen}
        title="Restore Member"
        description={`Restore ${member.full_name} back to active status?`}
        confirmLabel="Restore"
        pending={pending}
        onConfirm={handleRestore}
      />

      <ReasonDialog
        open={!!voidSubId}
        onOpenChange={(o) => !o && setVoidSubId(null)}
        title="Void Subscription"
        description="Voiding marks this payment entry as cancelled in the audit log. Record a new subscription if correcting an error."
        confirmLabel="Void Payment"
        pending={pending}
        onSubmit={handleVoid}
      />
    </div>
  );
}
