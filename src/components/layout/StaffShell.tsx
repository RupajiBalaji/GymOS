'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  CalendarClock,
  ScanLine,
  ArrowLeftRight,
  Megaphone,
  QrCode,
  MonitorPlay,
  CreditCard,
  UserCog,
  FileText,
  Settings,
  Menu,
  X,
  Dumbbell,
  ShieldAlert,
  ChevronDown,
  Building2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AppRole, StaffRoleWithGym } from '@/types/database';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { UserMenu } from './UserMenu';
import { CommandPalette } from './CommandPalette';
import { AppSwitcher } from './AppSwitcher';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  ownerOnly?: boolean;
}

export function StaffShell({
  children,
  gymId,
  slug,
  gymName,
  role,
  userName,
  userEmail,
  staffRoles,
  isPlatformAdmin,
  hasMemberships,
  pendingShiftsCount = 0,
}: {
  children: React.ReactNode;
  gymId?: string;
  slug?: string;
  gymName: string;
  role: AppRole;
  userName: string;
  userEmail?: string;
  staffRoles: StaffRoleWithGym[];
  isPlatformAdmin: boolean;
  hasMemberships: boolean;
  pendingShiftsCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isOwnerOrAdmin = role === 'gym_owner' || role === 'platform_admin';
  const base = slug ? `/gym/${slug}` : '/admin';

  const navItems: NavItem[] = slug
    ? [
        { label: 'Dashboard', href: base, icon: LayoutDashboard },
        { label: 'Members', href: `${base}/members`, icon: Users },
        { label: 'Renewals', href: `${base}/renewals`, icon: CalendarClock },
        { label: 'Check-ins', href: `${base}/checkins`, icon: ScanLine },
        {
          label: 'Shifts',
          href: `${base}/shifts`,
          icon: ArrowLeftRight,
          badge: pendingShiftsCount,
        },
        { label: 'Announcements', href: `${base}/announcements`, icon: Megaphone },
        { label: 'QR Poster', href: `${base}/qr`, icon: QrCode },
        { label: 'Lobby Display', href: `${base}/lobby`, icon: MonitorPlay },
        { label: 'Plans', href: `${base}/plans`, icon: CreditCard, ownerOnly: true },
        { label: 'Staff', href: `${base}/staff`, icon: UserCog, ownerOnly: true },
        { label: 'Audit Log', href: `${base}/audit`, icon: FileText, ownerOnly: true },
        { label: 'Settings', href: `${base}/settings`, icon: Settings, ownerOnly: true },
      ]
    : [
        { label: 'Platform Overview', href: '/admin', icon: Building2 },
        { label: 'Create Gym', href: '/admin/gyms/new', icon: LayoutDashboard },
      ];

  const visibleGeneral = navItems.filter((i) => !i.ownerOnly);
  const visibleOwner = navItems.filter((i) => i.ownerOnly && isOwnerOrAdmin);

  const isActive = (href: string) => {
    if (href === base) return pathname === base;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const roleLabel =
    role === 'platform_admin'
      ? 'Platform Admin'
      : role === 'gym_owner'
        ? 'Owner'
        : 'Desk';

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-border px-4">
        <Link href={base} className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-accent text-accent-contrast">
            <Dumbbell className="h-4 w-4" />
          </div>
          <span className="font-display text-xl font-bold tracking-wider text-text">GymOS</span>
        </Link>
        <button
          type="button"
          className="rounded-lg p-1.5 text-muted hover:text-text lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Staff navigation">
        <div className="space-y-1">
          {visibleGeneral.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center justify-between rounded-[10px] px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-muted hover:bg-surface-2 hover:text-text',
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded-full bg-ember px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {visibleOwner.length > 0 && (
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Owner Controls
            </p>
            {visibleOwner.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-accent-soft text-accent'
                      : 'text-muted hover:bg-surface-2 hover:text-text',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      {isPlatformAdmin && slug && (
        <div className="border-t border-border p-3">
          <Button variant="outline" size="sm" asChild className="w-full">
            <Link href="/admin">
              <Building2 className="h-3.5 w-3.5" />
              Back to Admin
            </Link>
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-bg text-text">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-border bg-surface lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 border-r border-border bg-surface">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {isPlatformAdmin && slug && (
          <div className="flex items-center justify-center gap-2 border-b border-info/30 bg-info-soft px-4 py-1.5 text-xs font-medium text-info">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Platform admin view — viewing {gymName}</span>
          </div>
        )}

        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-bg/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-text lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            {staffRoles.length > 1 || isPlatformAdmin ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5 font-semibold">
                    <span className="truncate max-w-[160px] sm:max-w-[240px]">{gymName}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {isPlatformAdmin && (
                    <DropdownMenuItem onSelect={() => router.push('/admin')}>
                      <Building2 className="h-4 w-4 text-accent" />
                      <span>Platform Admin</span>
                    </DropdownMenuItem>
                  )}
                  {staffRoles.map((sr) => (
                    <DropdownMenuItem
                      key={sr.gym_id}
                      onSelect={() => router.push(`/gym/${sr.slug}`)}
                    >
                      <span>{sr.name}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <span className="font-display text-lg font-bold tracking-wide text-text truncate max-w-[180px] sm:max-w-none">
                {gymName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <CommandPalette gymId={gymId} slug={slug} />
            <AppSwitcher currentSlug={slug} />
            <ThemeToggle />
            <UserMenu
              name={userName}
              email={userEmail}
              roleLabel={roleLabel}
              showMemberSwitch={hasMemberships}
            />
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 p-4 pb-16 lg:p-6 lg:pb-16">
          {children}
        </main>
      </div>
    </div>
  );
}
