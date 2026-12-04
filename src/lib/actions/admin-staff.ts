'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

async function requireGymOwnerOrAdmin(gymId: string) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const { data: roles } = await supabase
    .from('staff_roles')
    .select('role, gym_id')
    .eq('user_id', user.id);

  const isAllowed = (roles ?? []).some(
    (r) =>
      r.role === 'platform_admin' ||
      (r.role === 'gym_owner' && r.gym_id === gymId)
  );
  if (!isAllowed) {
    throw new Error('Forbidden: Owner or Platform Admin access required.');
  }
  return user;
}

async function requirePlatformAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }

  const { data: roles } = await supabase
    .from('staff_roles')
    .select('role')
    .eq('user_id', user.id);

  if (!(roles ?? []).some((r) => r.role === 'platform_admin')) {
    throw new Error('Forbidden: Platform Admin access required.');
  }
  return user;
}

async function findOrCreateAuthUser(
  admin: ReturnType<typeof createAdminClient>,
  opts: { email: string; full_name: string; phone?: string; password?: string }
): Promise<string> {
  const email = opts.email.trim().toLowerCase();

  const { data: list } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  const existing = list?.users.find((u) => u.email?.toLowerCase() === email);

  if (existing) {
    await admin.from('profiles').upsert({
      id: existing.id,
      full_name: opts.full_name,
      ...(opts.phone ? { phone: opts.phone } : {}),
    });
    return existing.id;
  }

  const { data: created, error: createErr } =
    await admin.auth.admin.createUser({
      email,
      password: opts.password ?? 'Demo@12345',
      email_confirm: true,
      user_metadata: {
        full_name: opts.full_name,
        must_change_password: true,
      },
    });

  if (createErr || !created.user) {
    throw new Error(createErr?.message ?? 'Failed to create user');
  }

  const uid = created.user.id;
  await admin.from('profiles').upsert({
    id: uid,
    full_name: opts.full_name,
    phone: opts.phone ?? null,
  });
  return uid;
}

export async function addDeskStaffServer(
  gymId: string,
  input: { email: string; full_name: string; phone?: string; temp_password?: string }
) {
  const actor = await requireGymOwnerOrAdmin(gymId);
  const admin = createAdminClient();
  const tempPassword =
    input.temp_password || `GymOS#${Math.random().toString(36).slice(2, 8)}!`;
  const targetUserId = await findOrCreateAuthUser(admin, {
    email: input.email,
    full_name: input.full_name,
    phone: input.phone,
    password: tempPassword,
  });

  const { data: existingRole } = await admin
    .from('staff_roles')
    .select('id')
    .eq('user_id', targetUserId)
    .eq('gym_id', gymId)
    .eq('role', 'gym_desk')
    .maybeSingle();

  if (!existingRole?.id) {
    const { error } = await admin.from('staff_roles').insert({
      user_id: targetUserId,
      gym_id: gymId,
      role: 'gym_desk',
    });
    if (error) throw new Error(error.message);
  }

  await admin.from('audit_events').insert({
    gym_id: gymId,
    actor_id: actor.id,
    action: 'staff_added',
    entity: 'staff_role',
    entity_id: targetUserId,
    meta: { email: input.email.trim().toLowerCase(), full_name: input.full_name },
  });

  return {
    userId: targetUserId,
    email: input.email.trim().toLowerCase(),
    tempPassword,
  };
}

export async function removeDeskStaffServer(gymId: string, userId: string) {
  const actor = await requireGymOwnerOrAdmin(gymId);
  const admin = createAdminClient();

  const { error } = await admin
    .from('staff_roles')
    .delete()
    .eq('gym_id', gymId)
    .eq('user_id', userId)
    .eq('role', 'gym_desk');

  if (error) throw new Error(error.message);

  await admin.from('audit_events').insert({
    gym_id: gymId,
    actor_id: actor.id,
    action: 'staff_removed',
    entity: 'staff_role',
    entity_id: userId,
    meta: {},
  });
}

export async function createGymWizardServer(input: {
  name: string;
  slug: string;
  city: string;
  address?: string;
  phone?: string;
  lat?: number;
  lng?: number;
  geofence_radius_m?: number;
  capacity?: number;
  owner_email: string;
  owner_name: string;
  ownerPhone?: string;
  plans?: Array<{ name: string; duration_days: number; price_paise: number }>;
}) {
  const actor = await requirePlatformAdmin();
  const admin = createAdminClient();

  const { data: gym, error: gymErr } = await admin
    .from('gyms')
    .insert({
      name: input.name,
      slug: input.slug,
      city: input.city,
      address: input.address ?? null,
      phone: input.phone ?? null,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      geofence_enforced: Boolean(input.lat && input.lng),
      geofence_radius_m: input.geofence_radius_m ?? 150,
      capacity: input.capacity ?? 80,
      is_active: true,
    })
    .select()
    .single();

  if (gymErr || !gym) {
    throw new Error(gymErr?.message ?? 'Failed to create gym');
  }

  const secretKey = Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  await admin.from('gym_secrets').insert({
    gym_id: gym.id,
    checkin_key: secretKey,
    rotated_at: new Date().toISOString(),
  });

  const tempPassword = `GymOS#${Math.random().toString(36).slice(2, 8)}!`;
  const ownerId = await findOrCreateAuthUser(admin, {
    email: input.owner_email,
    full_name: input.owner_name,
    phone: input.ownerPhone,
    password: tempPassword,
  });

  await admin.from('staff_roles').insert({
    user_id: ownerId,
    gym_id: gym.id,
    role: 'gym_owner',
  });

  const plansToInsert =
    input.plans && input.plans.length > 0
      ? input.plans.map((p) => ({
          gym_id: gym.id,
          name: p.name,
          duration_days: p.duration_days,
          price_paise: p.price_paise,
          is_active: true,
        }))
      : [
          {
            gym_id: gym.id,
            name: 'Monthly',
            duration_days: 30,
            price_paise: 200000,
            is_active: true,
          },
        ];

  await admin.from('plans').insert(plansToInsert);

  await admin.from('audit_events').insert({
    gym_id: gym.id,
    actor_id: actor.id,
    action: 'gym_created',
    entity: 'gym',
    entity_id: gym.id,
    meta: { name: gym.name, slug: gym.slug, owner_email: input.owner_email },
  });

  return {
    gymId: gym.id as string,
    slug: gym.slug as string,
    ownerEmail: input.owner_email.trim().toLowerCase(),
    tempPassword,
  };
}
