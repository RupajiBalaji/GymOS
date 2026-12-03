'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb } from '@/lib/api';
import { MemberShell } from '@/components/layout/MemberShell';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import type { MemberOverview } from '@/types/domain';

export function pickPrimaryMembership(memberships: MemberOverview[]): MemberOverview | null {
  if (memberships.length === 0) return null;
  return (
    memberships.find((m) => m.membership_state === 'active' || m.membership_state === 'expiring') ??
    memberships.find((m) => m.membership_state === 'pending') ??
    memberships.find((m) => m.state === 'active') ??
    memberships[0]
  );
}

export default function MemberAppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { hydrated, ctx } = useAuth();
  useDbVersion();

  useEffect(() => {
    if (hydrated && !ctx.user) {
      router.replace('/login?next=/app');
    }
  }, [hydrated, ctx.user, router]);

  if (!hydrated || !ctx.user) {
    return (
      <div className="mx-auto max-w-[480px] p-4">
        <MemberHomeSkeleton />
      </div>
    );
  }

  const primary = pickPrimaryMembership(ctx.memberships);
  const gymName = primary
    ? getDb().gyms.find((g) => g.id === primary.gym_id)?.name ?? null
    : null;

  const userName = ctx.profile?.full_name || ctx.user.email;
  const staffHref = ctx.isPlatformAdmin
    ? '/admin'
    : ctx.staffRoles.length > 0
      ? `/gym/${ctx.staffRoles[0].slug}`
      : null;

  return (
    <MemberShell userName={userName} gymName={gymName} staffHref={staffHref}>
      {children}
    </MemberShell>
  );
}
