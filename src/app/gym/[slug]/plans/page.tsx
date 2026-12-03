'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb, listPlansWithCounts } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { Forbidden403 } from '@/components/shared/Forbidden403';
import { PlansClient } from '@/components/members/PlansClient';
import type { Plan } from '@/types/domain';

export default function PlansPage() {
  const params = useParams<{ slug: string }>();
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();
  const [plans, setPlans] = useState<Array<Plan & { active_count: number }> | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const gym = hydrated ? getDb().gyms.find((g) => g.slug === params.slug) : null;

  useEffect(() => {
    if (!gym) return;
    const staffRole = ctx.staffRoles.find((r) => r.gym_id === gym.id);
    if (!ctx.isPlatformAdmin && staffRole?.role !== 'gym_owner') {
      setForbidden(true);
      return;
    }
    setForbidden(false);
    let active = true;
    listPlansWithCounts(gym.id)
      .then((res) => {
        if (active) setPlans(res);
      })
      .catch(() => setForbidden(true));
    return () => {
      active = false;
    };
  }, [gym?.id, dbVersion, ctx.isPlatformAdmin, ctx.staffRoles, gym]);

  if (!hydrated || !gym) return <TableSkeleton />;
  if (forbidden) return <Forbidden403 description="Only gym owners can manage plans." />;
  if (!plans) return <TableSkeleton />;

  return (
    <div>
      <PageHeader
        title="Plans"
        description="Manage membership plans. Past subscriptions keep their original snapshot."
      />
      <PlansClient gymId={gym.id} plans={plans} />
    </div>
  );
}
