import { cn } from '@/lib/utils';

const PALETTES = [
  'bg-accent-soft text-accent border-accent/30',
  'bg-ember-soft text-ember border-ember/30',
  'bg-info-soft text-info border-info/30',
  'bg-success-soft text-success border-success/30',
];

function hashName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function Avatar({
  name,
  size = 'md',
  className,
}: {
  name: string | null | undefined;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const initials = getInitials(name);
  const palette = PALETTES[hashName(name || 'GymOS') % PALETTES.length];
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-12 w-12 text-base'
        : 'h-9 w-9 text-xs';

  return (
    <div
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border font-mono font-semibold select-none',
        sizeClass,
        palette,
        className,
      )}
    >
      {initials}
    </div>
  );
}
