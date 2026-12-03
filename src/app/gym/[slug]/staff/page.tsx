'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb, gymStaffList } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { Forbidden403 } from '@/components/shared/Forbidden403';
import { StaffPageClient } from '@/components/members/StaffPageClient';
import type { GymStaffMember } from '@/types/domain';

export default function StaffPage() {
  const params = useParams<{ slug: string }>();
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();
  const [staff, setStaff] = useState<GymStaffMember[] | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const gym = hydrated ? getDb().gyms.find((g) => g.slug === params.slug) : null;

  useEffect(() => {
    if (!gym) return;
    const sr = ctx.staffRoles.find((r) => r.gym_id === gym.id);
    if (!ctx.isPlatformAdmin && sr?.role !== 'gym_owner') {
      setForbidden(true);
      return;
    }
    setForbidden(false);
    let active = true;
    gymStaffList(gym.id)
      .then((res) => {
        if (active) setStaff(res);
      })
      .catch(() => setForbidden(true));
    return () => {
      active = false;
    };
  }, [gym?.id, dbVersion, ctx.isPlatformAdmin, ctx.staffRoles, gym]);

  if (!hydrated || !gym) return <TableSkeleton />;
  if (forbidden) return <Forbidden403 description="Only gym owners can manage staff." />;
  if (!staff) return <TableSkeleton />;

  return (
    <div>
      <PageHeader
        title="Staff"
        description="Manage owners and front-desk executives for this gym."
      />
      <StaffPageClient gymId={gym.id} staff={staff} />
    </div>
  );
}
