'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { StaffShell } from '@/components/layout/StaffShell';
import { DashboardSkeleton } from '@/components/shared/Skeletons';
import { Forbidden403 } from '@/components/shared/Forbidden403';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { hydrated, ctx } = useAuth();
  useDbVersion();

  const isLoginRoute = pathname === '/admin/login';

  useEffect(() => {
    if (!isLoginRoute && hydrated && !ctx.user) {
      router.replace('/admin/login');
    }
  }, [isLoginRoute, hydrated, ctx.user, router]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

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
