'use client';

import { useEffect, useState } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useAuth, useDbVersion, useGym } from '@/hooks/use-gymos';
import { listGymShifts } from '@/lib/api';
import { StaffShell } from '@/components/layout/StaffShell';
import { DashboardSkeleton } from '@/components/shared/Skeletons';
import { Forbidden403 } from '@/components/shared/Forbidden403';

export default function GymLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ slug: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();

  const slug = params.slug;
  const isLoginRoute = pathname === `/gym/${slug}/login`;
  const { gym, role, loading: gymLoading } = useGym(isLoginRoute ? '' : slug);
  const [pendingShiftsCount, setPendingShiftsCount] = useState(0);

  useEffect(() => {
    if (!isLoginRoute && hydrated && !ctx.user) {
      router.replace(
        `/gym/${slug}/login?next=${encodeURIComponent(pathname || `/gym/${slug}`)}`
      );
    }
  }, [isLoginRoute, hydrated, ctx.user, router, slug, pathname]);

  useEffect(() => {
    if (isLoginRoute || !gym?.id) return;
    let active = true;
    void listGymShifts(gym.id)
      .then((res) => {
        if (active) {
          setPendingShiftsCount(
            res.outgoing.length + res.incomingMembers.length
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isLoginRoute, gym?.id, dbVersion]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (!hydrated || !ctx.user || gymLoading) {
    return (
      <div className="min-h-screen bg-bg p-6">
        <DashboardSkeleton />
      </div>
    );
  }

  if (!gym || !role) {
    return (
      <Forbidden403
        title="Gym Access Denied"
        description={`No accessible gym found for slug "${slug}".`}
      />
    );
  }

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
