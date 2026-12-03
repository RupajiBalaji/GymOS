import type {
  Announcement,
  AppRole,
  DietTarget,
  Exercise,
  FoodItem,
  Gym,
  GymStaffMember,
  MealType,
  Member,
  MemberOverview,
  MembershipState,
  PlatformOverviewGym,
  QrCheckinResult,
} from '@/types/domain';
import { computeE1RM } from '@/lib/streaks';
import { getDb, commitDb, getSimulatedLocation } from './db';
import { getCurrentSessionUser } from './auth';
import {
  buildMemberOverview,
  computeAtRisk,
  computeDashboard,
  computeMyStats,
  computePeakHours,
  computePlatformOverview,
  computeSubscriptionEnd,
  computeSubscriptionStart,
  haversineMeters,
  istToday,
  subDaysDateStr,
} from './rules';
import { hashDemoPassword, makeUuid, mulberry32 } from './seed';

const sleep = (ms: number) =>
  typeof process !== 'undefined' && process.env?.VITEST
    ? Promise.resolve()
    : new Promise((r) => setTimeout(r, ms));

const delay = () => sleep(160);

function newId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return makeUuid(mulberry32(Date.now() + Math.floor(Math.random() * 10000)));
}

function requireAuthUser() {
  const u = getCurrentSessionUser();
  if (!u) throw new Error('unauthenticated');
  return u;
}

function isPlatformAdmin(userId: string): boolean {
  const db = getDb();
  return db.staff_roles.some((r) => r.user_id === userId && r.role === 'platform_admin');
}

function hasGymRole(userId: string, gymId: string, roles: AppRole[]): boolean {
  if (isPlatformAdmin(userId)) return true;
  const db = getDb();
  return db.staff_roles.some(
    (r) => r.user_id === userId && r.gym_id === gymId && roles.includes(r.role),
  );
}

function isGymStaff(userId: string, gymId: string): boolean {
  return hasGymRole(userId, gymId, ['gym_owner', 'gym_desk']);
}

function isMemberOfGym(userId: string, gymId: string): boolean {
  const db = getDb();
  return db.members.some(
    (m) =>
      m.gym_id === gymId &&
      m.user_id === userId &&
      (m.state === 'pending' || m.state === 'active'),
  );
}

function writeAudit(
  db: ReturnType<typeof getDb>,
  gymId: string | null,
  actorId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  meta: Record<string, unknown> = {},
) {
  const actorName = db.profiles.find((p) => p.id === actorId)?.full_name ?? 'System';
  db.audit_events.unshift({
    id: db.next_audit_id++,
    gym_id: gymId,
    actor_id: actorId,
    action,
    entity,
    entity_id: entityId,
    meta: { ...meta, actor_name: actorName },
    created_at: new Date().toISOString(),
  });
}

// =========================================================================
// GYM & STAFF READS
// =========================================================================
export async function getGymBySlug(slug: string): Promise<{ gym: Gym; role: AppRole } | null> {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const gym = db.gyms.find((g) => g.slug === slug);
  if (!gym) return null;

  if (isPlatformAdmin(u.id)) {
    return { gym, role: 'platform_admin' };
  }
  const sr = db.staff_roles.find((r) => r.user_id === u.id && r.gym_id === gym.id);
  if (!sr) return null;
  return { gym, role: sr.role };
}

export async function getGymPublicInfo(slug: string): Promise<Gym | null> {
  const db = getDb();
  return db.gyms.find((g) => g.slug === slug) ?? null;
}

export async function getGymCheckinKey(gymId: string): Promise<string> {
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');
  const db = getDb();
  return db.gym_secrets.find((s) => s.gym_id === gymId)?.checkin_key ?? '';
}

export async function gymDashboard(gymId: string) {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');
  const db = getDb();
  const today = istToday();

  const dashboard = computeDashboard({
    gymId,
    members: db.members,
    subscriptions: db.subscriptions,
    checkins: db.checkins,
    shifts: db.shift_requests,
  });
  const peakHours = computePeakHours(gymId, db.checkins);
  const atRisk = computeAtRisk(gymId, db.members, db.subscriptions, db.checkins, 14);
  const expiringMembers = db.members
    .filter((m) => m.gym_id === gymId)
    .map((m) => buildMemberOverview(m, db.subscriptions, db.checkins, today))
    .filter((o) => o.membership_state === 'expiring')
    .sort((a, b) => (a.current_ends_on ?? '').localeCompare(b.current_ends_on ?? ''))
    .slice(0, 10);

  const memberMap = new Map(db.members.map((m) => [m.id, m]));
  const recentCheckins = db.checkins
    .filter((c) => c.gym_id === gymId)
    .sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at))
    .slice(0, 15)
    .map((c) => {
      const m = memberMap.get(c.member_id);
      return {
        ...c,
        members: m ? { full_name: m.full_name, phone: m.phone } : null,
      };
    });

  return { dashboard, peakHours, atRisk, expiringMembers, recentCheckins };
}

export async function gymCrowd(gymId: string): Promise<number> {
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId) && !isMemberOfGym(u.id, gymId)) {
    throw new Error('forbidden');
  }
  const db = getDb();
  const cutoff = Date.now() - 90 * 60_000;
  return db.checkins.filter(
    (c) => c.gym_id === gymId && new Date(c.checked_in_at).getTime() > cutoff,
  ).length;
}

// =========================================================================
// MEMBERS & SUBSCRIPTIONS
// =========================================================================
export async function listMembers(params: {
  gymId: string;
  q?: string;
  state?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}) {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, params.gymId)) throw new Error('forbidden');

  const db = getDb();
  const today = istToday();
  let rows = db.members
    .filter((m) => m.gym_id === params.gymId)
    .map((m) => buildMemberOverview(m, db.subscriptions, db.checkins, today));

  if (params.state && params.state !== 'all') {
    rows = rows.filter((r) => r.membership_state === (params.state as MembershipState));
  } else {
    rows = rows.filter(
      (r) => r.membership_state !== 'removed' && r.membership_state !== 'shifted_out',
    );
  }

  if (params.q?.trim()) {
    const term = params.q.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.full_name.toLowerCase().includes(term) ||
        r.phone?.toLowerCase().includes(term) ||
        r.email?.toLowerCase().includes(term),
    );
  }

  if (params.sort === 'ends_soon') {
    rows.sort((a, b) =>
      (a.current_ends_on ?? '9999-12-31').localeCompare(b.current_ends_on ?? '9999-12-31'),
    );
  } else if (params.sort === 'joined') {
    rows.sort((a, b) => b.joined_on.localeCompare(a.joined_on));
  } else if (params.sort === 'last_visit') {
    rows.sort((a, b) => (b.last_checkin_at ?? '').localeCompare(a.last_checkin_at ?? ''));
  } else {
    rows.sort((a, b) => a.full_name.localeCompare(b.full_name));
  }

  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 25;
  const total = rows.length;
  const sliced = rows.slice((page - 1) * pageSize, page * pageSize);
  return { members: sliced, total };
}

export async function getMemberDetail(gymId: string, memberId: string) {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');
  const db = getDb();
  const m = db.members.find((x) => x.id === memberId && x.gym_id === gymId);
  if (!m) return null;

  const today = istToday();
  const member = buildMemberOverview(m, db.subscriptions, db.checkins, today);
  const subscriptions = db.subscriptions
    .filter((s) => s.member_id === memberId && s.gym_id === gymId)
    .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
  const checkins = db.checkins
    .filter((c) => c.member_id === memberId && c.gym_id === gymId)
    .sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at))
    .slice(0, 90);
  const plans = db.plans
    .filter((p) => p.gym_id === gymId && p.is_active)
    .sort((a, b) => a.duration_days - b.duration_days);
  const isOwner = hasGymRole(u.id, gymId, ['gym_owner']);
  const auditEvents = isOwner
    ? db.audit_events
        .filter(
          (ev) =>
            ev.gym_id === gymId &&
            (ev.entity_id === memberId || ev.meta?.member_id === memberId),
        )
        .slice(0, 30)
    : [];

  return { member, subscriptions, checkins, plans, auditEvents };
}

export async function createMember(
  gymId: string,
  input: {
    full_name: string;
    phone: string;
    email?: string;
    emergency_contact?: string;
    notes?: string;
    joined_on?: string;
  },
  subInput?: {
    plan_id: string;
    starts_on: string;
    amount_paise: number;
    payment_mode: 'cash' | 'upi' | 'card' | 'bank' | 'other';
    note?: string;
  } | null,
): Promise<{ memberId: string }> {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');

  const db = getDb();
  const duplicatePhone = db.members.some(
    (m) =>
      m.gym_id === gymId &&
      m.phone === input.phone &&
      (m.state === 'pending' || m.state === 'active'),
  );
  if (duplicatePhone) throw new Error('members_gym_phone_uq');

  const memberId = newId();
  const cleanEmail = input.email?.trim() || null;
  const linkedUser = cleanEmail
    ? db.users.find((usr) => usr.email.toLowerCase() === cleanEmail.toLowerCase())
    : undefined;

  const newMember: Member = {
    id: memberId,
    gym_id: gymId,
    user_id: linkedUser?.id ?? null,
    full_name: input.full_name.trim(),
    phone: input.phone.trim(),
    email: cleanEmail,
    emergency_contact: input.emergency_contact?.trim() || null,
    notes: input.notes?.trim() || null,
    state: 'active',
    joined_on: input.joined_on || istToday(),
    removed_at: null,
    removed_reason: null,
    created_by: u.id,
    created_at: new Date().toISOString(),
  };

  commitDb((d) => {
    d.members.push(newMember);
  });

  if (subInput && subInput.plan_id) {
    await recordSubscription({
      memberId,
      planId: subInput.plan_id,
      startsOn: subInput.starts_on,
      amountPaise: subInput.amount_paise,
      mode: subInput.payment_mode,
      note: subInput.note,
    });
  }

  return { memberId };
}

export async function updateMember(
  gymId: string,
  memberId: string,
  input: {
    full_name: string;
    phone: string;
    email?: string;
    emergency_contact?: string;
    notes?: string;
  },
) {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');

  const db = getDb();
  const dup = db.members.some(
    (m) =>
      m.id !== memberId &&
      m.gym_id === gymId &&
      m.phone === input.phone &&
      (m.state === 'pending' || m.state === 'active'),
  );
  if (dup) throw new Error('members_gym_phone_uq');

  commitDb((d) => {
    const m = d.members.find((x) => x.id === memberId && x.gym_id === gymId);
    if (!m) throw new Error('member_not_found');
    m.full_name = input.full_name.trim();
    m.phone = input.phone.trim();
    m.email = input.email?.trim() || null;
    m.emergency_contact = input.emergency_contact?.trim() || null;
    m.notes = input.notes?.trim() || null;
  });
}

export async function recordSubscription(params: {
  memberId: string;
  planId: string;
  startsOn?: string | null;
  amountPaise?: number | null;
  mode?: 'cash' | 'upi' | 'card' | 'bank' | 'other';
  note?: string | null;
}): Promise<string> {
  await delay();
  const u = requireAuthUser();
  const db = getDb();

  const m = db.members.find((x) => x.id === params.memberId);
  if (!m) throw new Error('member_not_found');
  if (!isGymStaff(u.id, m.gym_id)) throw new Error('forbidden');
  if (m.state === 'removed' || m.state === 'shifted_out') {
    throw new Error('member_not_active');
  }

  const pl = db.plans.find((p) => p.id === params.planId && p.gym_id === m.gym_id && p.is_active);
  if (!pl) throw new Error('plan_not_found');

  const today = istToday();
  const starts_on = computeSubscriptionStart(m.id, db.subscriptions, params.startsOn, today);
  const ends_on = computeSubscriptionEnd(starts_on, pl.duration_days);
  const amount_paise = params.amountPaise ?? pl.price_paise;
  const subId = newId();

  commitDb((d) => {
    const mem = d.members.find((x) => x.id === m.id)!;
    d.subscriptions.push({
      id: subId,
      gym_id: m.gym_id,
      member_id: m.id,
      plan_id: pl.id,
      plan_name: pl.name,
      amount_paise,
      starts_on,
      ends_on,
      payment_mode: params.mode ?? 'cash',
      note: params.note?.trim() || null,
      recorded_by: u.id,
      recorded_at: new Date().toISOString(),
      is_void: false,
      voided_by: null,
      voided_at: null,
      void_reason: null,
    });
    if (mem.state === 'pending') {
      mem.state = 'active';
    }
    for (const sr of d.shift_requests) {
      if (sr.new_member_id === m.id && sr.status === 'approved') {
        sr.status = 'completed';
      }
    }
    writeAudit(d, m.gym_id, u.id, 'subscription.recorded', 'subscription', subId, {
      member_id: m.id,
      plan: pl.name,
      starts_on,
      amount_paise,
      mode: params.mode ?? 'cash',
    });
  });

  return subId;
}

export async function voidSubscription(subId: string, reason: string) {
  await delay();
  const u = requireAuthUser();
  if (!reason.trim()) throw new Error('reason_required');

  const db = getDb();
  const sub = db.subscriptions.find((s) => s.id === subId);
  if (!sub) throw new Error('not_found');
  if (!isGymStaff(u.id, sub.gym_id)) throw new Error('forbidden');
  if (sub.is_void) return;

  commitDb((d) => {
    const s = d.subscriptions.find((x) => x.id === subId)!;
    s.is_void = true;
    s.voided_by = u.id;
    s.voided_at = new Date().toISOString();
    s.void_reason = reason.trim();
    writeAudit(d, s.gym_id, u.id, 'subscription.voided', 'subscription', subId, {
      reason: reason.trim(),
      member_id: s.member_id,
    });
  });
}

export async function removeMember(memberId: string, reason: string) {
  await delay();
  const u = requireAuthUser();
  if (!reason.trim()) throw new Error('reason_required');

  const db = getDb();
  const m = db.members.find((x) => x.id === memberId);
  if (!m) throw new Error('not_found');
  if (!isGymStaff(u.id, m.gym_id)) throw new Error('forbidden');

  commitDb((d) => {
    const mem = d.members.find((x) => x.id === memberId)!;
    if (mem.state !== 'removed') {
      mem.state = 'removed';
      mem.removed_at = new Date().toISOString();
      mem.removed_reason = reason.trim();
    }
    writeAudit(d, mem.gym_id, u.id, 'member.removed', 'member', memberId, {
      reason: reason.trim(),
    });
  });
}

export async function restoreMember(memberId: string) {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const m = db.members.find((x) => x.id === memberId);
  if (!m) throw new Error('not_found');
  if (!isGymStaff(u.id, m.gym_id)) throw new Error('forbidden');

  commitDb((d) => {
    const mem = d.members.find((x) => x.id === memberId)!;
    if (mem.state === 'removed' || mem.state === 'shifted_out') {
      mem.state = 'active';
      mem.removed_at = null;
      mem.removed_reason = null;
    }
    writeAudit(d, mem.gym_id, u.id, 'member.restored', 'member', memberId, {});
  });
}

// =========================================================================
// CHECK-INS (QR + DESK)
// =========================================================================
export async function deskCheckin(memberId: string): Promise<{ status: string }> {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const m = db.members.find((x) => x.id === memberId);
  if (!m) throw new Error('not_found');
  if (!isGymStaff(u.id, m.gym_id)) throw new Error('forbidden');

  if (m.state !== 'active') return { status: 'not_active' };

  const today = istToday();
  const hasValid = db.subscriptions.some(
    (s) => s.member_id === m.id && !s.is_void && s.starts_on <= today && s.ends_on >= today,
  );
  if (!hasValid) return { status: 'expired' };

  const already = db.checkins.some((c) => c.member_id === m.id && c.checkin_date === today);
  if (already) return { status: 'already' };

  const cid = newId();
  commitDb((d) => {
    d.checkins.unshift({
      id: cid,
      gym_id: m.gym_id,
      member_id: m.id,
      user_id: m.user_id,
      checked_in_at: new Date().toISOString(),
      checkin_date: today,
      method: 'desk',
    });
    writeAudit(d, m.gym_id, u.id, 'checkin.desk', 'checkin', cid, { member_id: m.id });
  });

  return { status: 'ok' };
}

export async function checkinViaQr(params: {
  slug: string;
  key: string;
  lat?: number | null;
  lng?: number | null;
}): Promise<{
  result: QrCheckinResult;
  stats: ReturnType<typeof computeMyStats> | null;
  crowd: number | null;
  gymPhone: string | null;
  userEmail: string | null;
}> {
  await delay();
  const u = getCurrentSessionUser();
  if (!u) {
    return {
      result: { status: 'unauthenticated' },
      stats: null,
      crowd: null,
      gymPhone: null,
      userEmail: null,
    };
  }

  const db = getDb();
  const gym = db.gyms.find((g) => g.slug === params.slug && g.is_active);
  if (!gym) {
    return {
      result: { status: 'gym_not_found' },
      stats: null,
      crowd: null,
      gymPhone: null,
      userEmail: u.email,
    };
  }

  const secret = db.gym_secrets.find((s) => s.gym_id === gym.id)?.checkin_key;
  if (secret !== params.key) {
    return {
      result: { status: 'bad_key' },
      stats: null,
      crowd: null,
      gymPhone: gym.phone,
      userEmail: u.email,
    };
  }

  const activeMember = db.members.find(
    (m) => m.gym_id === gym.id && m.user_id === u.id && m.state === 'active',
  );
  if (!activeMember) {
    const pendingMember = db.members.find(
      (m) => m.gym_id === gym.id && m.user_id === u.id && m.state === 'pending',
    );
    if (pendingMember) {
      return {
        result: { status: 'pending_activation', gym: gym.name },
        stats: null,
        crowd: null,
        gymPhone: gym.phone,
        userEmail: u.email,
      };
    }
    return {
      result: { status: 'not_member', gym: gym.name },
      stats: null,
      crowd: null,
      gymPhone: gym.phone,
      userEmail: u.email,
    };
  }

  // Geofence check (also respects Demo Control Panel's SimulatedLocationMode)
  if (gym.geofence_enforced && gym.lat !== null && gym.lng !== null) {
    const simLoc = getSimulatedLocation();
    let effLat = params.lat;
    let effLng = params.lng;

    if (simLoc === 'denied') {
      effLat = null;
      effLng = null;
    } else if (simLoc === 'far') {
      effLat = gym.lat + 0.05; // ~5.5 km away
      effLng = gym.lng + 0.05;
    } else if (effLat == null || effLng == null) {
      effLat = gym.lat;
      effLng = gym.lng;
    }

    if (effLat == null || effLng == null) {
      return {
        result: { status: 'location_required' },
        stats: null,
        crowd: null,
        gymPhone: gym.phone,
        userEmail: u.email,
      };
    }

    const dist = haversineMeters(effLat, effLng, gym.lat, gym.lng);
    if (dist > gym.geofence_radius_m) {
      return {
        result: { status: 'too_far', distance_m: Math.round(dist) },
        stats: null,
        crowd: null,
        gymPhone: gym.phone,
        userEmail: u.email,
      };
    }
  }

  const today = istToday();
  const validSubs = db.subscriptions
    .filter(
      (s) =>
        s.member_id === activeMember.id &&
        !s.is_void &&
        s.starts_on <= today &&
        s.ends_on >= today,
    )
    .sort((a, b) => b.ends_on.localeCompare(a.ends_on));

  if (validSubs.length === 0) {
    const lastSub = db.subscriptions
      .filter((s) => s.member_id === activeMember.id && !s.is_void)
      .sort((a, b) => b.ends_on.localeCompare(a.ends_on))[0];
    return {
      result: {
        status: 'expired',
        gym: gym.name,
        last_ends_on: lastSub?.ends_on ?? null,
      },
      stats: null,
      crowd: null,
      gymPhone: gym.phone,
      userEmail: u.email,
    };
  }

  const endsOn = validSubs[0].ends_on;
  const already = db.checkins.some(
    (c) => c.member_id === activeMember.id && c.checkin_date === today,
  );

  if (!already) {
    commitDb((d) => {
      d.checkins.unshift({
        id: newId(),
        gym_id: gym.id,
        member_id: activeMember.id,
        user_id: u.id,
        checked_in_at: new Date().toISOString(),
        checkin_date: today,
        method: 'qr',
      });
    });
  }

  const freshDb = getDb();
  const stats = computeMyStats(u.id, freshDb.checkins);
  const cutoff = Date.now() - 90 * 60_000;
  const crowd = freshDb.checkins.filter(
    (c) => c.gym_id === gym.id && new Date(c.checked_in_at).getTime() > cutoff,
  ).length;

  const daysLeftVal = Math.max(
    0,
    Math.round(
      (new Date(`${endsOn}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) /
        86400_000,
    ),
  );

  return {
    result: {
      status: already ? 'already' : 'ok',
      gym: gym.name,
      gym_id: gym.id,
      member_id: activeMember.id,
      member_name: activeMember.full_name,
      ends_on: endsOn,
      days_left: daysLeftVal,
    },
    stats,
    crowd,
    gymPhone: gym.phone,
    userEmail: u.email,
  };
}

export async function rotateCheckinKey(gymId: string): Promise<string> {
  await delay();
  const u = requireAuthUser();
  if (!hasGymRole(u.id, gymId, ['gym_owner'])) throw new Error('forbidden');
  const nextKey = newId().replace(/-/g, '');
  commitDb((d) => {
    const sec = d.gym_secrets.find((s) => s.gym_id === gymId);
    if (sec) {
      sec.checkin_key = nextKey;
      sec.rotated_at = new Date().toISOString();
    } else {
      d.gym_secrets.push({ gym_id: gymId, checkin_key: nextKey, rotated_at: new Date().toISOString() });
    }
    writeAudit(d, gymId, u.id, 'gym.qr_rotated', 'gym', gymId, {});
  });
  return nextKey;
}

export async function listRenewals(gymId: string, windowType: '7' | '15' | '30' | 'expired') {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');
  const db = getDb();
  const today = istToday();
  const minus30 = subDaysDateStr(today, 30);

  const overviews = db.members
    .filter((m) => m.gym_id === gymId && m.state === 'active')
    .map((m) => buildMemberOverview(m, db.subscriptions, db.checkins, today));

  let members: MemberOverview[];
  if (windowType === 'expired') {
    members = overviews
      .filter(
        (o) =>
          o.membership_state === 'expired' &&
          o.current_ends_on !== null &&
          o.current_ends_on >= minus30,
      )
      .sort((a, b) => (b.current_ends_on ?? '').localeCompare(a.current_ends_on ?? ''));
  } else {
    const days = Number(windowType);
    const maxD = subDaysDateStr(today, -days);
    members = overviews
      .filter(
        (o) =>
          o.current_ends_on !== null &&
          o.current_ends_on >= today &&
          o.current_ends_on <= maxD,
      )
      .sort((a, b) => (a.current_ends_on ?? '').localeCompare(b.current_ends_on ?? ''));
  }

  const plans = db.plans
    .filter((p) => p.gym_id === gymId && p.is_active)
    .sort((a, b) => a.duration_days - b.duration_days);

  return { members, plans };
}

export async function listCheckinsByDate(gymId: string, date: string) {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');
  const db = getDb();
  const memberMap = new Map(db.members.map((m) => [m.id, m]));
  return db.checkins
    .filter((c) => c.gym_id === gymId && c.checkin_date === date)
    .sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at))
    .map((c) => {
      const m = memberMap.get(c.member_id);
      return {
        ...c,
        members: m ? { full_name: m.full_name, phone: m.phone } : null,
      };
    });
}

// =========================================================================
// SHIFTS
// =========================================================================
export async function requestShift(params: {
  fromMemberId: string;
  toGymId: string;
  reason?: string;
}): Promise<string> {
  await delay();
  const u = requireAuthUser();
  const db = getDb();

  const m = db.members.find((x) => x.id === params.fromMemberId);
  if (!m || m.user_id !== u.id) throw new Error('forbidden');
  if (m.state !== 'active') throw new Error('member_not_active');
  if (m.gym_id === params.toGymId) throw new Error('same_gym');
  if (!db.gyms.some((g) => g.id === params.toGymId && g.is_active)) {
    throw new Error('gym_not_found');
  }
  if (db.shift_requests.some((s) => s.from_member_id === m.id && s.status === 'pending')) {
    throw new Error('shift_one_pending');
  }

  const sid = newId();
  commitDb((d) => {
    d.shift_requests.unshift({
      id: sid,
      user_id: u.id,
      from_member_id: m.id,
      from_gym_id: m.gym_id,
      to_gym_id: params.toGymId,
      new_member_id: null,
      status: 'pending',
      reason: params.reason?.trim() || null,
      decision_note: null,
      decided_by: null,
      decided_at: null,
      created_at: new Date().toISOString(),
    });
    writeAudit(d, m.gym_id, u.id, 'shift.requested', 'shift_request', sid, {
      to_gym: params.toGymId,
    });
  });
  return sid;
}

export async function cancelShift(requestId: string) {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const req = db.shift_requests.find(
    (s) => s.id === requestId && s.user_id === u.id && s.status === 'pending',
  );
  if (!req) throw new Error('not_found');

  commitDb((d) => {
    const r = d.shift_requests.find((x) => x.id === requestId)!;
    r.status = 'cancelled';
  });
}

export async function decideShift(params: { requestId: string; approve: boolean; note?: string }) {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const req = db.shift_requests.find((s) => s.id === params.requestId);
  if (!req) throw new Error('not_found');
  if (!isGymStaff(u.id, req.from_gym_id)) throw new Error('forbidden');
  if (req.status !== 'pending') throw new Error('already_decided');

  commitDb((d) => {
    const r = d.shift_requests.find((x) => x.id === params.requestId)!;
    const nowIso = new Date().toISOString();
    if (!params.approve) {
      r.status = 'rejected';
      r.decision_note = params.note?.trim() || null;
      r.decided_by = u.id;
      r.decided_at = nowIso;
      writeAudit(d, r.from_gym_id, u.id, 'shift.rejected', 'shift_request', r.id, {
        note: r.decision_note,
      });
      return;
    }

    const oldM = d.members.find((m) => m.id === r.from_member_id)!;
    const fromGymName = d.gyms.find((g) => g.id === r.from_gym_id)?.name ?? 'another gym';
    oldM.state = 'shifted_out';
    oldM.removed_at = nowIso;
    oldM.removed_reason = 'shifted';

    let newM = r.user_id
      ? d.members.find((m) => m.gym_id === r.to_gym_id && m.user_id === r.user_id)
      : undefined;

    if (!newM) {
      const newIdVal = newId();
      newM = {
        id: newIdVal,
        gym_id: r.to_gym_id,
        user_id: r.user_id,
        full_name: oldM.full_name,
        phone: oldM.phone,
        email: oldM.email,
        emergency_contact: oldM.emergency_contact,
        notes: `Shifted from ${fromGymName}`,
        state: 'pending',
        joined_on: istToday(),
        removed_at: null,
        removed_reason: null,
        created_by: u.id,
        created_at: nowIso,
      };
      d.members.push(newM);
    } else {
      newM.state = 'pending';
      newM.removed_at = null;
      newM.removed_reason = null;
    }

    r.status = 'approved';
    r.decision_note = params.note?.trim() || null;
    r.new_member_id = newM.id;
    r.decided_by = u.id;
    r.decided_at = nowIso;

    writeAudit(d, r.from_gym_id, u.id, 'shift.approved_out', 'shift_request', r.id, {
      to_gym: r.to_gym_id,
    });
    writeAudit(d, r.to_gym_id, u.id, 'shift.incoming', 'shift_request', r.id, {
      from_gym: r.from_gym_id,
    });
  });
}

export async function listGymShifts(gymId: string) {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');
  const db = getDb();
  const gymMap = new Map(db.gyms.map((g) => [g.id, g.name]));
  const memberMap = new Map(db.members.map((m) => [m.id, m.full_name]));

  const rows = db.shift_requests
    .filter((s) => s.from_gym_id === gymId || s.to_gym_id === gymId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((s) => ({
      ...s,
      from_gym_name: gymMap.get(s.from_gym_id) ?? 'Gym',
      to_gym_name: gymMap.get(s.to_gym_id) ?? 'Gym',
      member_name:
        memberMap.get(s.from_member_id) ??
        (s.new_member_id ? memberMap.get(s.new_member_id) : undefined) ??
        'Member',
    }));

  const incomingMembers = db.members.filter((m) => m.gym_id === gymId && m.state === 'pending');
  const plans = db.plans
    .filter((p) => p.gym_id === gymId && p.is_active)
    .sort((a, b) => a.duration_days - b.duration_days);

  return {
    outgoing: rows.filter((r) => r.from_gym_id === gymId && r.status === 'pending'),
    incomingMembers,
    history: rows.filter((r) => r.status !== 'pending'),
    plans,
  };
}

// =========================================================================
// PLANS, STAFF, AUDIT, SETTINGS, ANNOUNCEMENTS (OWNER)
// =========================================================================
export async function listPlansWithCounts(gymId: string) {
  await delay();
  const u = requireAuthUser();
  if (!hasGymRole(u.id, gymId, ['gym_owner'])) throw new Error('forbidden');
  const db = getDb();
  const today = istToday();
  return db.plans
    .filter((p) => p.gym_id === gymId)
    .sort((a, b) => a.duration_days - b.duration_days)
    .map((p) => ({
      ...p,
      active_count: db.subscriptions.filter(
        (s) => s.plan_id === p.id && !s.is_void && s.ends_on >= today,
      ).length,
    }));
}

export async function savePlan(
  gymId: string,
  planId: string | null,
  input: { name: string; duration_days: number; price_paise: number; is_active: boolean },
) {
  await delay();
  const u = requireAuthUser();
  if (!hasGymRole(u.id, gymId, ['gym_owner'])) throw new Error('forbidden');
  commitDb((d) => {
    if (planId) {
      const p = d.plans.find((x) => x.id === planId && x.gym_id === gymId);
      if (p) Object.assign(p, input);
    } else {
      d.plans.push({
        id: newId(),
        gym_id: gymId,
        ...input,
        created_at: new Date().toISOString(),
      });
    }
  });
}

export async function gymStaffList(gymId: string): Promise<GymStaffMember[]> {
  await delay();
  const u = requireAuthUser();
  if (!hasGymRole(u.id, gymId, ['gym_owner'])) throw new Error('forbidden');
  const db = getDb();
  return db.staff_roles
    .filter((r) => r.gym_id === gymId)
    .map((r) => {
      const usr = db.users.find((x) => x.id === r.user_id);
      const prof = db.profiles.find((x) => x.id === r.user_id);
      return {
        user_id: r.user_id,
        role: r.role,
        full_name: prof?.full_name ?? null,
        email: usr?.email ?? '',
        created_at: r.created_at,
      };
    });
}

export async function addDeskStaff(
  gymId: string,
  input: { full_name: string; email: string },
): Promise<{ email: string; tempPassword: string }> {
  await delay();
  const u = requireAuthUser();
  if (!hasGymRole(u.id, gymId, ['gym_owner'])) throw new Error('forbidden');

  const cleanEmail = input.email.trim().toLowerCase();
  const tempPassword = `Gym#${Math.random().toString(36).slice(2, 8)}9`;
  const db = getDb();
  const existing = db.users.find((x) => x.email.toLowerCase() === cleanEmail);

  let userId = existing?.id;
  let returnedPw = '(existing account — use current password)';

  commitDb((d) => {
    if (!userId) {
      userId = newId();
      d.users.push({
        id: userId,
        email: cleanEmail,
        password_hash: hashDemoPassword(tempPassword),
        must_change_password: true,
        created_at: new Date().toISOString(),
      });
      d.profiles.push({
        id: userId,
        full_name: input.full_name.trim(),
        phone: null,
        avatar_url: null,
        dob: null,
        gender: null,
        height_cm: null,
        goal: null,
        created_at: new Date().toISOString(),
      });
      returnedPw = tempPassword;
    }

    if (!d.staff_roles.some((r) => r.user_id === userId && r.gym_id === gymId && r.role === 'gym_desk')) {
      d.staff_roles.push({
        id: newId(),
        user_id: userId!,
        gym_id: gymId,
        role: 'gym_desk',
        created_at: new Date().toISOString(),
      });
    }
  });

  return { email: cleanEmail, tempPassword: returnedPw };
}

export async function removeDeskStaff(gymId: string, userId: string) {
  await delay();
  const u = requireAuthUser();
  if (!hasGymRole(u.id, gymId, ['gym_owner'])) throw new Error('forbidden');
  commitDb((d) => {
    d.staff_roles = d.staff_roles.filter(
      (r) => !(r.gym_id === gymId && r.user_id === userId && r.role === 'gym_desk'),
    );
  });
}

export async function listAuditEvents(gymId: string, action = 'all', page = 1, pageSize = 50) {
  await delay();
  const u = requireAuthUser();
  if (!hasGymRole(u.id, gymId, ['gym_owner'])) throw new Error('forbidden');
  const db = getDb();
  let rows = db.audit_events.filter((e) => e.gym_id === gymId);
  if (action !== 'all') {
    rows = rows.filter((e) => e.action === action);
  }
  const total = rows.length;
  return { events: rows.slice((page - 1) * pageSize, page * pageSize), total };
}

export async function updateGymSettings(
  gymId: string,
  input: Partial<Pick<Gym, 'name' | 'city' | 'address' | 'phone' | 'capacity' | 'geofence_enforced' | 'geofence_radius_m' | 'lat' | 'lng'>>,
) {
  await delay();
  const u = requireAuthUser();
  if (!hasGymRole(u.id, gymId, ['gym_owner'])) throw new Error('forbidden');
  commitDb((d) => {
    const g = d.gyms.find((x) => x.id === gymId);
    if (g) Object.assign(g, input);
  });
}

export async function listAnnouncements(gymId: string): Promise<Announcement[]> {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId) && !isMemberOfGym(u.id, gymId)) throw new Error('forbidden');
  const db = getDb();
  return db.announcements
    .filter((a) => a.gym_id === gymId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function createAnnouncement(gymId: string, input: { title: string; body?: string }) {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');
  commitDb((d) => {
    d.announcements.unshift({
      id: newId(),
      gym_id: gymId,
      title: input.title.trim(),
      body: input.body?.trim() || null,
      created_by: u.id,
      created_at: new Date().toISOString(),
    });
  });
}

export async function deleteAnnouncement(gymId: string, id: string) {
  await delay();
  const u = requireAuthUser();
  if (!isGymStaff(u.id, gymId)) throw new Error('forbidden');
  commitDb((d) => {
    d.announcements = d.announcements.filter((a) => !(a.id === id && a.gym_id === gymId));
  });
}

// =========================================================================
// PLATFORM ADMIN
// =========================================================================
export async function platformOverview(): Promise<PlatformOverviewGym[]> {
  await delay();
  const u = requireAuthUser();
  if (!isPlatformAdmin(u.id)) throw new Error('forbidden');
  const db = getDb();
  return computePlatformOverview({
    gyms: db.gyms,
    members: db.members,
    subscriptions: db.subscriptions,
    checkins: db.checkins,
    shifts: db.shift_requests,
  });
}

export async function getAdminGymDetail(gymId: string) {
  await delay();
  const u = requireAuthUser();
  if (!isPlatformAdmin(u.id)) throw new Error('forbidden');
  const db = getDb();
  const gym = db.gyms.find((g) => g.id === gymId);
  if (!gym) return null;
  const staff = await gymStaffList(gymId);
  return { gym, staff };
}

export async function toggleGymActive(gymId: string, isActive: boolean) {
  await delay();
  const u = requireAuthUser();
  if (!isPlatformAdmin(u.id)) throw new Error('forbidden');
  commitDb((d) => {
    const g = d.gyms.find((x) => x.id === gymId);
    if (g) g.is_active = isActive;
  });
}

export async function createGymWizard(input: {
  name: string;
  slug: string;
  city: string;
  address?: string;
  phone: string;
  capacity: number;
  owner_name: string;
  owner_email: string;
  plans: Array<{ name: string; duration_days: number; price_paise: number }>;
}) {
  await delay();
  const u = requireAuthUser();
  if (!isPlatformAdmin(u.id)) throw new Error('forbidden');

  const db = getDb();
  if (db.gyms.some((g) => g.slug === input.slug)) throw new Error('gyms_slug_key');

  const gymId = newId();
  const cleanEmail = input.owner_email.trim().toLowerCase();
  const tempPassword = `Gym#${Math.random().toString(36).slice(2, 8)}9`;
  const existingOwner = db.users.find((x) => x.email.toLowerCase() === cleanEmail);
  let ownerId = existingOwner?.id;
  let returnedPw = '(existing account — use current password)';

  commitDb((d) => {
    d.gyms.push({
      id: gymId,
      slug: input.slug,
      name: input.name.trim(),
      city: input.city.trim(),
      address: input.address?.trim() || null,
      phone: input.phone.trim(),
      lat: 17.45,
      lng: 78.38,
      geofence_enforced: false,
      geofence_radius_m: 200,
      capacity: input.capacity,
      is_active: true,
      created_at: new Date().toISOString(),
    });
    d.gym_secrets.push({
      gym_id: gymId,
      checkin_key: newId().replace(/-/g, ''),
      rotated_at: new Date().toISOString(),
    });

    if (!ownerId) {
      ownerId = newId();
      d.users.push({
        id: ownerId,
        email: cleanEmail,
        password_hash: hashDemoPassword(tempPassword),
        must_change_password: true,
        created_at: new Date().toISOString(),
      });
      d.profiles.push({
        id: ownerId,
        full_name: input.owner_name.trim(),
        phone: null,
        avatar_url: null,
        dob: null,
        gender: null,
        height_cm: null,
        goal: null,
        created_at: new Date().toISOString(),
      });
      returnedPw = tempPassword;
    }

    d.staff_roles.push({
      id: newId(),
      user_id: ownerId!,
      gym_id: gymId,
      role: 'gym_owner',
      created_at: new Date().toISOString(),
    });

    for (const p of input.plans) {
      d.plans.push({
        id: newId(),
        gym_id: gymId,
        name: p.name,
        duration_days: p.duration_days,
        price_paise: p.price_paise,
        is_active: true,
        created_at: new Date().toISOString(),
      });
    }
  });

  return { gymId, slug: input.slug, ownerEmail: cleanEmail, tempPassword: returnedPw };
}

// =========================================================================
// MEMBER FITNESS (STRICTLY OWNER-ONLY, STAFF GETS FORBIDDEN)
// =========================================================================
export async function getMemberHomeBundle(membership: MemberOverview | null) {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const today = istToday();
  const weekAgo = subDaysDateStr(today, 7);

  const stats = computeMyStats(u.id, db.checkins);
  const recentCheckinDates = db.checkins
    .filter((c) => c.user_id === u.id && c.checkin_date >= weekAgo)
    .map((c) => c.checkin_date);

  const caloriesToday = Math.round(
    db.meal_logs
      .filter((m) => m.user_id === u.id && m.logged_on === today)
      .reduce((s, m) => s + Number(m.calories), 0),
  );
  const waterMlToday =
    db.water_logs.find((w) => w.user_id === u.id && w.logged_on === today)?.ml ?? 0;
  const target: DietTarget = db.diet_targets.find((t) => t.user_id === u.id) ?? {
    user_id: u.id,
    calories: 2200,
    protein_g: 120,
    carbs_g: 250,
    fat_g: 70,
    water_ml: 3000,
  };

  const gym = membership ? db.gyms.find((g) => g.id === membership.gym_id) ?? null : null;
  const announcements = membership
    ? db.announcements
        .filter((a) => a.gym_id === membership.gym_id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 3)
    : [];

  let crowd: number | null = null;
  if (membership && (membership.state === 'active' || membership.state === 'pending')) {
    const cutoff = Date.now() - 90 * 60_000;
    crowd = db.checkins.filter(
      (c) => c.gym_id === membership.gym_id && new Date(c.checked_in_at).getTime() > cutoff,
    ).length;
  }

  return { stats, recentCheckinDates, caloriesToday, waterMlToday, target, gym, announcements, crowd };
}

export async function getMemberGymBundle(membership: MemberOverview) {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const gym = db.gyms.find((g) => g.id === membership.gym_id)!;
  const subscriptions = db.subscriptions
    .filter((s) => s.member_id === membership.id)
    .sort((a, b) => b.starts_on.localeCompare(a.starts_on));
  const checkins = db.checkins
    .filter((c) => c.gym_id === membership.gym_id && c.user_id === u.id)
    .sort((a, b) => b.checkin_date.localeCompare(a.checkin_date));
  const announcements = db.announcements
    .filter((a) => a.gym_id === membership.gym_id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const cutoff = Date.now() - 90 * 60_000;
  const crowd = db.checkins.filter(
    (c) => c.gym_id === membership.gym_id && new Date(c.checked_in_at).getTime() > cutoff,
  ).length;

  return { gym, subscriptions, checkins, announcements, crowd };
}

export async function listWorkouts(targetUserId?: string) {
  await delay();
  const u = requireAuthUser();
  if (targetUserId && targetUserId !== u.id) throw new Error('forbidden');
  const db = getDb();
  return db.workout_sessions
    .filter((s) => s.user_id === u.id)
    .sort((a, b) => b.performed_on.localeCompare(a.performed_on) || b.created_at.localeCompare(a.created_at))
    .map((s) => ({
      ...s,
      workout_sets: db.workout_sets.filter((ws) => ws.session_id === s.id),
    }));
}

export async function getWorkoutDetail(sessionId: string) {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const s = db.workout_sessions.find((x) => x.id === sessionId && x.user_id === u.id);
  if (!s) return null;
  return { ...s, workout_sets: db.workout_sets.filter((ws) => ws.session_id === s.id) };
}

export async function getExercisesAndHistory() {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const exercises = db.exercises
    .filter((e) => e.is_global || e.created_by === u.id)
    .sort((a, b) => a.muscle_group.localeCompare(b.muscle_group) || a.name.localeCompare(b.name));

  const lastSetMap: Record<string, { reps: number | null; weight_kg: number | null }> = {};
  const mySets = db.workout_sets.filter((s) => s.user_id === u.id);
  for (let i = mySets.length - 1; i >= 0; i--) {
    const s = mySets[i];
    if (!lastSetMap[s.exercise_name]) {
      lastSetMap[s.exercise_name] = { reps: s.reps, weight_kg: s.weight_kg };
    }
  }

  const lastSessionRow = db.workout_sessions
    .filter((s) => s.user_id === u.id)
    .sort((a, b) => b.performed_on.localeCompare(a.performed_on) || b.created_at.localeCompare(a.created_at))[0];

  const lastSession = lastSessionRow
    ? { ...lastSessionRow, workout_sets: db.workout_sets.filter((ws) => ws.session_id === lastSessionRow.id) }
    : null;

  return { exercises, lastSetMap, lastSession };
}

export async function createCustomExercise(input: { name: string; muscle_group: string }): Promise<Exercise> {
  await delay();
  const u = requireAuthUser();
  const ex: Exercise = {
    id: newId(),
    name: input.name.trim(),
    muscle_group: input.muscle_group || 'Other',
    is_global: false,
    created_by: u.id,
  };
  commitDb((d) => {
    d.exercises.push(ex);
  });
  return ex;
}

export async function saveWorkoutSession(input: {
  gym_id: string | null;
  performed_on: string;
  title: string;
  muscle_groups: string[];
  duration_min: number | null;
  notes: string;
  sets: Array<{
    exercise_id: string | null;
    exercise_name: string;
    set_no: number;
    reps: number | null;
    weight_kg: number | null;
  }>;
}) {
  await delay();
  const u = requireAuthUser();
  const db = getDb();

  const prevBestWeight = new Map<string, number>();
  const prevBestE1RM = new Map<string, number>();
  for (const s of db.workout_sets.filter((ws) => ws.user_id === u.id)) {
    const w = Number(s.weight_kg ?? 0);
    const r = Number(s.reps ?? 0);
    if (w > (prevBestWeight.get(s.exercise_name) ?? 0)) prevBestWeight.set(s.exercise_name, w);
    const e1 = computeE1RM(w, r);
    if (e1 > (prevBestE1RM.get(s.exercise_name) ?? 0)) prevBestE1RM.set(s.exercise_name, e1);
  }

  const sessionId = newId();
  const prs: string[] = [];
  let totalVolume = 0;
  const seenPr = new Set<string>();

  for (const s of input.sets) {
    const w = Number(s.weight_kg ?? 0);
    const r = Number(s.reps ?? 0);
    totalVolume += w * r;
    if (w > 0 && r > 0 && !seenPr.has(s.exercise_name)) {
      if (w > (prevBestWeight.get(s.exercise_name) ?? 0) || computeE1RM(w, r) > (prevBestE1RM.get(s.exercise_name) ?? 0)) {
        prs.push(`${s.exercise_name} (${w} kg × ${r})`);
        seenPr.add(s.exercise_name);
      }
    }
  }

  commitDb((d) => {
    d.workout_sessions.unshift({
      id: sessionId,
      user_id: u.id,
      gym_id: input.gym_id,
      performed_on: input.performed_on,
      title: input.title.trim() || 'Workout',
      muscle_groups: input.muscle_groups,
      duration_min: input.duration_min,
      notes: input.notes.trim() || null,
      created_at: new Date().toISOString(),
    });
    for (const s of input.sets) {
      d.workout_sets.push({
        id: newId(),
        user_id: u.id,
        session_id: sessionId,
        exercise_id: s.exercise_id,
        exercise_name: s.exercise_name,
        set_no: s.set_no,
        reps: s.reps,
        weight_kg: s.weight_kg,
      });
    }
  });

  return { sessionId, prs, totalVolume: Math.round(totalVolume) };
}

export async function deleteWorkoutSession(sessionId: string) {
  await delay();
  const u = requireAuthUser();
  commitDb((d) => {
    d.workout_sessions = d.workout_sessions.filter((s) => !(s.id === sessionId && s.user_id === u.id));
    d.workout_sets = d.workout_sets.filter((s) => !(s.session_id === sessionId && s.user_id === u.id));
  });
}

export async function getDiaryDay(date: string) {
  await delay();
  const u = requireAuthUser();
  const db = getDb();

  const meals = db.meal_logs.filter((m) => m.user_id === u.id && m.logged_on === date);
  const water = db.water_logs.find((w) => w.user_id === u.id && w.logged_on === date) ?? {
    user_id: u.id,
    logged_on: date,
    ml: 0,
  };
  const target = db.diet_targets.find((t) => t.user_id === u.id) ?? {
    user_id: u.id,
    calories: 2200,
    protein_g: 120,
    carbs_g: 250,
    fat_g: 70,
    water_ml: 3000,
  };

  const weeklyCalories: Array<{ date: string; calories: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const dStr = subDaysDateStr(date, i);
    const cal = db.meal_logs
      .filter((m) => m.user_id === u.id && m.logged_on === dStr)
      .reduce((s, m) => s + Number(m.calories), 0);
    weeklyCalories.push({ date: dStr, calories: Math.round(cal) });
  }

  const foods = db.food_items
    .filter((f) => f.is_global || f.created_by === u.id)
    .sort((a, b) => a.name.localeCompare(b.name));

  const prof = db.profiles.find((p) => p.id === u.id);
  const latestMetric = db.body_metrics
    .filter((bm) => bm.user_id === u.id && bm.weight_kg !== null)
    .sort((a, b) => b.measured_on.localeCompare(a.measured_on))[0];

  return {
    meals,
    water,
    target,
    weeklyCalories,
    foods,
    profileSummary: {
      dob: prof?.dob ?? null,
      gender: (prof?.gender as 'male' | 'female' | 'other' | null) ?? null,
      height_cm: prof?.height_cm ?? null,
      weight_kg: latestMetric?.weight_kg ?? null,
    },
  };
}

export async function addMealLog(input: {
  logged_on: string;
  meal_type: MealType;
  food_item_id?: string | null;
  name: string;
  qty: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}) {
  await delay();
  const u = requireAuthUser();
  commitDb((d) => {
    d.meal_logs.push({
      id: newId(),
      user_id: u.id,
      logged_on: input.logged_on,
      meal_type: input.meal_type,
      food_item_id: input.food_item_id ?? null,
      name: input.name.trim(),
      qty: input.qty,
      calories: input.calories,
      protein_g: input.protein_g,
      carbs_g: input.carbs_g,
      fat_g: input.fat_g,
      created_at: new Date().toISOString(),
    });
  });
}

export async function createCustomFood(input: {
  name: string;
  serving_desc: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}): Promise<FoodItem> {
  await delay();
  const u = requireAuthUser();
  const item: FoodItem = {
    id: newId(),
    name: input.name.trim(),
    serving_desc: input.serving_desc.trim() || '1 serving',
    calories: input.calories,
    protein_g: input.protein_g,
    carbs_g: input.carbs_g,
    fat_g: input.fat_g,
    is_global: false,
    created_by: u.id,
  };
  commitDb((d) => {
    d.food_items.push(item);
  });
  return item;
}

export async function deleteMealLog(mealId: string) {
  await delay();
  const u = requireAuthUser();
  commitDb((d) => {
    d.meal_logs = d.meal_logs.filter((m) => !(m.id === mealId && m.user_id === u.id));
  });
}

export async function updateWaterLog(logged_on: string, ml: number) {
  const u = requireAuthUser();
  commitDb((d) => {
    const existing = d.water_logs.find((w) => w.user_id === u.id && w.logged_on === logged_on);
    if (existing) {
      existing.ml = Math.max(0, Math.round(ml));
    } else {
      d.water_logs.push({ user_id: u.id, logged_on, ml: Math.max(0, Math.round(ml)) });
    }
  });
}

export async function updateDietTargets(input: Omit<DietTarget, 'user_id'>) {
  await delay();
  const u = requireAuthUser();
  commitDb((d) => {
    const existing = d.diet_targets.find((t) => t.user_id === u.id);
    if (existing) {
      Object.assign(existing, input);
    } else {
      d.diet_targets.push({ user_id: u.id, ...input });
    }
  });
}

export async function getProgressBundle() {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  return {
    metrics: db.body_metrics
      .filter((m) => m.user_id === u.id)
      .sort((a, b) => a.measured_on.localeCompare(b.measured_on)),
    checkins: db.checkins
      .filter((c) => c.user_id === u.id)
      .sort((a, b) => b.checkin_date.localeCompare(a.checkin_date)),
    stats: computeMyStats(u.id, db.checkins),
    sets: db.workout_sets.filter((s) => s.user_id === u.id),
    sessions: db.workout_sessions
      .filter((s) => s.user_id === u.id)
      .sort((a, b) => a.performed_on.localeCompare(b.performed_on)),
  };
}

export async function logBodyMetric(input: {
  measured_on: string;
  weight_kg: number;
  body_fat_pct?: number | null;
}) {
  await delay();
  const u = requireAuthUser();
  commitDb((d) => {
    const existing = d.body_metrics.find(
      (m) => m.user_id === u.id && m.measured_on === input.measured_on,
    );
    if (existing) {
      existing.weight_kg = input.weight_kg;
      existing.body_fat_pct = input.body_fat_pct ?? null;
    } else {
      d.body_metrics.push({
        id: newId(),
        user_id: u.id,
        measured_on: input.measured_on,
        weight_kg: input.weight_kg,
        body_fat_pct: input.body_fat_pct ?? null,
      });
    }
  });
}

export async function getMemberShiftData(currentGymId: string | null) {
  await delay();
  const u = requireAuthUser();
  const db = getDb();
  const allGyms = db.gyms.filter((g) => g.is_active).sort((a, b) => a.name.localeCompare(b.name));
  const otherGyms = currentGymId ? allGyms.filter((g) => g.id !== currentGymId) : allGyms;
  const requests = db.shift_requests
    .filter((s) => s.user_id === u.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { allGyms, otherGyms, requests };
}

export async function updateProfile(input: {
  full_name: string;
  phone?: string;
  dob?: string;
  gender?: string;
  height_cm?: number | null;
  goal?: string;
}) {
  await delay();
  const u = requireAuthUser();
  commitDb((d) => {
    const p = d.profiles.find((x) => x.id === u.id);
    if (p) {
      p.full_name = input.full_name.trim();
      p.phone = input.phone || null;
      p.dob = input.dob || null;
      p.gender = input.gender || null;
      p.height_cm = input.height_cm ?? null;
      p.goal = input.goal?.trim() || null;
    }
  });
}

export async function exportMyData(): Promise<string> {
  const u = requireAuthUser();
  const db = getDb();
  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      profile: db.profiles.find((p) => p.id === u.id) ?? null,
      diet_targets: db.diet_targets.find((t) => t.user_id === u.id) ?? null,
      workout_sessions: db.workout_sessions.filter((s) => s.user_id === u.id),
      workout_sets: db.workout_sets.filter((s) => s.user_id === u.id),
      meal_logs: db.meal_logs.filter((m) => m.user_id === u.id),
      water_logs: db.water_logs.filter((w) => w.user_id === u.id),
      body_metrics: db.body_metrics.filter((b) => b.user_id === u.id),
    },
    null,
    2,
  );
}

// =========================================================================
// DEMO HELPERS (Used by Demo Control Panel)
// =========================================================================
export function demoAddWalkInCheckins(gymId: string, count = 5): number {
  const db = getDb();
  const today = istToday();
  const alreadyToday = new Set(
    db.checkins.filter((c) => c.gym_id === gymId && c.checkin_date === today).map((c) => c.member_id),
  );
  const eligible = db.members.filter((m) => {
    if (m.gym_id !== gymId || m.state !== 'active' || alreadyToday.has(m.id)) return false;
    return db.subscriptions.some(
      (s) => s.member_id === m.id && !s.is_void && s.starts_on <= today && s.ends_on >= today,
    );
  });
  const picked = eligible.slice(0, count);
  if (picked.length === 0) return 0;

  commitDb((d) => {
    picked.forEach((m, idx) => {
      d.checkins.unshift({
        id: newId(),
        gym_id: gymId,
        member_id: m.id,
        user_id: m.user_id,
        checked_in_at: new Date(Date.now() - idx * 30_000).toISOString(),
        checkin_date: today,
        method: 'qr',
      });
    });
  });
  return picked.length;
}
