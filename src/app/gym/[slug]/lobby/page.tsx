'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useAuth, useDbVersion, useGym } from '@/hooks/use-gymos';
import { getGymCheckinKey, gymDashboard, listAnnouncements } from '@/lib/api';
import type { Announcement } from '@/types/domain';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { LobbyClient } from '@/components/members/LobbyClient';

export default function LobbyPage() {
  const params = useParams<{ slug: string }>();
  const { hydrated } = useAuth();
  const dbVersion = useDbVersion();
  const { gym, loading } = useGym(params.slug);
  const [bundle, setBundle] = useState<{
    secret: string;
    crowd: number;
    announcements: Announcement[];
    checkins: Array<{
      id: string;
      checked_in_at: string;
      members: { full_name: string } | null;
    }>;
  } | null>(null);

  useEffect(() => {
    if (!gym?.id) return;
    let active = true;
    void Promise.all([
      getGymCheckinKey(gym.id),
      gymDashboard(gym.id),
      listAnnouncements(gym.id),
    ])
      .then(([secret, dash, announcements]) => {
        if (!active) return;
        setBundle({
          secret,
          crowd: Number(dash.dashboard.in_gym_now ?? 0),
          announcements,
          checkins: dash.recentCheckins.slice(0, 8).map((c) => ({
            id: c.id,
            checked_in_at: c.checked_in_at,
            members: { full_name: c.members?.full_name ?? 'Member' },
          })),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [gym?.id, dbVersion]);

  if (!hydrated || loading || !gym || !bundle) return <TableSkeleton />;

  return (
    <LobbyClient
      slug={gym.slug}
      gymName={gym.name}
      capacity={gym.capacity}
      checkinKey={bundle.secret}
      crowd={bundle.crowd}
      checkins={bundle.checkins}
      announcements={bundle.announcements}
    />
  );
}
