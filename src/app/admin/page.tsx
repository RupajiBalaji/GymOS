'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, Users, ScanLine, ArrowLeftRight, Plus } from 'lucide-react';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { platformOverview } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { DashboardSkeleton } from '@/components/shared/Skeletons';
import { Button } from '@/components/ui/button';
import { AdminOverviewClient } from '@/components/admin/AdminOverviewClient';
import type { PlatformOverviewGym } from '@/types/domain';

export default function AdminPage() {
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();
  const [gyms, setGyms] = useState<PlatformOverviewGym[] | null>(null);

  useEffect(() => {
    if (!hydrated || !ctx.isPlatformAdmin) return;
    let active = true;
    platformOverview()
      .then((res) => {
        if (active) setGyms(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hydrated, ctx.isPlatformAdmin, dbVersion]);

  if (!hydrated || !gyms) return <DashboardSkeleton />;

  const totalActive = gyms.reduce((s, g) => s + Number(g.active_members), 0);
  const totalToday = gyms.reduce((s, g) => s + Number(g.checkins_today), 0);
  const totalShifts = gyms.reduce((s, g) => s + Number(g.shifted_in_30d), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Overview"
        description="Compare gyms and onboard new locations."
        actions={
          <Button asChild>
            <Link href="/admin/gyms/new">
              <Plus className="h-4 w-4" />
              Create Gym
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Gyms" value={gyms.length} accent="lime" icon={<Building2 className="h-4 w-4" />} />
        <StatCard label="Active Members" value={totalActive} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Check-ins Today" value={totalToday} icon={<ScanLine className="h-4 w-4" />} />
        <StatCard label="Shifts (30 d)" value={totalShifts} icon={<ArrowLeftRight className="h-4 w-4" />} />
      </div>

      <AdminOverviewClient gyms={gyms} />
    </div>
  );
}
