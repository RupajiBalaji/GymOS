'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb, listAuditEvents } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { Forbidden403 } from '@/components/shared/Forbidden403';
import { AuditClient } from '@/components/members/AuditClient';
import type { AuditEvent } from '@/types/domain';

function AuditContent() {
  const params = useParams<{ slug: string }>();
  const sp = useSearchParams();
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();

  const page = Math.max(1, Number(sp.get('page')) || 1);
  const pageSize = 50;
  const actionFilter = sp.get('action') || 'all';

  const [data, setData] = useState<{ events: AuditEvent[]; total: number } | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const gym = hydrated ? getDb().gyms.find((g) => g.slug === params.slug) : null;

  useEffect(() => {
    if (!gym) return;
    const sr = ctx.staffRoles.find((r) => r.gym_id === gym.id);
    if (!ctx.isPlatformAdmin && sr?.role !== 'gym_owner') {
      setForbidden(true);
      return;
    }
    setForbidden(false);
    let active = true;
    listAuditEvents(gym.id, actionFilter, page, pageSize)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => setForbidden(true));
    return () => {
      active = false;
    };
  }, [gym?.id, actionFilter, page, dbVersion, ctx.isPlatformAdmin, ctx.staffRoles, gym]);

  if (!hydrated || !gym) return <TableSkeleton />;
  if (forbidden) return <Forbidden403 description="Only gym owners can view the audit log." />;
  if (!data) return <TableSkeleton />;

  return (
    <div>
      <PageHeader
        title="Audit Log"
        description="Read-only record of subscriptions, member removals, check-ins, and shifts."
      />
      <AuditClient
        events={data.events}
        total={data.total}
        page={page}
        pageSize={pageSize}
        currentAction={actionFilter}
      />
    </div>
  );
}

export default function AuditPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <AuditContent />
    </Suspense>
  );
}
