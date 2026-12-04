'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Gym } from '@/types/domain';

const PUBLIC_GYM_COLUMNS =
  'id, slug, name, city, address, phone, lat, lng, geofence_enforced, geofence_radius_m, capacity, is_active, created_at';

export async function getPublicGymInfoServer(slug: string): Promise<Gym | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from('gyms')
    .select(PUBLIC_GYM_COLUMNS)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  return (data as Gym | null) ?? null;
}

export async function getPublicGymByIdServer(gymId: string): Promise<Gym | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from('gyms')
    .select(PUBLIC_GYM_COLUMNS)
    .eq('id', gymId)
    .maybeSingle();
  return (data as Gym | null) ?? null;
}

export async function listPublicGymsServer(): Promise<Gym[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from('gyms')
    .select(PUBLIC_GYM_COLUMNS)
    .eq('is_active', true)
    .order('name', { ascending: true });
  return (data ?? []) as Gym[];
}

export async function getShiftMemberNamesServer(
  gymId: string,
  memberIds: string[]
): Promise<Array<{ id: string; full_name: string }>> {
  if (memberIds.length === 0) return [];
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: roles } = await supabase
    .from('staff_roles')
    .select('role, gym_id')
    .eq('user_id', user.id);

  const isAllowed = (roles ?? []).some(
    (r) =>
      r.role === 'platform_admin' ||
      ((r.role === 'gym_owner' || r.role === 'gym_desk') && r.gym_id === gymId)
  );
  if (!isAllowed) return [];

  const admin = createAdminClient();
  const { data } = await admin
    .from('members')
    .select('id, full_name')
    .in('id', memberIds);
  return (data ?? []) as Array<{ id: string; full_name: string }>;
}
