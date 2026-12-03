'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb, listCheckinsByDate } from '@/lib/api';
import { todayISTString } from '@/lib/format';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { CheckinsClient } from '@/components/members/CheckinsClient';

function CheckinsContent() {
  const params = useParams<{ slug: string }>();
  const sp = useSearchParams();
  const { hydrated } = useAuth();
  const dbVersion = useDbVersion();

  const dateParam = sp.get('date');
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayISTString();

  const [rows, setRows] = useState<
    Array<{
      id: string;
      gym_id: string;
      member_id: string;
      checked_in_at: string;
      checkin_date: string;
      method: 'qr' | 'desk';
      members: { full_name: string; phone: string | null } | null;
    }> | null
  >(null);

  const gym = hydrated ? getDb().gyms.find((g) => g.slug === params.slug) : null;

  useEffect(() => {
    if (!gym) return;
    let active = true;
    listCheckinsByDate(gym.id, date)
      .then((res) => {
        if (active) setRows(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [gym?.id, date, dbVersion, gym]);

  if (!hydrated || !gym || !rows) return <TableSkeleton />;

  return (
    <div>
      <PageHeader title="Check-ins" description="Live attendance & manual desk check-in" />
      <CheckinsClient slug={params.slug} gymId={gym.id} date={date} initialRows={rows} />
    </div>
  );
}

export default function CheckinsPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <CheckinsContent />
    </Suspense>
  );
}
