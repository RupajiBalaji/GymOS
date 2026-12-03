'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb } from '@/lib/api';
import { StaffShell } from '@/components/layout/StaffShell';
import { DashboardSkeleton } from '@/components/shared/Skeletons';
import { Forbidden403 } from '@/components/shared/Forbidden403';

export default function GymLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { hydrated, ctx } = useAuth();
  useDbVersion();

  const slug = params.slug;

  useEffect(() => {
    if (hydrated && !ctx.user) {
      router.replace(`/login?next=${encodeURIComponent(`/gym/${slug}`)}`);
    }
  }, [hydrated, ctx.user, router, slug]);

  if (!hydrated || !ctx.user) {
    return (
      <div className="min-h-screen bg-bg p-6">
        <DashboardSkeleton />
      </div>
    );
  }

  const db = getDb();
  const gym = db.gyms.find((g) => g.slug === slug);
  if (!gym) {
    return (
      <Forbidden403
        title="Gym Not Found"
        description={`No gym exists with slug "${slug}".`}
      />
    );
  }

  const staffRole = ctx.staffRoles.find((r) => r.gym_id === gym.id);
  if (!ctx.isPlatformAdmin && !staffRole) {
    return (
      <Forbidden403
        title="403 — Gym Access Denied"
        description={`You don't have staff access to ${gym.name}.`}
      />
    );
  }

  const role = ctx.isPlatformAdmin ? 'platform_admin' : staffRole!.role;
  const pendingShiftsCount =
    db.shift_requests.filter((s) => s.from_gym_id === gym.id && s.status === 'pending').length +
    db.members.filter((m) => m.gym_id === gym.id && m.state === 'pending').length;

  const userName = ctx.profile?.full_name || ctx.user.email;

  return (
    <StaffShell
      gymId={gym.id}
      slug={gym.slug}
      gymName={gym.name}
      role={role}
      userName={userName}
      userEmail={ctx.user.email}
      staffRoles={ctx.staffRoles}
      isPlatformAdmin={ctx.isPlatformAdmin}
      hasMemberships={ctx.memberships.length > 0}
      pendingShiftsCount={pendingShiftsCount}
    >
      {children}
    </StaffShell>
  );
}
