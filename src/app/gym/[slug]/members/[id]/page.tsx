'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb, getMemberDetail } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { MemberDetailClient } from '@/components/members/MemberDetailClient';
import { EmptyState } from '@/components/shared/EmptyState';
import type { AuditEvent, Checkin, MemberOverview, Plan, Subscription } from '@/types/domain';

export default function MemberDetailPage() {
  const params = useParams<{ slug: string; id: string }>();
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();

  const [detail, setDetail] = useState<{
    member: MemberOverview;
    subscriptions: Subscription[];
    checkins: Checkin[];
    plans: Plan[];
    auditEvents: AuditEvent[];
  } | null>(null);
  const [notFoundState, setNotFoundState] = useState(false);

  const gym = hydrated ? getDb().gyms.find((g) => g.slug === params.slug) : null;

  useEffect(() => {
    if (!gym) return;
    let active = true;
    getMemberDetail(gym.id, params.id)
      .then((res) => {
        if (!active) return;
        if (!res) setNotFoundState(true);
        else setDetail(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [gym?.id, params.id, dbVersion, gym]);

  if (!hydrated || !gym || (!detail && !notFoundState)) {
    return <TableSkeleton />;
  }

  if (notFoundState || !detail) {
    return (
      <EmptyState
        title="Member Not Found"
        description="This member record does not exist in this gym."
      />
    );
  }

  const staffRole = ctx.staffRoles.find((r) => r.gym_id === gym.id);
  const isOwner = ctx.isPlatformAdmin || staffRole?.role === 'gym_owner';

  return (
    <div>
      <PageHeader
        title={detail.member.full_name}
        breadcrumbs={[
          { label: 'Members', href: `/gym/${params.slug}/members` },
          { label: detail.member.full_name },
        ]}
      />
      <MemberDetailClient
        slug={params.slug}
        gymId={gym.id}
        gymName={gym.name}
        member={detail.member}
        subscriptions={detail.subscriptions}
        checkins={detail.checkins}
        plans={detail.plans}
        auditEvents={detail.auditEvents}
        isOwner={isOwner}
        appUrl={typeof window !== 'undefined' ? window.location.origin : ''}
      />
    </div>
  );
}
