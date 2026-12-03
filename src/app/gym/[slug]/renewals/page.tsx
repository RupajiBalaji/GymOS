'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb, listRenewals } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { RenewalsClient } from '@/components/members/RenewalsClient';
import type { MemberOverview, Plan } from '@/types/domain';

function RenewalsContent() {
  const params = useParams<{ slug: string }>();
  const sp = useSearchParams();
  const { hydrated } = useAuth();
  const dbVersion = useDbVersion();

  const wParam = sp.get('window');
  const w = wParam === '15' || wParam === '30' || wParam === 'expired' ? wParam : '7';

  const [data, setData] = useState<{ members: MemberOverview[]; plans: Plan[] } | null>(null);
  const gym = hydrated ? getDb().gyms.find((g) => g.slug === params.slug) : null;

  useEffect(() => {
    if (!gym) return;
    let active = true;
    listRenewals(gym.id, w)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [gym?.id, w, dbVersion, gym]);

  if (!hydrated || !gym || !data) return <TableSkeleton />;

  return (
    <div>
      <PageHeader
        title="Renewals"
        description="Follow up on expiring and recently expired memberships"
      />
      <RenewalsClient
        slug={params.slug}
        gymName={gym.name}
        windowType={w}
        members={data.members}
        plans={data.plans}
      />
    </div>
  );
}

export default function RenewalsPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <RenewalsContent />
    </Suspense>
  );
}
