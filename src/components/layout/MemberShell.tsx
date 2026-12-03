'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Dumbbell, Utensils, TrendingUp, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/shared/Avatar';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { AppSwitcher } from './AppSwitcher';

const TABS = [
  { label: 'Home', href: '/app', icon: Home },
  { label: 'Workouts', href: '/app/workouts', icon: Dumbbell },
  { label: 'Diet', href: '/app/diet', icon: Utensils },
  { label: 'Progress', href: '/app/progress', icon: TrendingUp },
  { label: 'Gym', href: '/app/gym', icon: Building2 },
];

export function MemberShell({
  children,
  userName,
  gymName,
  staffHref,
}: {
  children: React.ReactNode;
  userName: string;
  gymName?: string | null;
  staffHref?: string | null;
}) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/app') return pathname === '/app';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-bg text-text">
      <div className="mx-auto flex min-h-screen max-w-[480px] flex-col border-x border-border/50 bg-bg">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-bg/95 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-lg font-bold tracking-wider text-accent">
              GymOS
            </span>
            {gymName && (
              <span className="truncate rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-muted">
                {gymName}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {staffHref && (
              <Link
                href={staffHref}
                className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-text hover:border-accent"
              >
                Staff
              </Link>
            )}
            <AppSwitcher />
            <ThemeToggle />
            <Link
              href="/app/profile"
              aria-label="Open profile"
              className="rounded-full focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Avatar name={userName} size="sm" />
            </Link>
          </div>
        </header>

        {/* Main Content */}
        <main id="main-content" className="flex-1 px-4 pb-24 pt-4">
          {children}
        </main>

        {/* Bottom Tab Bar */}
        <nav
          aria-label="Member navigation"
          className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-[480px] -translate-x-1/2 items-center justify-around border-t border-border bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors',
                  active ? 'text-accent' : 'text-muted hover:text-text',
                )}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />
                )}
                <Icon className={cn('h-5 w-5', active && 'stroke-[2.25]')} />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
