import { cn } from '@/lib/utils';

export function Ring({
  progress,
  size = 64,
  strokeWidth = 5,
  colorClass = 'stroke-accent',
  label,
  sublabel,
  className,
}: {
  progress: number; // 0 to 1
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
  label?: React.ReactNode;
  sublabel?: React.ReactNode;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped);

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-surface-2"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={strokeWidth}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={cn('transition-all duration-500', colorClass)}
        />
      </svg>
      {(label !== undefined || sublabel !== undefined) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
          {label !== undefined && (
            <span className="font-mono text-sm font-semibold tabular-nums text-text">{label}</span>
          )}
          {sublabel !== undefined && (
            <span className="mt-0.5 text-[10px] uppercase tracking-wider text-muted">
              {sublabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
