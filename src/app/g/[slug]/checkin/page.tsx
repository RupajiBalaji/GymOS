'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-gymos';
import { getDb } from '@/lib/api';
import { QrCheckinClient } from '@/components/member-app/QrCheckinClient';

function QrCheckinContent() {
  const params = useParams<{ slug: string }>();
  const sp = useSearchParams();
  const { hydrated, ctx } = useAuth();

  if (!hydrated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <div className="h-16 w-16 animate-pulse rounded-full bg-surface-2" />
      </main>
    );
  }

  const gym = getDb().gyms.find((g) => g.slug === params.slug);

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
