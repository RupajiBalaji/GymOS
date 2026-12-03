import {
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  MinusCircle,
  ArrowRightLeft,
  Ban,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MembershipState, ShiftStatus } from '@/types/database';

type BadgeStatus = MembershipState | ShiftStatus;

const CONFIG: Record<
  BadgeStatus,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  active: {
    label: 'Active',
    className: 'bg-success-soft text-success border-success/30',
    icon: CheckCircle2,
  },
  expiring: {
    label: 'Expiring',
    className: 'bg-ember-soft text-ember border-ember/30',
    icon: Clock,
  },
  expired: {
    label: 'Expired',
    className: 'bg-danger-soft text-danger border-danger/30',
    icon: AlertCircle,
  },
  no_plan: {
    label: 'No Plan',
    className: 'bg-danger-soft text-danger border-danger/30',
    icon: XCircle,
  },
  pending: {
    label: 'Pending',
    className: 'bg-info-soft text-info border-info/30',
    icon: Clock,
  },
  removed: {
    label: 'Removed',
    className: 'bg-surface-2 text-muted border-border',
    icon: MinusCircle,
  },
  shifted_out: {
    label: 'Shifted Out',
    className: 'bg-surface-2 text-muted border-border',
    icon: ArrowRightLeft,
  },
  approved: {
    label: 'Approved',
    className: 'bg-info-soft text-info border-info/30',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-danger-soft text-danger border-danger/30',
    icon: XCircle,
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-surface-2 text-muted border-border',
    icon: Ban,
  },
  completed: {
    label: 'Completed',
    className: 'bg-success-soft text-success border-success/30',
    icon: CheckCircle2,
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: BadgeStatus;
  className?: string;
}) {
  const cfg = CONFIG[status] ?? CONFIG.pending;
  const Icon = cfg.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        cfg.className,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 stroke-[2]" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
