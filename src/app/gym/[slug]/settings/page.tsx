'use client';

import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { Forbidden403 } from '@/components/shared/Forbidden403';
import { SettingsClient } from '@/components/members/SettingsClient';

export default function SettingsPage() {
  const params = useParams<{ slug: string }>();
  const { hydrated, ctx } = useAuth();
  useDbVersion();

  if (!hydrated) return <TableSkeleton />;

  const gym = getDb().gyms.find((g) => g.slug === params.slug);
  if (!gym) return null;

  const sr = ctx.staffRoles.find((r) => r.gym_id === gym.id);
  if (!ctx.isPlatformAdmin && sr?.role !== 'gym_owner') {
    return <Forbidden403 description="Only gym owners can change gym settings." />;
  }

  return (
    <div>
      <PageHeader
        title="Gym Settings"
        description="Manage gym profile, capacity, and QR geofence enforcement."
      />
      <SettingsClient gym={gym} />
    </div>
  );
}
