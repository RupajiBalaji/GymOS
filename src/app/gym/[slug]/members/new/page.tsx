'use client';

import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { AddMemberForm } from '@/components/members/AddMemberForm';

export default function NewMemberPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { hydrated } = useAuth();
  useDbVersion();

  if (!hydrated) return <TableSkeleton />;

  const db = getDb();
  const gym = db.gyms.find((g) => g.slug === slug);
  if (!gym) return null;

  const plans = db.plans
    .filter((p) => p.gym_id === gym.id && p.is_active)
    .sort((a, b) => a.duration_days - b.duration_days);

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
