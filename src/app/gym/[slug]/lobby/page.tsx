'use client';

import { useParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDb } from '@/lib/api';
import { TableSkeleton } from '@/components/shared/Skeletons';
import { LobbyClient } from '@/components/members/LobbyClient';

export default function LobbyPage() {
  const params = useParams<{ slug: string }>();
  const { hydrated } = useAuth();
  useDbVersion();

  if (!hydrated) return <TableSkeleton />;

  const db = getDb();
  const gym = db.gyms.find((g) => g.slug === params.slug);
  if (!gym) return null;

  const secret = db.gym_secrets.find((s) => s.gym_id === gym.id)?.checkin_key ?? '';
  const memberMap = new Map(db.members.map((m) => [m.id, m.full_name]));
  const checkins = db.checkins
    .filter((c) => c.gym_id === gym.id)
    .sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at))
    .slice(0, 8)
    .map((c) => ({
      id: c.id,
      checked_in_at: c.checked_in_at,
      members: { full_name: memberMap.get(c.member_id) ?? 'Member' },
    }));

  const cutoff = Date.now() - 90 * 60_000;
  const crowd = db.checkins.filter(
    (c) => c.gym_id === gym.id && new Date(c.checked_in_at).getTime() > cutoff,
  ).length;

  const announcements = db.announcements
    .filter((a) => a.gym_id === gym.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 3);

  return (
    <LobbyClient
      slug={gym.slug}
      gymName={gym.name}
      capacity={gym.capacity}
      checkinKey={secret}
      checkins={checkins}
      crowd={crowd}
      announcements={announcements}
    />
  );
}
