'use client';

import { useEffect, useState } from 'react';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getMemberShiftData } from '@/lib/api';
import { pickPrimaryMembership } from '@/lib/membership';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { ShiftClient } from '@/components/member-app/ShiftClient';
import type { Gym, ShiftRequest } from '@/types/domain';

export default function MemberShiftPage() {
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();
  const currentMembership = pickPrimaryMembership(ctx.memberships);

  const [data, setData] = useState<{
    allGyms: Gym[];
    otherGyms: Gym[];
    requests: ShiftRequest[];
  } | null>(null);

  useEffect(() => {
    if (!hydrated || !ctx.user) return;
    let active = true;
    getMemberShiftData(currentMembership?.gym_id ?? null)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hydrated, ctx.user?.id, currentMembership?.gym_id, dbVersion, ctx.user]);

  if (!hydrated || !data) return <MemberHomeSkeleton />;

  const currentGym = currentMembership
    ? data.allGyms.find((g) => g.id === currentMembership.gym_id) ?? null
    : null;

  return (
    <ShiftClient
      currentMembership={currentMembership}
      currentGym={currentGym}
      otherGyms={data.otherGyms}
      allGyms={data.allGyms}
      requests={data.requests}
    />
  );
}
