'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  suffix = '',
  hint,
  href,
  accent,
  icon,
  children,
}: {
  label: string;
  value: number | string | null;
  suffix?: string;
  hint?: string;
  href?: string;
  accent?: 'lime' | 'ember' | 'danger' | 'info' | 'default';
  icon?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const numericTarget = typeof value === 'number' ? value : null;
  const [displayNum, setDisplayNum] = useState(numericTarget ?? 0);

  useEffect(() => {
    if (numericTarget === null) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplayNum(numericTarget);
      return;
    }
    let frame = 0;
    const duration = 350;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayNum(Math.round(numericTarget * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [numericTarget]);

  const accentBorder =
    accent === 'lime'
      ? 'border-accent/35'
      : accent === 'ember'
        ? 'border-ember/35'
        : accent === 'danger'
          ? 'border-danger/35'
          : accent === 'info'
            ? 'border-info/35'
            : 'border-border';

  const content = (
    <div
      className={cn(
        'rounded-[14px] border bg-surface p-4 transition-colors',
        accentBorder,
        href && 'hover:border-accent/60 hover:bg-surface-2/40',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xs font-semibold tracking-wider text-muted">
          {label}
        </span>
        {icon && <span className="text-muted">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="font-mono text-3xl font-semibold tabular-nums text-text">
          {value === null ? '—' : numericTarget !== null ? displayNum.toLocaleString('en-IN') : value}
        </span>
        {suffix && value !== null && <span className="font-mono text-sm text-muted">{suffix}</span>}
      </div>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {children}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block focus-visible:outline-none">
        {content}
      </Link>
    );
  }
  return content;
}
