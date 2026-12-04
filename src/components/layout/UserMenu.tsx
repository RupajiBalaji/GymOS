'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { KeyRound, LogOut, ArrowLeftRight, User } from 'lucide-react';
import { signOut } from '@/lib/api';
import { Avatar } from '@/components/shared/Avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

export function UserMenu({
  name,
  email,
  roleLabel,
  showMemberSwitch,
  showStaffSwitch,
  staffHref,
  profileHref = '/app/profile',
}: {
  name: string;
  email?: string;
  roleLabel?: string;
  showMemberSwitch?: boolean;
  showStaffSwitch?: boolean;
  staffHref?: string;
  profileHref?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const handleSignOut = async () => {
    await signOut();
    if (pathname.startsWith('/admin')) {
      router.push('/admin/login');
      return;
    }
    const gymMatch = pathname.match(/^\/gym\/([^/]+)/);
    if (gymMatch) {
      router.push(`/gym/${gymMatch[1]}/login`);
      return;
    }
    router.push('/login');
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="flex h-10 items-center gap-2 rounded-full px-1.5 pr-2.5"
          aria-label="Open user menu"
        >
          <Avatar name={name} size="sm" />
          <span className="hidden text-left text-xs sm:block">
            <span className="block font-semibold text-text leading-tight">{name}</span>
            {roleLabel && (
              <span className="block text-[10px] uppercase tracking-wider text-muted">
                {roleLabel}
              </span>
            )}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="normal-case">
          <p className="text-sm font-semibold text-text">{name}</p>
          {email && <p className="text-xs font-normal text-muted truncate">{email}</p>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {showMemberSwitch && (
          <DropdownMenuItem asChild>
            <Link href="/app">
              <ArrowLeftRight className="h-4 w-4 text-accent" />
              <span>Member view</span>
            </Link>
          </DropdownMenuItem>
        )}

        {showStaffSwitch && staffHref && (
          <DropdownMenuItem asChild>
            <Link href={staffHref}>
              <ArrowLeftRight className="h-4 w-4 text-accent" />
              <span>Staff view</span>
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuItem asChild>
          <Link href={profileHref}>
            <User className="h-4 w-4 text-muted" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link href="/account/password">
            <KeyRound className="h-4 w-4 text-muted" />
            <span>Change password</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-danger focus:text-danger" onSelect={handleSignOut}>
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
