import { describe, it, expect } from 'vitest';
import {
  formatINR,
  rupeesToPaise,
  paiseToRupees,
  formatPhone,
  computeEndDate,
  computeDefaultStartDate,
  todayISTString,
} from '@/lib/format';
import { computeE1RM } from '@/lib/streaks';
import { computeBadges } from '@/lib/badges';
import { toUserMessage } from '@/lib/errors';
import { sanitizeNextPath } from '@/lib/safe-redirect';
import { waLink } from '@/lib/whatsapp';
import { memberSchema, createGymWizardSchema } from '@/lib/validation/schemas';
import { estimateMifflinStJeor, computeAgeYears } from '@/lib/nutrition';

describe('format.ts', () => {
  it('formats paise to INR with Indian grouping', () => {
    expect(formatINR(120000)).toBe('₹1,200');
    expect(formatINR(1050000)).toBe('₹10,500');
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(12550)).toBe('₹125.50');
  });

  it('converts between rupees and paise accurately', () => {
    expect(rupeesToPaise(1200)).toBe(120000);
    expect(rupeesToPaise('3300')).toBe(330000);
    expect(paiseToRupees(330000)).toBe(3300);
  });

  it('formats 10-digit Indian phone numbers', () => {
    expect(formatPhone('9876543210')).toBe('98765 43210');
    expect(formatPhone(null)).toBe('—');
  });

  it('computes inclusive subscription end date', () => {
    expect(computeEndDate('2026-12-01', 30)).toBe('2026-12-30');
    expect(computeEndDate('2026-01-01', 1)).toBe('2026-01-01');
  });

  it('computes default renewal start date', () => {
    const today = todayISTString();
    expect(computeDefaultStartDate(null)).toBe(today);
    expect(computeDefaultStartDate('2020-01-01')).toBe(today);
    expect(computeDefaultStartDate('2099-12-30')).toBe('2099-12-31');
  });
});

describe('streaks.ts', () => {
  it('computes estimated 1RM using Epley formula', () => {
    expect(computeE1RM(60, 1)).toBe(60);
    expect(computeE1RM(60, 10)).toBe(80);
    expect(computeE1RM(0, 10)).toBe(0);
  });
});

describe('badges.ts', () => {
  it('unlocks badges based on stats and check-ins', () => {
    const badges = computeBadges({
      stats: { total_visits: 55, visits_30d: 14, current_streak: 8, longest_streak: 10 },
      checkins: Array.from({ length: 10 }, (_, i) => ({
        id: String(i),
        gym_id: 'g1',
        member_id: 'm1',
        user_id: 'u1',
        checked_in_at: '2026-12-01T00:30:00.000Z', // 06:00 IST (before 07:00)
        checkin_date: '2026-12-01',
        method: 'qr',
      })),
      hasPr: true,
    });

    const unlockedIds = badges.filter((b) => b.unlocked).map((b) => b.id);
    expect(unlockedIds).toContain('first-checkin');
    expect(unlockedIds).toContain('streak-7');
    expect(unlockedIds).toContain('visits-50');
    expect(unlockedIds).toContain('early-bird');
    expect(unlockedIds).toContain('iron-regular');
    expect(unlockedIds).toContain('first-pr');
    expect(unlockedIds).not.toContain('visits-100');
  });
});

describe('errors.ts', () => {
  it('maps database errors to friendly UX messages', () => {
    expect(toUserMessage({ code: '42501', message: 'forbidden' })).toContain("permission");
    expect(toUserMessage({ message: 'reason_required' })).toContain('reason');
    expect(toUserMessage({ message: 'duplicate key value violates unique constraint "members_gym_phone_uq"' })).toContain('phone already exists');
    expect(toUserMessage({ message: 'shift_one_pending' })).toContain('pending shift');
  });
});

describe('safe-redirect.ts', () => {
  it('allows relative paths and blocks open redirects', () => {
    expect(sanitizeNextPath('/g/ironforge/checkin?k=abc')).toBe('/g/ironforge/checkin?k=abc');
    expect(sanitizeNextPath('https://evil.com', '/app')).toBe('/app');
    expect(sanitizeNextPath('//evil.com', '/app')).toBe('/app');
    expect(sanitizeNextPath('/\\evil.com', '/app')).toBe('/app');
    expect(sanitizeNextPath(null, '/app')).toBe('/app');
  });
});

describe('whatsapp.ts', () => {
  it('builds valid wa.me links with +91 prefix', () => {
    expect(waLink('9876543210', 'Hi Priya!')).toBe('https://wa.me/919876543210?text=Hi%20Priya!');
    expect(waLink('12345', 'Hi')).toBeNull();
  });
});

describe('validation schemas', () => {
  it('validates Indian mobile numbers and gym slugs', () => {
    expect(
      memberSchema.safeParse({ full_name: 'Rohan', phone: '9876543210' }).success,
    ).toBe(true);
    expect(
      memberSchema.safeParse({ full_name: 'Rohan', phone: '1234567890' }).success,
    ).toBe(false);
    expect(
      createGymWizardSchema.safeParse({
        name: 'Apex',
        slug: 'INVALID SLUG',
        city: 'Hyd',
        phone: '9876543210',
        capacity: 50,
        owner_name: 'Owner',
        owner_email: 'o@gym.in',
        plans: [{ name: 'Monthly', duration_days: 30, price_rupees: 1200 }],
      }).success,
    ).toBe(false);
  });
});

describe('nutrition.ts (Mifflin-St Jeor)', () => {
  it('estimates daily calories and macros from profile', () => {
    const res = estimateMifflinStJeor({
      weightKg: 70,
      heightCm: 175,
      ageYears: 25,
      sex: 'male',
      activity: 'moderate',
      goal: 'maintain',
    });
    expect(res.calories).toBe(2590);
    expect(res.protein_g).toBe(126);
    expect(res.water_ml).toBe(2500);
  });

  it('computes bounded age from DOB', () => {
    expect(computeAgeYears(null)).toBe(26);
    expect(computeAgeYears('2000-01-01')).toBeGreaterThanOrEqual(24);
  });
});
