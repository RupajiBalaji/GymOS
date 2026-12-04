'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getGymById } from '@/lib/api';
import { MemberShell } from '@/components/layout/MemberShell';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { pickPrimaryMembership } from '@/lib/membership';

export default function MemberAppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { hydrated, ctx } = useAuth();
  useDbVersion();

  const primary = pickPrimaryMembership(ctx.memberships);
  const [gymName, setGymName] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && !ctx.user) {
      router.replace('/login?next=/app');
    }
  }, [hydrated, ctx.user, router]);

  useEffect(() => {
    let active = true;
    if (!primary?.gym_id) {
      setGymName(null);
      return;
    }
    void getGymById(primary.gym_id).then((g) => {
      if (active) setGymName(g?.name ?? null);
    });
    return () => {
      active = false;
    };
  }, [primary?.gym_id]);

  if (!hydrated || !ctx.user) {
    return (
      <div className="mx-auto max-w-[480px] p-4">
        <MemberHomeSkeleton />
      </div>
    );
  }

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
