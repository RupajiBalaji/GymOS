'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { StaffShell } from '@/components/layout/StaffShell';
import { DashboardSkeleton } from '@/components/shared/Skeletons';
import { Forbidden403 } from '@/components/shared/Forbidden403';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { hydrated, ctx } = useAuth();
  useDbVersion();

  useEffect(() => {
    if (hydrated && !ctx.user) {
      router.replace('/login?next=/admin');
    }
  }, [hydrated, ctx.user, router]);

  if (!hydrated || !ctx.user) {
    return (
      <div className="min-h-screen bg-bg p-6">
        <DashboardSkeleton />
      </div>
    );
  }

  if (!ctx.isPlatformAdmin) {
    return <Forbidden403 description="Only Platform Admins can access /admin." />;
  }

  const userName = ctx.profile?.full_name || ctx.user.email;

  return (
    <StaffShell
      gymName="Platform Admin"
      role="platform_admin"
      userName={userName}
      userEmail={ctx.user.email}
      staffRoles={ctx.staffRoles}
      isPlatformAdmin={true}
      hasMemberships={ctx.memberships.length > 0}
    >
      {children}
    </StaffShell>
  );
}
