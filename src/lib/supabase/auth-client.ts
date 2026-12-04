import type {
  MemberOverview,
  Profile,
  SimulatedLocationMode,
  StaffRoleWithGym,
} from '@/types/domain';
import { createClient } from './client';

export interface AuthUser {
  id: string;
  email: string;
  must_change_password?: boolean;
}

export interface ClientAuthContext {
  user: AuthUser | null;
  profile: Profile | null;
  isPlatformAdmin: boolean;
  staffRoles: StaffRoleWithGym[];
  memberships: MemberOverview[];
}

const listeners = new Set<() => void>();
let revision = 0;
let channel: BroadcastChannel | null = null;
let authSubInitialized = false;

export function getDbRevision(): number {
  return revision;
}

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!channel) {
    channel = new BroadcastChannel('gymos');
    channel.onmessage = () => {
      for (const fn of listeners) fn();
    };
  }
  return channel;
}

export function notifyDataChanged() {
  revision += 1;
  for (const fn of listeners) fn();
  try {
    getChannel()?.postMessage({ type: 'refresh', ts: Date.now() });
  } catch {
    // ignore
  }
}

export function subscribeAuth(fn: () => void): () => void {
  listeners.add(fn);
  getChannel();
  if (typeof window !== 'undefined' && !authSubInitialized) {
    authSubInitialized = true;
    const supabase = createClient();
    supabase.auth.onAuthStateChange(() => {
      revision += 1;
      for (const listener of listeners) listener();
    });
  }
  return () => {
    listeners.delete(fn);
  };
}

export const subscribeDb = subscribeAuth;

export async function getClientAuthContext(): Promise<ClientAuthContext> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      user: null,
      profile: null,
      isPlatformAdmin: false,
      staffRoles: [],
      memberships: [],
    };
  }

  const [{ data: profile }, { data: roles }, { data: memberships }] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      supabase
        .from('staff_roles')
        .select('role, gym_id, gyms(id, slug, name)')
        .eq('user_id', user.id),
      supabase
        .from('member_overview')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
    ]);

  const roleRows = (roles ?? []) as Array<{
    role: 'platform_admin' | 'gym_owner' | 'gym_desk';
    gym_id: string | null;
    gyms:
      | { id: string; slug: string; name: string }
      | Array<{ id: string; slug: string; name: string }>
      | null;
  }>;
  const isPlatformAdmin = roleRows.some((r) => r.role === 'platform_admin');
  const staffRoles: StaffRoleWithGym[] = [];
  for (const r of roleRows) {
    if (r.role !== 'platform_admin' && r.gym_id) {
      const g = Array.isArray(r.gyms) ? r.gyms[0] : r.gyms;
      if (g) {
        staffRoles.push({
          gym_id: g.id,
          slug: g.slug,
          name: g.name,
          role: r.role,
        });
      }
    }
  }

  return {
    user: {
      id: user.id,
      email: user.email ?? '',
      must_change_password: Boolean(user.user_metadata?.must_change_password),
    },
    profile: (profile as Profile | null) ?? null,
    isPlatformAdmin,
    staffRoles,
    memberships: (memberships as MemberOverview[] | null) ?? [],
  };
}

export function getDefaultLandingPath(ctx: ClientAuthContext): string {
  if (!ctx.user) return '/login';
  if (ctx.isPlatformAdmin) return '/admin';
  if (ctx.staffRoles.length > 0) return `/gym/${ctx.staffRoles[0].slug}`;
  return '/app';
}

export async function signIn(
  email: string,
  password: string
): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message ?? 'Incorrect email or password.' };
  }
  await supabase.rpc('link_my_memberships').then(() => undefined, () => undefined);
  notifyDataChanged();
  return {
    ok: true,
    user: {
      id: data.user.id,
      email: data.user.email ?? email,
      must_change_password: Boolean(data.user.user_metadata?.must_change_password),
    },
  };
}

export async function signInAsDemo(
  email: string
): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  return signIn(email, 'Demo@12345');
}

export async function signUp(input: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  const supabase = createClient();
  const cleanEmail = input.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        phone: input.phone?.trim() || null,
      },
    },
  });

  if (error || !data.user) {
    return { ok: false, error: error?.message ?? 'Could not create account.' };
  }

  if (data.session) {
    await supabase.from('profiles').upsert({
      id: data.user.id,
      full_name: input.fullName.trim(),
      phone: input.phone?.trim() || null,
    });
    await supabase.rpc('link_my_memberships').then(() => undefined, () => undefined);
  }

  notifyDataChanged();
  return {
    ok: true,
    user: {
      id: data.user.id,
      email: data.user.email ?? cleanEmail,
    },
  };
}

export async function changePassword(
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
    data: { must_change_password: false },
  });
  if (error) {
    return { ok: false, error: error.message };
  }
  notifyDataChanged();
  return { ok: true };
}

export async function signOut(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
  notifyDataChanged();
}

const SIM_LOC_KEY = 'gymos_sim_location';

export function getSimulatedLocation(): SimulatedLocationMode {
  if (typeof window === 'undefined') return 'near';
  const val = window.localStorage.getItem(SIM_LOC_KEY);
  if (val === 'far' || val === 'denied') return val;
  return 'near';
}

export function setSimulatedLocation(mode: SimulatedLocationMode): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SIM_LOC_KEY, mode);
  notifyDataChanged();
}
