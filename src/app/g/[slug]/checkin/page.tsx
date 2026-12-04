'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-gymos';
import { getGymPublicInfo } from '@/lib/api';
import type { Gym } from '@/types/domain';
import { QrCheckinClient } from '@/components/member-app/QrCheckinClient';

function QrCheckinContent() {
  const params = useParams<{ slug: string }>();
  const sp = useSearchParams();
  const { hydrated, ctx } = useAuth();
  const [gym, setGym] = useState<Gym | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void getGymPublicInfo(params.slug).then((g) => {
      if (active) {
        setGym(g);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [params.slug]);

  if (!hydrated || loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <div className="h-16 w-16 animate-pulse rounded-full bg-surface-2" />
      </main>
    );
  }

  return (
    <QrCheckinClient
      slug={params.slug}
      gymName={gym?.name ?? null}
      checkinKey={sp.get('k') ?? ''}
      geofenceEnforced={gym?.geofence_enforced ?? false}
      isAuthenticated={!!ctx.user}
    />
  );
}

export default function QrCheckinPage() {
  return (
    <Suspense>
      <QrCheckinContent />
    </Suspense>
  );
}
