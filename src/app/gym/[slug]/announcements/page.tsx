'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb, listAnnouncements } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { AnnouncementsClient } from '@/components/members/AnnouncementsClient';
import type { Announcement } from '@/types/domain';

export default function AnnouncementsPage() {
  const params = useParams<{ slug: string }>();
  const { hydrated } = useAuth();
  const dbVersion = useDbVersion();
  const [items, setItems] = useState<Announcement[] | null>(null);

  const gym = hydrated ? getDb().gyms.find((g) => g.slug === params.slug) : null;

  useEffect(() => {
    if (!gym) return;
    let active = true;
    listAnnouncements(gym.id)
      .then((res) => {
        if (active) setItems(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [gym?.id, dbVersion, gym]);

  if (!hydrated || !gym || !items) return <TableSkeleton />;

  return (
    <div>
      <PageHeader
        title="Announcements"
        description="Shown on the member Home screen and Lobby Display."
      />
      <AnnouncementsClient gymId={gym.id} announcements={items} />
    </div>
  );
}
