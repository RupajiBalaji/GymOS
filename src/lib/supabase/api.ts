import type {
  Announcement,
  AppRole,
  AuditEvent,
  BodyMetric,
  Checkin,
  DietTarget,
  Exercise,
  FoodItem,
  Gym,
  GymStaffMember,
  MealLog,
  MealType,
  Member,
  MemberOverview,
  MyStats,
  PaymentMode,
  Plan,
  PlatformOverviewGym,
  QrCheckinResult,
  ShiftRequest,
  Subscription,
  WaterLog,
  WorkoutSession,
  WorkoutSet,
} from '@/types/domain';
import {
  addDeskStaffServer,
  createGymWizardServer,
  removeDeskStaffServer,
} from '@/lib/actions/admin-staff';
import {
  getPublicGymByIdServer,
  getPublicGymInfoServer,
  getShiftMemberNamesServer,
  listPublicGymsServer,
} from '@/lib/actions/public-gym';
import { createClient } from './client';
import { notifyDataChanged } from './auth-client';

export function istToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function subDaysDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - days);
  return dt.toISOString().slice(0, 10);
}

async function requireUser() {
  const supabase = createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error('Unauthorized: Please sign in.');
  }
  return { supabase, user };
}

// =========================================================================
// GYM CONTEXT & DASHBOARD
// =========================================================================

export async function getGymBySlug(
  slug: string
): Promise<{ gym: Gym; role: AppRole } | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: gym } = await supabase
    .from('gyms')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();
  if (!gym) return null;

  const { data: roles } = await supabase
    .from('staff_roles')
    .select('role, gym_id')
    .eq('user_id', user.id);

  const rList = (roles ?? []) as Array<{ role: AppRole; gym_id: string | null }>;
  if (rList.some((r) => r.role === 'platform_admin')) {
    return { gym: gym as Gym, role: 'platform_admin' };
  }
  const gymRole = rList.find((r) => r.gym_id === gym.id);
  if (!gymRole) return null;
  return { gym: gym as Gym, role: gymRole.role as AppRole };
}

export async function getGymPublicInfo(slug: string): Promise<Gym | null> {
  return getPublicGymInfoServer(slug);
}

export async function getGymById(gymId: string): Promise<Gym | null> {
  return getPublicGymByIdServer(gymId);
}

export async function listActiveGyms(): Promise<Gym[]> {
  return listPublicGymsServer();
}

export async function getGymCheckinKey(gymId: string): Promise<string> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from('gym_secrets')
    .select('checkin_key')
    .eq('gym_id', gymId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.checkin_key ?? '';
}

export async function gymDashboard(gymId: string) {
  const { supabase } = await requireUser();

  const [
    { data: dashData, error: dashErr },
    { data: peakData },
    { data: riskData },
    { data: expiringData },
    { data: recentData },
  ] = await Promise.all([
    supabase.rpc('gym_dashboard', { p_gym: gymId }),
    supabase.rpc('gym_peak_hours', { p_gym: gymId }),
    supabase.rpc('gym_at_risk', { p_gym: gymId, p_days: 14 }),
    supabase
      .from('member_overview')
      .select('*')
      .eq('gym_id', gymId)
      .eq('membership_state', 'expiring')
      .order('current_ends_on', { ascending: true })
      .limit(10),
    supabase
      .from('checkins')
      .select('*, members(full_name, phone)')
      .eq('gym_id', gymId)
      .order('checked_in_at', { ascending: false })
      .limit(15),
  ]);

  if (dashErr) throw new Error(dashErr.message);

  return {
    dashboard: dashData ?? {
      active_members: 0,
      expiring_7d: 0,
      expired_30d: 0,
      pending: 0,
      new_30d: 0,
      checkins_today: 0,
      in_gym_now: 0,
      shifted_out_30d: 0,
      shifted_in_30d: 0,
      removed_30d: 0,
      retention_30d: null,
      daily_checkins: [],
      churn_reasons: [],
    },
    peakHours: (peakData ?? []) as Array<{
      dow: number;
      hour: number;
      visits: number;
    }>,
    atRisk: (riskData ?? []) as Array<{
      member_id: string;
      full_name: string;
      phone: string | null;
      last_checkin_at: string | null;
      days_since: number | null;
      ends_on: string | null;
    }>,
    expiringMembers: (expiringData ?? []) as MemberOverview[],
    recentCheckins: (recentData ?? []) as Array<
      Checkin & { members: { full_name: string; phone: string | null } | null }
    >,
  };
}

export async function gymCrowd(gymId: string): Promise<number> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('gym_crowd', { p_gym: gymId });
  if (error) return 0;
  return Number(data ?? 0);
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
  const { supabase } = await requireUser();
  let query = supabase
    .from('member_overview')
    .select('*', { count: 'exact' })
    .eq('gym_id', params.gymId);

  if (params.state && params.state !== 'all') {
    query = query.eq('membership_state', params.state);
  }
  const q = params.q?.trim();
  if (q) {
    query = query.or(
      `full_name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`
    );
  }

  switch (params.sort) {
    case 'name':
      query = query.order('full_name', { ascending: true });
      break;
    case 'expiry':
    case 'ends_soon':
      query = query.order('current_ends_on', {
        ascending: true,
        nullsFirst: false,
      });
      break;
    case 'last_visit':
      query = query.order('last_checkin_at', {
        ascending: false,
        nullsFirst: false,
      });
      break;
    case 'joined':
      query = query.order('joined_on', { ascending: false });
      break;
    default:
      query = query.order('created_at', { ascending: false });
      break;
  }

  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await query.range(from, to);
  if (error) throw new Error(error.message);

  return {
    members: (data ?? []) as MemberOverview[],
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function getMemberDetail(gymId: string, memberId: string) {
  const { supabase } = await requireUser();

  const [
    { data: member },
    { data: subscriptions },
    { data: checkins },
    { data: plans },
    { data: auditEvents },
  ] = await Promise.all([
    supabase
      .from('member_overview')
      .select('*')
      .eq('gym_id', gymId)
      .eq('id', memberId)
      .maybeSingle(),
    supabase
      .from('subscriptions')
      .select('*')
      .eq('gym_id', gymId)
      .eq('member_id', memberId)
      .order('recorded_at', { ascending: false }),
    supabase
      .from('checkins')
      .select('*')
      .eq('gym_id', gymId)
      .eq('member_id', memberId)
      .order('checked_in_at', { ascending: false })
      .limit(90),
    supabase
      .from('plans')
      .select('*')
      .eq('gym_id', gymId)
      .eq('is_active', true)
      .order('duration_days', { ascending: true }),
    supabase
      .from('audit_events')
      .select('*')
      .eq('gym_id', gymId)
      .eq('entity_id', memberId)
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  if (!member) return null;

  return {
    member: member as MemberOverview,
    subscriptions: (subscriptions ?? []) as Subscription[],
    checkins: (checkins ?? []) as Checkin[],
    plans: (plans ?? []) as Plan[],
    auditEvents: (auditEvents ?? []) as AuditEvent[],
  };
}

export async function createMember(
  gymId: string,
  input: {
    full_name: string;
    phone?: string;
    email?: string;
    emergency_contact?: string;
    notes?: string;
  },
  subInput?: {
    plan_id: string;
    starts_on?: string;
    amount_paise?: number;
    payment_mode?: PaymentMode;
    note?: string;
  } | null
): Promise<{ memberId: string }> {
  const { supabase, user } = await requireUser();

  const { data: member, error } = await supabase
    .from('members')
    .insert({
      gym_id: gymId,
      full_name: input.full_name.trim(),
      phone: input.phone?.trim() || null,
      email: input.email?.trim().toLowerCase() || null,
      emergency_contact: input.emergency_contact?.trim() || null,
      notes: input.notes?.trim() || null,
      state: 'active',
      joined_on: istToday(),
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !member) {
    throw new Error(error?.message ?? 'Failed to add member');
  }

  await supabase.rpc('log_audit', {
    p_gym: gymId,
    p_action: 'member.created',
    p_entity: 'member',
    p_entity_id: member.id,
    p_meta: { full_name: member.full_name },
  });

  if (subInput) {
    await recordSubscription({
      memberId: member.id,
      planId: subInput.plan_id,
      startsOn: subInput.starts_on,
      amountPaise: subInput.amount_paise,
      mode: subInput.payment_mode,
      note: subInput.note,
    });
  }

  notifyDataChanged();
  return { memberId: member.id as string };
}

export async function updateMember(
  gymId: string,
  memberId: string,
  input: {
    full_name?: string;
    phone?: string | null;
    email?: string | null;
    emergency_contact?: string | null;
    notes?: string | null;
  }
) {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from('members')
    .update({
      ...(input.full_name !== undefined
        ? { full_name: input.full_name.trim() }
        : {}),
      ...(input.phone !== undefined
        ? { phone: input.phone?.trim() || null }
        : {}),
      ...(input.email !== undefined
        ? { email: input.email?.trim().toLowerCase() || null }
        : {}),
      ...(input.emergency_contact !== undefined
        ? { emergency_contact: input.emergency_contact?.trim() || null }
        : {}),
      ...(input.notes !== undefined
        ? { notes: input.notes?.trim() || null }
        : {}),
    })
    .eq('id', memberId)
    .eq('gym_id', gymId);

  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function recordSubscription(params: {
  memberId: string;
  planId: string;
  startsOn?: string;
  amountPaise?: number;
  mode?: PaymentMode;
  note?: string;
}) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('record_subscription', {
    p_member: params.memberId,
    p_plan: params.planId,
    p_starts: params.startsOn ?? null,
    p_amount_paise: params.amountPaise ?? null,
    p_mode: params.mode ?? 'cash',
    p_note: params.note ?? null,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
  return data as string;
}

export async function voidSubscription(subId: string, reason: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('void_subscription', {
    p_sub: subId,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function removeMember(memberId: string, reason: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('remove_member', {
    p_member: memberId,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function restoreMember(memberId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('restore_member', {
    p_member: memberId,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

// =========================================================================
// CHECK-INS & QR
// =========================================================================

export async function deskCheckin(
  memberId: string
): Promise<{ status: string }> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('desk_checkin', {
    p_member: memberId,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
  return (data ?? { status: 'ok' }) as { status: string };
}

export async function checkinViaQr(params: {
  slug: string;
  key: string;
  lat?: number | null;
  lng?: number | null;
}): Promise<{
  result: QrCheckinResult;
  stats: MyStats | null;
  crowd: number | null;
  gymPhone: string | null;
  userEmail: string | null;
}> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      result: { status: 'unauthenticated' },
      stats: null,
      crowd: null,
      gymPhone: null,
      userEmail: null,
    };
  }

  const { data: res, error } = await supabase.rpc('checkin_via_qr', {
    p_slug: params.slug,
    p_key: params.key,
    p_lat: params.lat ?? null,
    p_lng: params.lng ?? null,
  });

  if (error) {
    throw new Error(error.message);
  }

  const result = (res ?? { status: 'bad_key' }) as QrCheckinResult;
  const gym = await getGymPublicInfo(params.slug);

  let stats: MyStats | null = null;
  let crowd: number | null = null;
  if (result.status === 'ok' || result.status === 'already') {
    const [{ data: myStats }, { data: crowdVal }] = await Promise.all([
      supabase.rpc('my_stats'),
      gym ? supabase.rpc('gym_crowd', { p_gym: gym.id }) : Promise.resolve({ data: null }),
    ]);
    stats = (myStats as MyStats | null) ?? null;
    crowd = crowdVal !== null && crowdVal !== undefined ? Number(crowdVal) : null;
  }

  notifyDataChanged();
  return {
    result,
    stats,
    crowd,
    gymPhone: gym?.phone ?? null,
    userEmail: user.email ?? null,
  };
}

export async function rotateCheckinKey(gymId: string): Promise<string> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('rotate_checkin_key', {
    p_gym: gymId,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
  return data as string;
}

export async function listRenewals(
  gymId: string,
  windowType: '7' | '15' | '30' | 'expired'
) {
  const { supabase } = await requireUser();
  const today = istToday();

  const [{ data, error }, { data: plansData }] = await Promise.all([
    supabase
      .from('member_overview')
      .select('*')
      .eq('gym_id', gymId),
    supabase
      .from('plans')
      .select('*')
      .eq('gym_id', gymId)
      .eq('is_active', true)
      .order('duration_days', { ascending: true }),
  ]);

  if (error) throw new Error(error.message);
  const rows = (data ?? []) as MemberOverview[];
  const plans = (plansData ?? []) as Plan[];

  if (windowType === 'expired') {
    const thirtyDaysAgo = subDaysDateStr(today, 30);
    return {
      members: rows
        .filter(
          (r) =>
            r.membership_state === 'expired' &&
            r.current_ends_on !== null &&
            r.current_ends_on >= thirtyDaysAgo
        )
        .sort((a, b) =>
          (b.current_ends_on ?? '').localeCompare(a.current_ends_on ?? '')
        ),
      plans,
    };
  }

  const days = Number(windowType);
  const futureDate = subDaysDateStr(today, -days);
  return {
    members: rows
      .filter(
        (r) =>
          (r.membership_state === 'active' ||
            r.membership_state === 'expiring') &&
          r.current_ends_on !== null &&
          r.current_ends_on >= today &&
          r.current_ends_on <= futureDate
      )
      .sort((a, b) =>
        (a.current_ends_on ?? '').localeCompare(b.current_ends_on ?? '')
      ),
    plans,
  };
}

export async function listCheckinsByDate(gymId: string, date: string) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from('checkins')
    .select('*, members(full_name, phone)')
    .eq('gym_id', gymId)
    .eq('checkin_date', date)
    .order('checked_in_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as Array<
    Checkin & { members: { full_name: string; phone: string | null } | null }
  >;
}

// =========================================================================
// SHIFTS
// =========================================================================

export async function requestShift(params: {
  fromMemberId: string;
  toGymId: string;
  reason?: string;
}) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('request_shift', {
    p_from_member: params.fromMemberId,
    p_to_gym: params.toGymId,
    p_reason: params.reason ?? null,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
  return data as string;
}

export async function cancelShift(requestId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('cancel_shift', {
    p_request: requestId,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function decideShift(params: {
  requestId: string;
  approve: boolean;
  note?: string;
}) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('decide_shift', {
    p_request: params.requestId,
    p_approve: params.approve,
    p_note: params.note ?? null,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function listGymShifts(gymId: string) {
  const { supabase } = await requireUser();

  const [
    { data: shifts, error },
    { data: gyms },
    { data: incomingMembers },
    { data: plans },
  ] = await Promise.all([
    supabase
      .from('shift_requests')
      .select('*')
      .or(`from_gym_id.eq.${gymId},to_gym_id.eq.${gymId}`)
      .order('created_at', { ascending: false }),
    supabase.from('gyms').select('id, name'),
    supabase
      .from('members')
      .select('*')
      .eq('gym_id', gymId)
      .eq('state', 'pending'),
    supabase
      .from('plans')
      .select('*')
      .eq('gym_id', gymId)
      .eq('is_active', true)
      .order('duration_days', { ascending: true }),
  ]);

  if (error) throw new Error(error.message);

  const gymRows = (gyms ?? []) as Array<{ id: string; name: string }>;
  const shiftRows = (shifts ?? []) as ShiftRequest[];
  const gymMap = new Map(gymRows.map((g) => [g.id, g.name]));
  const memberIds = Array.from(
    new Set(
      shiftRows
        .flatMap((s) => [s.from_member_id, s.new_member_id])
        .filter(Boolean) as string[]
    )
  );

  const relatedMembers = await getShiftMemberNamesServer(gymId, memberIds);

  const memberMap = new Map(
    relatedMembers.map((m) => [m.id, m.full_name])
  );

  const rows = shiftRows.map((s) => ({
    ...s,
    from_gym_name: gymMap.get(s.from_gym_id) ?? 'Gym',
    to_gym_name: gymMap.get(s.to_gym_id) ?? 'Gym',
    member_name:
      memberMap.get(s.from_member_id) ??
      (s.new_member_id ? memberMap.get(s.new_member_id) : undefined) ??
      'Member',
  }));

  return {
    outgoing: rows.filter(
      (r) => r.from_gym_id === gymId && r.status === 'pending'
    ),
    incomingMembers: (incomingMembers ?? []) as Member[],
    history: rows.filter((r) => r.status !== 'pending'),
    plans: (plans ?? []) as Plan[],
  };
}

// =========================================================================
// PLANS, STAFF, AUDIT, SETTINGS, ANNOUNCEMENTS (OWNER)
// =========================================================================

export async function listPlansWithCounts(gymId: string) {
  const { supabase } = await requireUser();
  const today = istToday();

  const [{ data: plans, error }, { data: subs }] = await Promise.all([
    supabase
      .from('plans')
      .select('*')
      .eq('gym_id', gymId)
      .order('duration_days', { ascending: true }),
    supabase
      .from('subscriptions')
      .select('plan_id')
      .eq('gym_id', gymId)
      .eq('is_void', false)
      .lte('starts_on', today)
      .gte('ends_on', today),
  ]);

  if (error) throw new Error(error.message);
  const countMap = new Map<string, number>();
  for (const s of subs ?? []) {
    if (s.plan_id) {
      countMap.set(s.plan_id, (countMap.get(s.plan_id) ?? 0) + 1);
    }
  }

  return ((plans ?? []) as Plan[]).map((p) => ({
    ...p,
    active_count: countMap.get(p.id) ?? 0,
  }));
}

export async function savePlan(
  gymId: string,
  planId: string | null,
  input: {
    name: string;
    duration_days: number;
    price_paise: number;
    is_active: boolean;
  }
) {
  const { supabase } = await requireUser();
  if (planId) {
    const { error } = await supabase
      .from('plans')
      .update({
        name: input.name.trim(),
        duration_days: input.duration_days,
        price_paise: input.price_paise,
        is_active: input.is_active,
      })
      .eq('id', planId)
      .eq('gym_id', gymId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('plans').insert({
      gym_id: gymId,
      name: input.name.trim(),
      duration_days: input.duration_days,
      price_paise: input.price_paise,
      is_active: input.is_active,
    });
    if (error) throw new Error(error.message);
  }
  notifyDataChanged();
}

export async function gymStaffList(gymId: string): Promise<GymStaffMember[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('gym_staff_list', {
    p_gym: gymId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as GymStaffMember[];
}

export async function addDeskStaff(
  gymId: string,
  input: {
    full_name: string;
    email: string;
    phone?: string;
    temp_password?: string;
  }
) {
  const res = await addDeskStaffServer(gymId, input);
  notifyDataChanged();
  return { email: res.email, tempPassword: res.tempPassword };
}

export async function removeDeskStaff(gymId: string, userId: string) {
  await removeDeskStaffServer(gymId, userId);
  notifyDataChanged();
}

export async function listAuditEvents(
  gymId: string,
  action = 'all',
  page = 1,
  pageSize = 50
) {
  const { supabase } = await requireUser();
  let query = supabase
    .from('audit_events')
    .select('*', { count: 'exact' })
    .eq('gym_id', gymId)
    .order('created_at', { ascending: false });

  if (action && action !== 'all') {
    query = query.eq('action', action);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data, count, error } = await query.range(from, to);
  if (error) throw new Error(error.message);

  return {
    events: (data ?? []) as AuditEvent[],
    total: count ?? 0,
  };
}

export async function updateGymSettings(
  gymId: string,
  input: {
    name?: string;
    city?: string | null;
    address?: string | null;
    phone?: string | null;
    lat?: number | null;
    lng?: number | null;
    geofence_enforced?: boolean;
    geofence_radius_m?: number;
    capacity?: number;
  }
) {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from('gyms')
    .update(input)
    .eq('id', gymId);
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function listAnnouncements(
  gymId: string
): Promise<Announcement[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('gym_id', gymId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Announcement[];
}

export async function createAnnouncement(
  gymId: string,
  input: { title: string; body?: string }
) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from('announcements').insert({
    gym_id: gymId,
    title: input.title.trim(),
    body: input.body?.trim() || null,
    created_by: user.id,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function deleteAnnouncement(gymId: string, id: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from('announcements')
    .delete()
    .eq('id', id)
    .eq('gym_id', gymId);
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

// =========================================================================
// PLATFORM ADMIN
// =========================================================================

export async function platformOverview(): Promise<PlatformOverviewGym[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('platform_overview');
  if (error) throw new Error(error.message);
  return (data ?? []) as PlatformOverviewGym[];
}

export async function getAdminGymDetail(gymId: string) {
  const { supabase } = await requireUser();
  const [{ data: gym }, { data: staffData }, { data: overview }] =
    await Promise.all([
      supabase.from('gyms').select('*').eq('id', gymId).maybeSingle(),
      supabase.rpc('gym_staff_list', { p_gym: gymId }),
      supabase.rpc('platform_overview'),
    ]);

  if (!gym) return null;

  const staff = (staffData ?? []) as GymStaffMember[];
  const stats =
    ((overview ?? []) as PlatformOverviewGym[]).find(
      (g) => g.gym_id === gymId
    ) ?? null;

  return { gym: gym as Gym, staff, stats };
}

export async function toggleGymActive(gymId: string, isActive: boolean) {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from('gyms')
    .update({ is_active: isActive })
    .eq('id', gymId);
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function createGymWizard(input: {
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
  const res = await createGymWizardServer(input);
  notifyDataChanged();
  return res;
}

// =========================================================================
// MEMBER APP: HOME, GYM, WORKOUTS, DIET, PROGRESS, SHIFTS, PROFILE
// =========================================================================

export async function getMemberHomeBundle(
  membership: MemberOverview | null
) {
  const { supabase, user } = await requireUser();
  const today = istToday();
  const weekAgo = subDaysDateStr(today, 7);

  const [
    { data: myStats },
    { data: recentCheckins },
    { data: mealsToday },
    { data: waterToday },
    { data: targetRow },
    { data: gymRow },
    { data: announcements },
    { data: crowdVal },
  ] = await Promise.all([
    supabase.rpc('my_stats'),
    supabase
      .from('checkins')
      .select('checkin_date')
      .eq('user_id', user.id)
      .gte('checkin_date', weekAgo),
    supabase
      .from('meal_logs')
      .select('calories')
      .eq('user_id', user.id)
      .eq('logged_on', today),
    supabase
      .from('water_logs')
      .select('ml')
      .eq('user_id', user.id)
      .eq('logged_on', today)
      .maybeSingle(),
    supabase
      .from('diet_targets')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle(),
    membership
      ? supabase
          .from('gyms')
          .select('*')
          .eq('id', membership.gym_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    membership
      ? supabase
          .from('announcements')
          .select('*')
          .eq('gym_id', membership.gym_id)
          .order('created_at', { ascending: false })
          .limit(3)
      : Promise.resolve({ data: [] }),
    membership &&
    (membership.state === 'active' || membership.state === 'pending')
      ? supabase.rpc('gym_crowd', { p_gym: membership.gym_id })
      : Promise.resolve({ data: null }),
  ]);

  const caloriesToday = Math.round(
    ((mealsToday ?? []) as Array<{ calories: number }>).reduce(
      (s, m) => s + Number(m.calories),
      0
    )
  );
  const target: DietTarget = (targetRow as DietTarget | null) ?? {
    user_id: user.id,
    calories: 2200,
    protein_g: 120,
    carbs_g: 250,
    fat_g: 70,
    water_ml: 3000,
  };

  return {
    stats: (myStats as MyStats | null) ?? {
      total_visits: 0,
      visits_30d: 0,
      current_streak: 0,
      longest_streak: 0,
    },
    recentCheckinDates: ((recentCheckins ?? []) as Array<{ checkin_date: string }>).map(
      (c) => c.checkin_date
    ),
    caloriesToday,
    waterMlToday: waterToday?.ml ?? 0,
    target,
    gym: (gymRow as Gym | null) ?? null,
    announcements: (announcements ?? []) as Announcement[],
    crowd:
      crowdVal !== null && crowdVal !== undefined ? Number(crowdVal) : null,
  };
}

export async function getMemberGymBundle(membership: MemberOverview) {
  const { supabase, user } = await requireUser();

  const [
    { data: gym },
    { data: subscriptions },
    { data: checkins },
    { data: announcements },
    { data: crowdVal },
  ] = await Promise.all([
    supabase
      .from('gyms')
      .select('*')
      .eq('id', membership.gym_id)
      .single(),
    supabase
      .from('subscriptions')
      .select('*')
      .eq('member_id', membership.id)
      .order('starts_on', { ascending: false }),
    supabase
      .from('checkins')
      .select('*')
      .eq('gym_id', membership.gym_id)
      .eq('user_id', user.id)
      .order('checkin_date', { ascending: false }),
    supabase
      .from('announcements')
      .select('*')
      .eq('gym_id', membership.gym_id)
      .order('created_at', { ascending: false }),
    membership.state === 'active' || membership.state === 'pending'
      ? supabase.rpc('gym_crowd', { p_gym: membership.gym_id })
      : Promise.resolve({ data: 0 }),
  ]);

  return {
    gym: gym as Gym,
    subscriptions: (subscriptions ?? []) as Subscription[],
    checkins: (checkins ?? []) as Checkin[],
    announcements: (announcements ?? []) as Announcement[],
    crowd: Number(crowdVal ?? 0),
  };
}

export async function listWorkouts(targetUserId?: string) {
  const { supabase, user } = await requireUser();
  if (targetUserId && targetUserId !== user.id) {
    throw new Error('forbidden');
  }
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('*, workout_sets(*)')
    .eq('user_id', user.id)
    .order('performed_on', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as Array<WorkoutSession & { workout_sets: WorkoutSet[] }>;
}

export async function getWorkoutDetail(sessionId: string) {
  const { supabase, user } = await requireUser();
  const { data: session } = await supabase
    .from('workout_sessions')
    .select('*, workout_sets(*)')
    .eq('id', sessionId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!session) return null;
  const typed = session as WorkoutSession & { workout_sets: WorkoutSet[] };
  typed.workout_sets = (typed.workout_sets ?? []).sort(
    (a, b) => a.set_no - b.set_no
  );
  return typed;
}

export async function getExercisesAndHistory() {
  const { supabase, user } = await requireUser();
  const [{ data: exercises }, { data: sets }, { data: sessions }] =
    await Promise.all([
      supabase.from('exercises').select('*').order('name', { ascending: true }),
      supabase
        .from('workout_sets')
        .select('exercise_name, weight_kg, reps')
        .eq('user_id', user.id)
        .order('id', { ascending: false })
        .limit(500),
      supabase
        .from('workout_sessions')
        .select('*, workout_sets(*)')
        .eq('user_id', user.id)
        .order('performed_on', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1),
    ]);

  const lastSetMap: Record<
    string,
    { reps: number | null; weight_kg: number | null }
  > = {};
  for (const s of (sets ?? []) as Array<{
    exercise_name: string;
    weight_kg: number | null;
    reps: number | null;
  }>) {
    if (!(s.exercise_name in lastSetMap)) {
      lastSetMap[s.exercise_name] = {
        weight_kg: s.weight_kg !== null ? Number(s.weight_kg) : null,
        reps: s.reps,
      };
    }
  }

  return {
    exercises: (exercises ?? []) as Exercise[],
    lastSetMap,
    lastSession:
      ((sessions?.[0] as
        | (WorkoutSession & { workout_sets: WorkoutSet[] })
        | undefined) ?? null),
  };
}

export async function createCustomExercise(input: {
  name: string;
  muscle_group: string;
}): Promise<Exercise> {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from('exercises')
    .insert({
      name: input.name.trim(),
      muscle_group: input.muscle_group,
      is_global: false,
      created_by: user.id,
    })
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to add exercise');
  notifyDataChanged();
  return data as Exercise;
}

export async function saveWorkoutSession(input: {
  gym_id?: string | null;
  title: string;
  performed_on: string;
  muscle_groups?: string[];
  duration_min: number | null;
  notes: string | null;
  sets: Array<{
    exercise_id: string | null;
    exercise_name: string;
    set_no: number;
    reps: number | null;
    weight_kg: number | null;
  }>;
}) {
  const { supabase, user } = await requireUser();

  const { data: prevSets } = await supabase
    .from('workout_sets')
    .select('exercise_name, weight_kg')
    .eq('user_id', user.id);

  const prevMax = new Map<string, number>();
  for (const s of (prevSets ?? []) as Array<{
    exercise_name: string;
    weight_kg: number | null;
  }>) {
    const w = Number(s.weight_kg ?? 0);
    const prev = prevMax.get(s.exercise_name) ?? 0;
    if (w > prev) {
      prevMax.set(s.exercise_name, w);
    }
  }

  const prs: string[] = [];
  let totalVolume = 0;
  for (const s of input.sets) {
    const w = Number(s.weight_kg ?? 0);
    const r = Number(s.reps ?? 0);
    totalVolume += w * r;
    const oldBest = prevMax.get(s.exercise_name) ?? 0;
    if (w > oldBest && w > 0) {
      if (!prs.includes(s.exercise_name)) prs.push(s.exercise_name);
      prevMax.set(s.exercise_name, w);
    }
  }

  const { data: session, error: sessErr } = await supabase
    .from('workout_sessions')
    .insert({
      user_id: user.id,
      gym_id: input.gym_id ?? null,
      title: input.title.trim() || 'Workout',
      performed_on: input.performed_on,
      muscle_groups: input.muscle_groups ?? [],
      duration_min: input.duration_min,
      notes: input.notes?.trim() || null,
    })
    .select()
    .single();

  if (sessErr || !session) {
    throw new Error(sessErr?.message ?? 'Failed to save workout');
  }

  if (input.sets.length > 0) {
    const { error: setsErr } = await supabase.from('workout_sets').insert(
      input.sets.map((s) => ({
        session_id: session.id,
        user_id: user.id,
        exercise_id: s.exercise_id,
        exercise_name: s.exercise_name,
        set_no: s.set_no,
        reps: s.reps,
        weight_kg: s.weight_kg,
      }))
    );
    if (setsErr) throw new Error(setsErr.message);
  }

  notifyDataChanged();
  return { sessionId: session.id as string, prs, totalVolume: Math.round(totalVolume) };
}

export async function deleteWorkoutSession(sessionId: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from('workout_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', user.id);
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function getDiaryDay(date: string) {
  const { supabase, user } = await requireUser();
  const weekStart = subDaysDateStr(date, 6);

  const [
    { data: meals },
    { data: waterRow },
    { data: targetRow },
    { data: weekMeals },
    { data: foods },
    { data: prof },
    { data: latestMetrics },
  ] = await Promise.all([
    supabase
      .from('meal_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_on', date),
    supabase
      .from('water_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_on', date)
      .maybeSingle(),
    supabase
      .from('diet_targets')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('meal_logs')
      .select('logged_on, calories')
      .eq('user_id', user.id)
      .gte('logged_on', weekStart)
      .lte('logged_on', date),
    supabase.from('food_items').select('*').order('name', { ascending: true }),
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('body_metrics')
      .select('weight_kg')
      .eq('user_id', user.id)
      .not('weight_kg', 'is', null)
      .order('measured_on', { ascending: false })
      .limit(1),
  ]);

  const water: WaterLog = (waterRow as WaterLog | null) ?? {
    user_id: user.id,
    logged_on: date,
    ml: 0,
  };
  const target: DietTarget = (targetRow as DietTarget | null) ?? {
    user_id: user.id,
    calories: 2200,
    protein_g: 120,
    carbs_g: 250,
    fat_g: 70,
    water_ml: 3000,
  };

  const dayTotals = new Map<string, number>();
  for (const m of weekMeals ?? []) {
    dayTotals.set(
      m.logged_on,
      (dayTotals.get(m.logged_on) ?? 0) + Number(m.calories)
    );
  }
  const weeklyCalories: Array<{ date: string; calories: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const dStr = subDaysDateStr(date, i);
    weeklyCalories.push({
      date: dStr,
      calories: Math.round(dayTotals.get(dStr) ?? 0),
    });
  }

  return {
    meals: (meals ?? []) as MealLog[],
    water,
    target,
    weeklyCalories,
    foods: (foods ?? []) as FoodItem[],
    profileSummary: {
      dob: prof?.dob ?? null,
      gender: (prof?.gender as 'male' | 'female' | 'other' | null) ?? null,
      height_cm: prof?.height_cm ?? null,
      weight_kg: latestMetrics?.[0]?.weight_kg ?? null,
    },
  };
}

export async function addMealLog(input: {
  logged_on: string;
  meal_type: MealType;
  food_item_id?: string | null;
  name: string;
  qty?: number;
  servings?: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from('meal_logs').insert({
    user_id: user.id,
    logged_on: input.logged_on,
    meal_type: input.meal_type,
    food_item_id: input.food_item_id ?? null,
    name: input.name,
    qty: input.qty ?? input.servings ?? 1,
    calories: input.calories,
    protein_g: input.protein_g,
    carbs_g: input.carbs_g,
    fat_g: input.fat_g,
  });
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function createCustomFood(input: {
  name: string;
  serving_desc: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}): Promise<FoodItem> {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from('food_items')
    .insert({
      name: input.name.trim(),
      serving_desc: input.serving_desc.trim() || '1 serving',
      calories: input.calories,
      protein_g: input.protein_g,
      carbs_g: input.carbs_g,
      fat_g: input.fat_g,
      is_global: false,
      created_by: user.id,
    })
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to add food');
  notifyDataChanged();
  return data as FoodItem;
}

export async function deleteMealLog(mealId: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from('meal_logs')
    .delete()
    .eq('id', mealId)
    .eq('user_id', user.id);
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function updateWaterLog(logged_on: string, ml: number) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from('water_logs').upsert(
    {
      user_id: user.id,
      logged_on,
      ml: Math.max(0, ml),
    },
    { onConflict: 'user_id,logged_on' }
  );
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function updateDietTargets(input: Omit<DietTarget, 'user_id'>) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from('diet_targets').upsert(
    {
      user_id: user.id,
      ...input,
    },
    { onConflict: 'user_id' }
  );
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function getProgressBundle() {
  const { supabase, user } = await requireUser();
  const [
    { data: metrics },
    { data: checkins },
    { data: stats },
    { data: sets },
    { data: sessions },
  ] = await Promise.all([
    supabase
      .from('body_metrics')
      .select('*')
      .eq('user_id', user.id)
      .order('measured_on', { ascending: true }),
    supabase
      .from('checkins')
      .select('*')
      .eq('user_id', user.id)
      .order('checkin_date', { ascending: false }),
    supabase.rpc('my_stats'),
    supabase.from('workout_sets').select('*').eq('user_id', user.id),
    supabase
      .from('workout_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('performed_on', { ascending: true }),
  ]);

  return {
    metrics: (metrics ?? []) as BodyMetric[],
    checkins: (checkins ?? []) as Checkin[],
    stats: (stats as MyStats | null) ?? {
      total_visits: 0,
      visits_30d: 0,
      current_streak: 0,
      longest_streak: 0,
    },
    sets: (sets ?? []) as WorkoutSet[],
    sessions: (sessions ?? []) as WorkoutSession[],
  };
}

export async function logBodyMetric(input: {
  measured_on: string;
  weight_kg: number;
  body_fat_pct?: number | null;
}) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from('body_metrics').upsert(
    {
      user_id: user.id,
      measured_on: input.measured_on,
      weight_kg: input.weight_kg,
      body_fat_pct: input.body_fat_pct ?? null,
    },
    { onConflict: 'user_id,measured_on' }
  );
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function getMemberShiftData(currentGymId: string | null) {
  const { supabase, user } = await requireUser();
  const [{ data: gyms }, { data: requests }] = await Promise.all([
    supabase
      .from('gyms')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true }),
    supabase
      .from('shift_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ]);

  const allGyms = (gyms ?? []) as Gym[];
  const otherGyms = currentGymId
    ? allGyms.filter((g) => g.id !== currentGymId)
    : allGyms;
  return {
    allGyms,
    otherGyms,
    requests: (requests ?? []) as ShiftRequest[],
  };
}

export async function updateProfile(input: {
  full_name?: string;
  phone?: string | null;
  dob?: string | null;
  gender?: string | null;
  height_cm?: number | null;
  goal?: string | null;
}) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from('profiles')
    .update({
      ...(input.full_name !== undefined
        ? { full_name: input.full_name.trim() }
        : {}),
      ...(input.phone !== undefined
        ? { phone: input.phone?.trim() || null }
        : {}),
      ...(input.dob !== undefined ? { dob: input.dob || null } : {}),
      ...(input.gender !== undefined ? { gender: input.gender || null } : {}),
      ...(input.height_cm !== undefined
        ? { height_cm: input.height_cm }
        : {}),
      ...(input.goal !== undefined ? { goal: input.goal || null } : {}),
    })
    .eq('id', user.id);
  if (error) throw new Error(error.message);
  notifyDataChanged();
}

export async function exportMyData(): Promise<string> {
  const { supabase, user } = await requireUser();
  const [
    { data: profile },
    { data: memberships },
    { data: checkins },
    { data: workouts },
    { data: meals },
    { data: metrics },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('members').select('*').eq('user_id', user.id),
    supabase.from('checkins').select('*').eq('user_id', user.id),
    supabase
      .from('workout_sessions')
      .select('*, workout_sets(*)')
      .eq('user_id', user.id),
    supabase.from('meal_logs').select('*').eq('user_id', user.id),
    supabase.from('body_metrics').select('*').eq('user_id', user.id),
  ]);

  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      email: user.email,
      profile,
      memberships,
      checkins,
      workouts,
      meals,
      body_metrics: metrics,
    },
    null,
    2
  );
}
