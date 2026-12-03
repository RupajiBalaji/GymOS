import { describe, it, expect, beforeEach } from 'vitest';
import {
  deriveMembershipState,
  computeSubscriptionStart,
  computeSubscriptionEnd,
  haversineMeters,
  computeMyStats,
  addDaysDateStr,
  subDaysDateStr,
  istToday,
} from '@/lib/mock/rules';
import { resetDemoDb, getDb } from '@/lib/mock/db';
import { mockSignInAsEmail } from '@/lib/mock/auth';
import { gymDashboard, listWorkouts, checkinViaQr } from '@/lib/mock/api';
import type { Checkin, Member, Subscription } from '@/types/domain';

describe('mock/rules.ts', () => {
  const today = istToday();

  const baseMember: Member = {
    id: 'm1',
    gym_id: 'g1',
    user_id: 'u1',
    full_name: 'Test Member',
    phone: '9876543210',
    email: 't@gym.test',
    emergency_contact: null,
    notes: null,
    state: 'active',
    joined_on: subDaysDateStr(today, 30),
    removed_at: null,
    removed_reason: null,
    created_by: null,
    created_at: new Date().toISOString(),
  };

  const makeSub = (starts_on: string, ends_on: string, is_void = false): Subscription => ({
    id: 's1',
    gym_id: 'g1',
    member_id: 'm1',
    plan_id: 'p1',
    plan_name: 'Monthly',
    amount_paise: 120000,
    starts_on,
    ends_on,
    payment_mode: 'upi',
    note: null,
    recorded_by: null,
    recorded_at: new Date().toISOString(),
    is_void,
    voided_by: null,
    voided_at: null,
    void_reason: null,
  });

  it('derives all 7 membership states accurately', () => {
    expect(deriveMembershipState({ ...baseMember, state: 'removed' }, [], today).membership_state).toBe('removed');
    expect(deriveMembershipState({ ...baseMember, state: 'shifted_out' }, [], today).membership_state).toBe('shifted_out');
    expect(deriveMembershipState({ ...baseMember, state: 'pending' }, [], today).membership_state).toBe('pending');
    expect(deriveMembershipState(baseMember, [], today).membership_state).toBe('no_plan');
    expect(deriveMembershipState(baseMember, [makeSub(subDaysDateStr(today, 30), subDaysDateStr(today, 1))], today).membership_state).toBe('expired');
    expect(deriveMembershipState(baseMember, [makeSub(today, addDaysDateStr(today, 5))], today).membership_state).toBe('expiring');
    expect(deriveMembershipState(baseMember, [makeSub(today, addDaysDateStr(today, 20))], today).membership_state).toBe('active');
  });

  it('computes renewal start date after running subscription', () => {
    const end = addDaysDateStr(today, 10);
    const nextStart = computeSubscriptionStart('m1', [makeSub(today, end)], null, today);
    expect(nextStart).toBe(addDaysDateStr(end, 1));
    expect(computeSubscriptionEnd(today, 30)).toBe(addDaysDateStr(today, 29));
  });

  it('computes haversine distance accurately', () => {
    expect(haversineMeters(17.4948, 78.3996, 17.4948, 78.3996)).toBe(0);
    expect(haversineMeters(17.4948, 78.3996, 17.5048, 78.3996)).toBeGreaterThan(1000);
  });

  it('computes gaps-and-islands streaks across gyms', () => {
    const checkins: Checkin[] = [0, 1, 2, 5, 6].map((d, idx) => ({
      id: `c${idx}`,
      gym_id: idx % 2 === 0 ? 'g1' : 'g2',
      member_id: 'm1',
      user_id: 'u1',
      checkin_date: subDaysDateStr(today, d),
      checked_in_at: new Date().toISOString(),
      method: 'qr',
    }));
    const stats = computeMyStats('u1', checkins);
    expect(stats.total_visits).toBe(5);
    expect(stats.current_streak).toBe(3);
    expect(stats.longest_streak).toBe(3);
  });
});

describe('mock/api.ts permissions & QR flow', () => {
  beforeEach(() => {
    resetDemoDb();
  });

  it('blocks owner of gym A from reading gym B dashboard', async () => {
    const db = getDb();
    const pulseGym = db.gyms[1];
    mockSignInAsEmail('owner.ironforge@gymos.test');
    await expect(gymDashboard(pulseGym.id)).rejects.toThrow('forbidden');
  });

  it('blocks staff from reading another user workouts', async () => {
    const db = getDb();
    const member1 = db.users.find((u) => u.email === 'member1@gymos.test')!;
    mockSignInAsEmail('owner.ironforge@gymos.test');
    await expect(listWorkouts(member1.id)).rejects.toThrow('forbidden');
  });

  it('runs QR check-in ok -> already and bad_key', async () => {
    const db = getDb();
    const ironforge = db.gyms[0];
    const key = db.gym_secrets.find((s) => s.gym_id === ironforge.id)!.checkin_key;
    mockSignInAsEmail('member1@gymos.test');

    const first = await checkinViaQr({ slug: ironforge.slug, key });
    expect(first.result.status).toBe('ok');

    const second = await checkinViaQr({ slug: ironforge.slug, key });
    expect(second.result.status).toBe('already');

    const bad = await checkinViaQr({ slug: ironforge.slug, key: 'wrong' });
    expect(bad.result.status).toBe('bad_key');
  });
});
