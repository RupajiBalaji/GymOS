'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { UserPlus } from 'lucide-react';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb, listMembers } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { Button } from '@/components/ui/button';
import { MembersListClient } from '@/components/members/MembersListClient';
import type { MemberOverview } from '@/types/domain';

function MembersContent() {
  const params = useParams<{ slug: string }>();
  const sp = useSearchParams();
  const { hydrated } = useAuth();
  const dbVersion = useDbVersion();

  const slug = params.slug;
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const pageSize = 25;
  const state = sp.get('state') || 'all';
  const sort = sp.get('sort') || 'name';
  const q = sp.get('q') || '';

  const [data, setData] = useState<{ members: MemberOverview[]; total: number } | null>(null);
  const gym = hydrated ? getDb().gyms.find((g) => g.slug === slug) : null;

  useEffect(() => {
    if (!gym) return;
    let active = true;
    listMembers({ gymId: gym.id, q, state, sort, page, pageSize })
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [gym?.id, q, state, sort, page, dbVersion, gym]);

  if (!hydrated || !gym || !data) {
    return <TableSkeleton />;
  }

  return (
    <div>
      <PageHeader
        title="Members"
        description={`${data.total} members matching current filter`}
        actions={
          <Button asChild>
            <Link href={`/gym/${slug}/members/new`}>
              <UserPlus className="h-4 w-4" />
              Add Member
            </Link>
          </Button>
        }
      />

      <MembersListClient
        slug={slug}
        gymId={gym.id}
        members={data.members}
        total={data.total}
        page={page}
        pageSize={pageSize}
        currentState={state}
        currentSort={sort}
        currentQ={q}
      />
    </div>
  );
}

export default function MembersPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <MembersContent />
    </Suspense>
  );
}
