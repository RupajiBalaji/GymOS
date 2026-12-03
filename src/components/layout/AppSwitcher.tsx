'use client';

import Link from 'next/link';
import {
  LayoutGrid,
  Building2,
  LayoutDashboard,
  Smartphone,
  QrCode,
  MonitorPlay,
  PlaySquare,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-gymos';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

export function AppSwitcher({ currentSlug }: { currentSlug?: string }) {
  const { ctx } = useAuth();
  if (!ctx.user) return null;

  const activeSlug = currentSlug || ctx.staffRoles[0]?.slug;
  const canOpenStaff = ctx.isPlatformAdmin || ctx.staffRoles.length > 0;
  const canOpenMember = ctx.memberships.length > 0 || (!ctx.isPlatformAdmin && ctx.staffRoles.length === 0);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="App Switcher" title="App Switcher">
          <LayoutGrid className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Switch View</DropdownMenuLabel>
        <DropdownMenuSeparator />

        {ctx.isPlatformAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <Building2 className="h-4 w-4 text-accent" />
              <span>Admin Console</span>
            </Link>
          </DropdownMenuItem>
        )}

        {canOpenStaff && activeSlug && (
          <>
            <DropdownMenuItem asChild>
              <Link href={`/gym/${activeSlug}`}>
                <LayoutDashboard className="h-4 w-4 text-accent" />
                <span>Gym Desk</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/gym/${activeSlug}/qr`}>
                <QrCode className="h-4 w-4 text-muted" />
                <span>QR Poster</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/gym/${activeSlug}/lobby`}>
                <MonitorPlay className="h-4 w-4 text-muted" />
                <span>Lobby Display</span>
              </Link>
            </DropdownMenuItem>
          </>
        )}

        {canOpenMember && (
          <DropdownMenuItem asChild>
            <Link href="/app">
              <Smartphone className="h-4 w-4 text-ember" />
              <span>Member App</span>
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/demo">
            <PlaySquare className="h-4 w-4 text-info" />
            <span>Live Demo Studio</span>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
