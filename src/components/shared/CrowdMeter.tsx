import { cn } from '@/lib/utils';

export function CrowdMeter({
  inGym,
  capacity,
  className,
}: {
  inGym: number;
  capacity: number;
  className?: string;
}) {
  const safeCap = Math.max(1, capacity);
  const pct = Math.min(100, Math.round((inGym / safeCap) * 100));

  const level = pct < 35 ? 'Quiet' : pct < 70 ? 'Moderate' : 'Busy';
  const barColor =
    pct < 35 ? 'bg-success' : pct < 70 ? 'bg-accent' : 'bg-ember';
  const badgeColor =
    pct < 35
      ? 'bg-success-soft text-success'
      : pct < 70
        ? 'bg-accent-soft text-accent'
        : 'bg-ember-soft text-ember';

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono font-semibold tabular-nums text-text">
          {inGym} <span className="font-sans font-normal text-muted">in the gym</span>
        </span>
        <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', badgeColor)}>
          {level} · {pct}%
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Gym crowd: ${inGym} of ${safeCap} capacity (${level})`}
      >
        <div
          className={cn('h-full rounded-full transition-all duration-500', barColor)}
          style={{ width: `${Math.max(4, pct)}%` }}
        />
      </div>
    </div>
  );
}
