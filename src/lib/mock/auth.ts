import type { MemberOverview, MockUser, Profile, StaffRoleWithGym } from '@/types/domain';
import { getDb, commitDb, subscribeDb } from './db';
import { buildMemberOverview, istToday } from './rules';
import { hashDemoPassword, makeUuid, mulberry32 } from './seed';

const WINDOW_NAME_PREFIX = 'gymos_session_v1:';
let currentSessionEmail: string | null = null;
let sessionInitialized = false;
const authListeners = new Set<() => void>();

function notifyAuth() {
  for (const fn of authListeners) fn();
}

export function subscribeAuth(fn: () => void): () => void {
  authListeners.add(fn);
  const unsubDb = subscribeDb(fn);
  return () => {
    authListeners.delete(fn);
    unsubDb();
  };
}

function readWindowNameEmail(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    if (window.name && window.name.startsWith(WINDOW_NAME_PREFIX)) {
      const em = window.name.slice(WINDOW_NAME_PREFIX.length).trim();
      return em || null;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeWindowNameEmail(email: string | null) {
  if (typeof window === 'undefined') return;
  try {
    window.name = email ? `${WINDOW_NAME_PREFIX}${email}` : '';
  } catch {
    // ignore
  }
}

export function initFrameSession(): string | null {
  if (typeof window === 'undefined') return currentSessionEmail;
  if (!sessionInitialized) {
    sessionInitialized = true;
    const params = new URLSearchParams(window.location.search);
    const asParam = params.get('as');
    if (asParam) {
      const db = getDb();
      const found = db.users.find((u) => u.email.toLowerCase() === asParam.trim().toLowerCase());
      if (found) {
        currentSessionEmail = found.email;
        writeWindowNameEmail(found.email);
        return currentSessionEmail;
      }
    }
    currentSessionEmail = readWindowNameEmail();
  }
  return currentSessionEmail;
}

export function getCurrentSessionUser(): MockUser | null {
  const email = initFrameSession();
  if (!email) return null;
  const db = getDb();
  return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
}

export function setSessionEmail(email: string | null) {
  sessionInitialized = true;
  currentSessionEmail = email;
  writeWindowNameEmail(email);
  notifyAuth();
}

export interface ClientAuthContext {
  user: MockUser | null;
  profile: Profile | null;
  isPlatformAdmin: boolean;
  staffRoles: StaffRoleWithGym[];
  memberships: MemberOverview[];
}

export function getClientAuthContext(): ClientAuthContext {
  const user = getCurrentSessionUser();
  if (!user) {
    return {
      user: null,
      profile: null,
      isPlatformAdmin: false,
      staffRoles: [],
      memberships: [],
    };
  }

  const db = getDb();
  const today = istToday();
  const profile = db.profiles.find((p) => p.id === user.id) ?? null;
  const userRoles = db.staff_roles.filter((r) => r.user_id === user.id);
  const isPlatformAdmin = userRoles.some((r) => r.role === 'platform_admin');

  const staffRoles: StaffRoleWithGym[] = [];
  for (const r of userRoles) {
    if (r.role !== 'platform_admin' && r.gym_id) {
      const g = db.gyms.find((gym) => gym.id === r.gym_id);
      if (g) {
        staffRoles.push({ gym_id: g.id, slug: g.slug, name: g.name, role: r.role });
      }
    }
  }

  const memberships = db.members
    .filter((m) => m.user_id === user.id)
    .map((m) => buildMemberOverview(m, db.subscriptions, db.checkins, today))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    user,
    profile,
    isPlatformAdmin,
    staffRoles,
    memberships,
  };
}

export function getDefaultLandingPath(ctx: ClientAuthContext): string {
  if (!ctx.user) return '/login';
  if (ctx.isPlatformAdmin) return '/admin';
  if (ctx.staffRoles.length > 0) return `/gym/${ctx.staffRoles[0].slug}`;
  return '/app';
}

export function mockSignIn(email: string, password: string): { ok: true; user: MockUser } | { ok: false; error: string } {
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user || user.password_hash !== hashDemoPassword(password)) {
    return { ok: false, error: 'Incorrect email or password.' };
  }
  setSessionEmail(user.email);
  return { ok: true, user };
}

export function mockSignInAsEmail(email: string): { ok: true; user: MockUser } | { ok: false; error: string } {
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user) {
    return { ok: false, error: `Demo user ${email} not found.` };
  }
  setSessionEmail(user.email);
  return { ok: true, user };
}

export function mockSignUp(input: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}): { ok: true; user: MockUser } | { ok: false; error: string } {
  const db = getDb();
  const cleanEmail = input.email.trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return { ok: false, error: 'An account with this email already exists.' };
  }

  const rng = mulberry32(Date.now());
  const userId = makeUuid(rng);
  const nowIso = new Date().toISOString();

  const newUser: MockUser = {
    id: userId,
    email: cleanEmail,
    password_hash: hashDemoPassword(input.password),
    must_change_password: false,
    created_at: nowIso,
  };

  commitDb((d) => {
    d.users.push(newUser);
    d.profiles.push({
      id: userId,
      full_name: input.fullName.trim(),
      phone: input.phone || null,
      avatar_url: null,
      dob: null,
      gender: null,
      height_cm: null,
      goal: null,
      created_at: nowIso,
    });
    // Auto-link any gym membership rows created for this email/phone (matches handle_new_user trigger)
    for (const m of d.members) {
      if (m.user_id === null && (m.state === 'pending' || m.state === 'active')) {
        const emailMatch = m.email && m.email.toLowerCase() === cleanEmail;
        const phoneMatch = input.phone && m.phone && m.phone === input.phone;
        if (emailMatch || phoneMatch) {
          m.user_id = userId;
        }
      }
    }
  });

  setSessionEmail(newUser.email);
  return { ok: true, user: newUser };
}

export function mockChangePassword(newPassword: string): { ok: boolean; error?: string } {
  const user = getCurrentSessionUser();
  if (!user) return { ok: false, error: 'Not signed in.' };
  commitDb((d) => {
    const u = d.users.find((x) => x.id === user.id);
    if (u) {
      u.password_hash = hashDemoPassword(newPassword);
      u.must_change_password = false;
    }
  });
  notifyAuth();
  return { ok: true };
}

export function mockSignOut() {
  setSessionEmail(null);
}
