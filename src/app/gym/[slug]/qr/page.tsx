'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth, useDbVersion, useGym } from '@/hooks/use-gymos';
import { getGymCheckinKey } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { QrPosterClient } from '@/components/members/QrPosterClient';

export default function QrPosterPage() {
  const params = useParams<{ slug: string }>();
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();
  const { gym, loading } = useGym(params.slug);
  const [secret, setSecret] = useState<string | null>(null);

  useEffect(() => {
    if (!gym?.id) return;
    let active = true;
    void getGymCheckinKey(gym.id)
      .then((key) => {
        if (active) setSecret(key);
      })
      .catch(() => {
        if (active) setSecret('');
      });
    return () => {
      active = false;
    };
  }, [gym?.id, dbVersion]);

  if (!hydrated || loading || !gym || secret === null) return <TableSkeleton />;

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
