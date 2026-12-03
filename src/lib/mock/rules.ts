import { addDays, differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import type {
  Checkin,
  Gym,
  GymAtRiskMember,
  GymDashboardData,
  GymPeakHour,
  Member,
  MemberOverview,
  MembershipState,
  MyStats,
  PlatformOverviewGym,
  ShiftRequest,
  Subscription,
} from '@/types/domain';

export const IST_TZ = 'Asia/Kolkata';

export function istToday(now: Date = new Date()): string {
  return format(toZonedTime(now, IST_TZ), 'yyyy-MM-dd');
}

export function parseDateOnly(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysDateStr(dateStr: string, days: number): string {
  return format(addDays(parseDateOnly(dateStr), days), 'yyyy-MM-dd');
}

export function subDaysDateStr(dateStr: string, days: number): string {
  return format(subDays(parseDateOnly(dateStr), days), 'yyyy-MM-dd');
}

export function diffDaysDateStr(a: string, b: string): number {
  return differenceInCalendarDays(parseDateOnly(a), parseDateOnly(b));
}

export function toISTHourAndDow(isoTimestamp: string): { dow: number; hour: number } {
  const zoned = toZonedTime(parseISO(isoTimestamp), IST_TZ);
  return {
    dow: zoned.getDay(), // 0 = Sunday .. 6 = Saturday (matches PG extract(dow))
    hour: zoned.getHours(),
  };
}

/**
 * Ported from SQL view `member_overview`
 */
export function deriveMembershipState(
  member: Member,
  subs: Subscription[],
  today: string = istToday(),
): {
  membership_state: MembershipState;
  current_ends_on: string | null;
  current_plan: string | null;
} {
  const latestSub = subs
    .filter((s) => s.member_id === member.id && !s.is_void)
    .sort((a, b) => b.ends_on.localeCompare(a.ends_on))[0];

  const current_ends_on = latestSub?.ends_on ?? null;
  const current_plan = latestSub?.plan_name ?? null;

  if (member.state === 'removed') {
    return { membership_state: 'removed', current_ends_on, current_plan };
  }
  if (member.state === 'shifted_out') {
    return { membership_state: 'shifted_out', current_ends_on, current_plan };
  }
  if (member.state === 'pending') {
    return { membership_state: 'pending', current_ends_on, current_plan };
  }
  if (!current_ends_on) {
    return { membership_state: 'no_plan', current_ends_on: null, current_plan: null };
  }
  if (current_ends_on < today) {
    return { membership_state: 'expired', current_ends_on, current_plan };
  }
  const plus7 = addDaysDateStr(today, 7);
  if (current_ends_on <= plus7) {
    return { membership_state: 'expiring', current_ends_on, current_plan };
  }
  return { membership_state: 'active', current_ends_on, current_plan };
}

export function buildMemberOverview(
  member: Member,
  subs: Subscription[],
  checkins: Checkin[],
  today: string = istToday(),
): MemberOverview {
  const derived = deriveMembershipState(member, subs, today);
  const memberCheckins = checkins
    .filter((c) => c.member_id === member.id)
    .sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at));

  return {
    ...member,
    current_ends_on: derived.current_ends_on,
    current_plan: derived.current_plan,
    last_checkin_at: memberCheckins[0]?.checked_in_at ?? null,
    membership_state: derived.membership_state,
  };
}

/**
 * Ported from SQL `record_subscription`:
 * v_start := coalesce(p_starts, max(ends_on)+1 where not is_void and ends_on >= today, today)
 */
export function computeSubscriptionStart(
  memberId: string,
  subs: Subscription[],
  explicitStart?: string | null,
  today: string = istToday(),
): string {
  if (explicitStart) return explicitStart;
  const running = subs
    .filter((s) => s.member_id === memberId && !s.is_void && s.ends_on >= today)
    .sort((a, b) => b.ends_on.localeCompare(a.ends_on))[0];
  if (running) {
    return addDaysDateStr(running.ends_on, 1);
  }
  return today;
}

export function computeSubscriptionEnd(startsOn: string, durationDays: number): string {
  return addDaysDateStr(startsOn, durationDays - 1);
}

/**
 * Haversine distance in meters (matches SQL `checkin_via_qr`)
 */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

export function computeDashboard(params: {
  gymId: string;
  members: Member[];
  subscriptions: Subscription[];
  checkins: Checkin[];
  shifts: ShiftRequest[];
  now?: Date;
}): GymDashboardData {
  const now = params.now ?? new Date();
  const today = istToday(now);
  const minus30 = subDaysDateStr(today, 30);
  const ninetyMinAgoMs = now.getTime() - 90 * 60 * 1000;
  const thirtyDaysAgoMs = now.getTime() - 30 * 86400_000;
  const ninetyDaysAgoMs = now.getTime() - 90 * 86400_000;

  const gymMembers = params.members.filter((m) => m.gym_id === params.gymId);
  const gymSubs = params.subscriptions.filter((s) => s.gym_id === params.gymId);
  const gymCheckins = params.checkins.filter((c) => c.gym_id === params.gymId);

  const overviews = gymMembers.map((m) => buildMemberOverview(m, gymSubs, gymCheckins, today));

  const active_members = overviews.filter(
    (o) => o.membership_state === 'active' || o.membership_state === 'expiring',
  ).length;
  const expiring_7d = overviews.filter((o) => o.membership_state === 'expiring').length;
  const expired_30d = overviews.filter(
    (o) =>
      o.membership_state === 'expired' &&
      o.current_ends_on !== null &&
      o.current_ends_on >= minus30,
  ).length;
  const pending = gymMembers.filter((m) => m.state === 'pending').length;
  const new_30d = gymMembers.filter((m) => m.joined_on >= minus30).length;

  const checkins_today = gymCheckins.filter((c) => c.checkin_date === today).length;
  const in_gym_now = gymCheckins.filter(
    (c) => new Date(c.checked_in_at).getTime() > ninetyMinAgoMs,
  ).length;

  const shifted_out_30d = params.shifts.filter(
    (s) =>
      s.from_gym_id === params.gymId &&
      (s.status === 'approved' || s.status === 'completed') &&
      s.decided_at !== null &&
      new Date(s.decided_at).getTime() >= thirtyDaysAgoMs,
  ).length;

  const shifted_in_30d = params.shifts.filter(
    (s) =>
      s.to_gym_id === params.gymId &&
      (s.status === 'approved' || s.status === 'completed') &&
      s.decided_at !== null &&
      new Date(s.decided_at).getTime() >= thirtyDaysAgoMs,
  ).length;

  const removed_30d = gymMembers.filter(
    (m) =>
      m.state === 'removed' &&
      m.removed_at !== null &&
      new Date(m.removed_at).getTime() >= thirtyDaysAgoMs,
  ).length;

  // Retention 30d: members with non-void sub covering (today - 30) who are active & have sub >= today
  const baseIds = new Set(
    gymSubs
      .filter((s) => !s.is_void && s.starts_on <= minus30 && s.ends_on >= minus30)
      .map((s) => s.member_id),
  );
  let retention_30d: number | null = null;
  if (baseIds.size > 0) {
    let kept = 0;
    for (const id of baseIds) {
      const m = gymMembers.find((gm) => gm.id === id);
      if (
        m &&
        m.state === 'active' &&
        gymSubs.some((s) => s.member_id === id && !s.is_void && s.ends_on >= today)
      ) {
        kept++;
      }
    }
    retention_30d = Math.round((1000 * kept) / baseIds.size) / 10;
  }

  // Daily checkins last 30 days (today - 29 to today)
  const countsByDate = new Map<string, number>();
  for (const c of gymCheckins) {
    countsByDate.set(c.checkin_date, (countsByDate.get(c.checkin_date) ?? 0) + 1);
  }
  const daily_checkins: { date: string; count: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = subDaysDateStr(today, i);
    daily_checkins.push({ date: d, count: countsByDate.get(d) ?? 0 });
  }

  // Churn reasons last 90 days
  const reasonMap = new Map<string, number>();
  for (const m of gymMembers) {
    if (
      (m.state === 'removed' || m.state === 'shifted_out') &&
      m.removed_at !== null &&
      new Date(m.removed_at).getTime() >= ninetyDaysAgoMs
    ) {
      const r = m.removed_reason || 'unspecified';
      reasonMap.set(r, (reasonMap.get(r) ?? 0) + 1);
    }
  }
  const churn_reasons = Array.from(reasonMap.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  return {
    active_members,
    expiring_7d,
    expired_30d,
    pending,
    new_30d,
    checkins_today,
    in_gym_now,
    shifted_out_30d,
    shifted_in_30d,
    removed_30d,
    retention_30d,
    daily_checkins,
    churn_reasons,
  };
}

export function computePeakHours(
  gymId: string,
  checkins: Checkin[],
  now: Date = new Date(),
): GymPeakHour[] {
  const cutoff = now.getTime() - 56 * 86400_000;
  const map = new Map<string, number>();

  for (const c of checkins) {
    if (c.gym_id !== gymId) continue;
    if (new Date(c.checked_in_at).getTime() < cutoff) continue;
    const { dow, hour } = toISTHourAndDow(c.checked_in_at);
    const key = `${dow}:${hour}`;
    map.set(key, (map.get(key) ?? 0) + 1);
  }

  const out: GymPeakHour[] = [];
  for (const [key, visits] of map.entries()) {
    const [dow, hour] = key.split(':').map(Number);
    out.push({ dow, hour, visits });
  }
  return out.sort((a, b) => a.dow - b.dow || a.hour - b.hour);
}

export function computeAtRisk(
  gymId: string,
  members: Member[],
  subs: Subscription[],
  checkins: Checkin[],
  daysThreshold = 14,
  now: Date = new Date(),
): GymAtRiskMember[] {
  const today = istToday(now);
  const joinedCutoff = subDaysDateStr(today, daysThreshold);
  const checkinCutoffMs = now.getTime() - daysThreshold * 86400_000;

  const overviews = members
    .filter((m) => m.gym_id === gymId)
    .map((m) => buildMemberOverview(m, subs, checkins, today));

  return overviews
    .filter(
      (o) =>
        (o.membership_state === 'active' || o.membership_state === 'expiring') &&
        o.joined_on < joinedCutoff &&
        (o.last_checkin_at === null || new Date(o.last_checkin_at).getTime() < checkinCutoffMs),
    )
    .map((o) => ({
      member_id: o.id,
      full_name: o.full_name,
      phone: o.phone,
      last_checkin_at: o.last_checkin_at,
      days_since: o.last_checkin_at
        ? diffDaysDateStr(today, istToday(new Date(o.last_checkin_at)))
        : null,
      ends_on: o.current_ends_on,
    }))
    .sort((a, b) => {
      if (a.last_checkin_at === null && b.last_checkin_at === null) return 0;
      if (a.last_checkin_at === null) return -1;
      if (b.last_checkin_at === null) return 1;
      return a.last_checkin_at.localeCompare(b.last_checkin_at);
    });
}

/**
 * Gaps-and-islands streak computation across all gyms (matches SQL `my_stats`)
 */
export function computeMyStats(
  userId: string,
  checkins: Checkin[],
  now: Date = new Date(),
): MyStats {
  const today = istToday(now);
  const yesterday = subDaysDateStr(today, 1);
  const minus29 = subDaysDateStr(today, 29);

  const uniqueDates = Array.from(
    new Set(checkins.filter((c) => c.user_id === userId).map((c) => c.checkin_date)),
  ).sort();

  const total_visits = uniqueDates.length;
  const visits_30d = uniqueDates.filter((d) => d >= minus29).length;

  if (uniqueDates.length === 0) {
    return { total_visits: 0, visits_30d: 0, current_streak: 0, longest_streak: 0 };
  }

  let longest_streak = 1;
  let run = 1;
  const runs: Array<{ end: string; len: number }> = [];

  for (let i = 1; i < uniqueDates.length; i++) {
    const diff = diffDaysDateStr(uniqueDates[i], uniqueDates[i - 1]);
    if (diff === 1) {
      run++;
    } else {
      runs.push({ end: uniqueDates[i - 1], len: run });
      if (run > longest_streak) longest_streak = run;
      run = 1;
    }
  }
  runs.push({ end: uniqueDates[uniqueDates.length - 1], len: run });
  if (run > longest_streak) longest_streak = run;

  const activeRun = runs
    .filter((r) => r.end >= yesterday)
    .sort((a, b) => b.end.localeCompare(a.end))[0];

  return {
    total_visits,
    visits_30d,
    current_streak: activeRun?.len ?? 0,
    longest_streak,
  };
}

export function computePlatformOverview(params: {
  gyms: Gym[];
  members: Member[];
  subscriptions: Subscription[];
  checkins: Checkin[];
  shifts: ShiftRequest[];
  now?: Date;
}): PlatformOverviewGym[] {
  const now = params.now ?? new Date();
  const today = istToday(now);
  const minus29 = subDaysDateStr(today, 29);
  const thirtyDaysAgoMs = now.getTime() - 30 * 86400_000;

  return [...params.gyms]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => {
      const gm = params.members.filter((m) => m.gym_id === g.id);
      const gs = params.subscriptions.filter((s) => s.gym_id === g.id);
      const gc = params.checkins.filter((c) => c.gym_id === g.id);
      const overviews = gm.map((m) => buildMemberOverview(m, gs, gc, today));

      return {
        gym_id: g.id,
        name: g.name,
        city: g.city,
        active_members: overviews.filter(
          (o) => o.membership_state === 'active' || o.membership_state === 'expiring',
        ).length,
        expiring_7d: overviews.filter((o) => o.membership_state === 'expiring').length,
        checkins_today: gc.filter((c) => c.checkin_date === today).length,
        checkins_30d: gc.filter((c) => c.checkin_date >= minus29).length,
        shifted_in_30d: params.shifts.filter(
          (s) =>
            s.to_gym_id === g.id &&
            (s.status === 'approved' || s.status === 'completed') &&
            s.decided_at !== null &&
            new Date(s.decided_at).getTime() >= thirtyDaysAgoMs,
        ).length,
        shifted_out_30d: params.shifts.filter(
          (s) =>
            s.from_gym_id === g.id &&
            (s.status === 'approved' || s.status === 'completed') &&
            s.decided_at !== null &&
            new Date(s.decided_at).getTime() >= thirtyDaysAgoMs,
        ).length,
      };
    });
}
