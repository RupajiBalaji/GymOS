'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth, useGym } from '@/hooks/use-gymos';
import { listPlansWithCounts } from '@/lib/api';
import type { Plan } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { AddMemberForm } from '@/components/members/AddMemberForm';

export default function NewMemberPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { hydrated } = useAuth();
  const { gym } = useGym(slug);
  const [plans, setPlans] = useState<Plan[] | null>(null);

  useEffect(() => {
    if (!gym) return;
    let active = true;
    void listPlansWithCounts(gym.id)
      .then((all) => {
        if (active) setPlans(all.filter((p) => p.is_active));
      })
      .catch(() => {
        if (active) setPlans([]);
      });
    return () => {
      active = false;
    };
  }, [gym]);

  if (!hydrated || !gym || plans === null) return <TableSkeleton />;

  return (
    <div>
      <PageHeader
        title="Add Member"
        description={`Register a new member at ${gym.name}`}
        breadcrumbs={[
          { label: 'Members', href: `/gym/${slug}/members` },
          { label: 'Add Member' },
        ]}
      />
      <AddMemberForm slug={slug} gymId={gym.id} plans={plans} />
    </div>
  );
}
