'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getAdminGymDetail } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { EmptyState } from '@/components/shared/EmptyState';
import { AdminGymDetailClient } from '@/components/admin/AdminGymDetailClient';
import type { Gym, GymStaffMember } from '@/types/domain';

export default function AdminGymDetailPage() {
  const params = useParams<{ id: string }>();
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();

  const [detail, setDetail] = useState<{ gym: Gym; staff: GymStaffMember[] } | null>(null);
  const [notFoundState, setNotFoundState] = useState(false);

  useEffect(() => {
    if (!hydrated || !ctx.isPlatformAdmin) return;
    let active = true;
    getAdminGymDetail(params.id)
      .then((res) => {
        if (!active) return;
        if (!res) setNotFoundState(true);
        else setDetail(res);
      })
      .catch(() => setNotFoundState(true));
    return () => {
      active = false;
    };
  }, [hydrated, ctx.isPlatformAdmin, params.id, dbVersion]);

  if (!hydrated || (!detail && !notFoundState)) return <TableSkeleton />;
  if (notFoundState || !detail) {
    return <EmptyState title="Gym Not Found" description="No gym matches this ID." />;
  }

  return (
    <div>
      <PageHeader
        title={detail.gym.name}
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: detail.gym.name },
        ]}
      />
      <AdminGymDetailClient gym={detail.gym} staff={detail.staff} />
    </div>
  );
}
