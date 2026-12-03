'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb, listGymShifts } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { ShiftsClient, type ShiftRow } from '@/components/members/ShiftsClient';
import type { Member, Plan } from '@/types/domain';

export default function StaffShiftsPage() {
  const params = useParams<{ slug: string }>();
  const { hydrated } = useAuth();
  const dbVersion = useDbVersion();
  const [data, setData] = useState<{
    outgoing: ShiftRow[];
    incomingMembers: Member[];
    history: ShiftRow[];
    plans: Plan[];
  } | null>(null);

  const gym = hydrated ? getDb().gyms.find((g) => g.slug === params.slug) : null;

  useEffect(() => {
    if (!gym) return;
    let active = true;
    listGymShifts(gym.id)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [gym?.id, dbVersion, gym]);

  if (!hydrated || !gym || !data) return <TableSkeleton />;

  return (
    <div>
      <PageHeader
        title="Gym Shifts"
        description="Approve outgoing member transfers and activate incoming shifted members."
      />
      <ShiftsClient
        slug={params.slug}
        outgoing={data.outgoing}
        incomingMembers={data.incomingMembers}
        history={data.history}
        plans={data.plans}
      />
    </div>
  );
}
