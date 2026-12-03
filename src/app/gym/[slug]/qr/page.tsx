'use client';

import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { QrPosterClient } from '@/components/members/QrPosterClient';

export default function QrPosterPage() {
  const params = useParams<{ slug: string }>();
  const { hydrated, ctx } = useAuth();
  useDbVersion();

  if (!hydrated) return <TableSkeleton />;

  const db = getDb();
  const gym = db.gyms.find((g) => g.slug === params.slug);
  if (!gym) return null;

  const secret = db.gym_secrets.find((s) => s.gym_id === gym.id)?.checkin_key ?? '';
  const staffRole = ctx.staffRoles.find((r) => r.gym_id === gym.id);
  const isOwner = ctx.isPlatformAdmin || staffRole?.role === 'gym_owner';

  return (
    <div>
      <PageHeader
        title="Wall QR Poster"
        description="Print and display at the gym entrance for 5-second member check-ins."
      />
      <QrPosterClient
        slug={gym.slug}
        gymId={gym.id}
        gymName={gym.name}
        city={gym.city}
        checkinKey={secret}
        isOwner={isOwner}
      />
    </div>
  );
}
