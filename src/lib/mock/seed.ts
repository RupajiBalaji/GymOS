import type {
  Announcement,
  AuditEvent,
  BodyMetric,
  Checkin,
  DietTarget,
  Exercise,
  FoodItem,
  Gym,
  GymOSDatabase,
  GymSecret,
  MealLog,
  Member,
  MockUser,
  PaymentMode,
  Plan,
  Profile,
  ShiftRequest,
  StaffRole,
  Subscription,
  WaterLog,
  WorkoutSession,
  WorkoutSet,
} from '@/types/domain';
import { addDaysDateStr, istToday, subDaysDateStr } from './rules';

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashDemoPassword(password: string): string {
  // Deterministic salted FNV-1a demo hash (never stores plaintext in localStorage/exports)
  const input = `gymos-salt-v1:${password}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `demo_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function makeUuid(rng: () => number): string {
  const hex = () => Math.floor(rng() * 16).toString(16);
  const seg = (n: number) => Array.from({ length: n }, hex).join('');
  return `${seg(8)}-${seg(4)}-4${seg(3)}-a${seg(3)}-${seg(12)}`;
}

const FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Sai', 'Reyansh', 'Krishna', 'Ishaan', 'Rohan', 'Karthik',
  'Ananya', 'Diya', 'Meera', 'Priya', 'Sneha', 'Kavya', 'Nisha', 'Pooja', 'Riya', 'Lakshmi',
  'Harsha', 'Varun', 'Tarun', 'Naveen', 'Suresh', 'Ramesh', 'Deepak', 'Manoj', 'Srinivas', 'Vamsi',
];

const LAST_NAMES = [
  'Reddy', 'Sharma', 'Kumar', 'Rao', 'Naidu', 'Patel', 'Singh', 'Gupta', 'Iyer', 'Nair',
  'Chowdary', 'Verma', 'Joshi', 'Mehta', 'Das', 'Yadav', 'Varma', 'Prasad', 'Raju', 'Goud',
];

const GYM_SPECS = [
  {
    short: 'ironforge',
    slug: 'ironforge-kukatpally',
    name: 'IronForge Fitness',
    city: 'Hyderabad',
    address: 'KPHB Colony, Kukatpally',
    phone: '9000000001',
    lat: 17.4948,
    lng: 78.3996,
    capacity: 90,
  },
  {
    short: 'pulse',
    slug: 'pulse-arena-madhapur',
    name: 'Pulse Arena',
    city: 'Hyderabad',
    address: 'Madhapur Main Road',
    phone: '9000000002',
    lat: 17.4483,
    lng: 78.3915,
    capacity: 120,
  },
  {
    short: 'titan',
    slug: 'titan-gachibowli',
    name: 'Titan Strength Club',
    city: 'Hyderabad',
    address: 'Gachibowli, Near DLF',
    phone: '9000000003',
    lat: 17.4401,
    lng: 78.3489,
    capacity: 100,
  },
  {
    short: 'zenith',
    slug: 'zenith-banjara',
    name: 'Zenith Fitness Hub',
    city: 'Hyderabad',
    address: 'Road No. 12, Banjara Hills',
    phone: '9000000004',
    lat: 17.4126,
    lng: 78.4482,
    capacity: 70,
  },
  {
    short: 'atlas',
    slug: 'atlas-kondapur',
    name: 'Atlas Gym',
    city: 'Hyderabad',
    address: 'Kondapur Junction',
    phone: '9000000005',
    lat: 17.4600,
    lng: 78.3640,
    capacity: 80,
  },
];

const EXERCISE_CATALOG: Array<[string, string]> = [
  ['Barbell Bench Press', 'Chest'],
  ['Incline Dumbbell Press', 'Chest'],
  ['Push-up', 'Chest'],
  ['Cable Fly', 'Chest'],
  ['Chest Dip', 'Chest'],
  ['Pec Deck', 'Chest'],
  ['Deadlift', 'Back'],
  ['Pull-up', 'Back'],
  ['Lat Pulldown', 'Back'],
  ['Barbell Row', 'Back'],
  ['Seated Cable Row', 'Back'],
  ['Single-arm Dumbbell Row', 'Back'],
  ['Back Squat', 'Legs'],
  ['Leg Press', 'Legs'],
  ['Romanian Deadlift', 'Legs'],
  ['Walking Lunge', 'Legs'],
  ['Leg Extension', 'Legs'],
  ['Leg Curl', 'Legs'],
  ['Calf Raise', 'Legs'],
  ['Overhead Press', 'Shoulders'],
  ['Lateral Raise', 'Shoulders'],
  ['Front Raise', 'Shoulders'],
  ['Rear Delt Fly', 'Shoulders'],
  ['Arnold Press', 'Shoulders'],
  ['Shrug', 'Shoulders'],
  ['Barbell Curl', 'Arms'],
  ['Hammer Curl', 'Arms'],
  ['Preacher Curl', 'Arms'],
  ['Triceps Pushdown', 'Arms'],
  ['Skull Crusher', 'Arms'],
  ['Overhead Triceps Extension', 'Arms'],
  ['Plank', 'Core'],
  ['Crunch', 'Core'],
  ['Hanging Leg Raise', 'Core'],
  ['Russian Twist', 'Core'],
  ['Treadmill Run', 'Cardio'],
  ['Cycling', 'Cardio'],
  ['Rowing Machine', 'Cardio'],
  ['Skipping Rope', 'Cardio'],
  ['Battle Ropes', 'Cardio'],
];

const FOOD_CATALOG: Array<[string, string, number, number, number, number]> = [
  ['Roti / Chapati', '1 medium', 104, 3.0, 18.0, 3.0],
  ['Steamed rice', '1 cup (160 g)', 205, 4.2, 45.0, 0.4],
  ['Dal (cooked)', '1 katori (150 ml)', 120, 7.0, 18.0, 2.0],
  ['Rajma curry', '1 katori (150 ml)', 170, 8.0, 25.0, 4.0],
  ['Chole curry', '1 katori (150 ml)', 200, 9.0, 28.0, 6.0],
  ['Paneer', '100 g', 265, 18.0, 1.2, 20.0],
  ['Egg, boiled', '1 large', 78, 6.3, 0.6, 5.3],
  ['Egg white, boiled', '1 large', 17, 3.6, 0.2, 0.1],
  ['Chicken breast, cooked', '100 g', 165, 31.0, 0.0, 3.6],
  ['Chicken curry', '1 katori (150 g)', 220, 18.0, 6.0, 14.0],
  ['Chicken biryani', '1 plate (300 g)', 490, 22.0, 60.0, 18.0],
  ['Fish curry', '1 katori (150 g)', 190, 20.0, 5.0, 10.0],
  ['Idli', '1 piece', 58, 2.0, 12.0, 0.4],
  ['Plain dosa', '1 piece', 135, 3.7, 21.0, 4.0],
  ['Sambar', '1 katori (150 ml)', 90, 4.0, 14.0, 2.0],
  ['Upma', '1 cup', 190, 4.5, 30.0, 6.0],
  ['Poha', '1 cup', 180, 3.5, 34.0, 4.0],
  ['Oats, dry', '40 g', 150, 5.0, 27.0, 2.6],
  ['Milk, toned', '1 glass (250 ml)', 150, 8.0, 12.0, 8.0],
  ['Curd / Dahi', '1 cup (150 g)', 90, 5.0, 7.0, 5.0],
  ['Buttermilk', '1 glass (250 ml)', 40, 2.0, 5.0, 1.0],
  ['Whey protein', '1 scoop (30 g)', 120, 24.0, 3.0, 1.5],
  ['Peanut butter', '1 tbsp', 94, 4.0, 3.0, 8.0],
  ['Almonds', '10 pieces', 70, 2.5, 2.5, 6.0],
  ['Banana', '1 medium', 105, 1.3, 27.0, 0.4],
  ['Apple', '1 medium', 95, 0.5, 25.0, 0.3],
  ['Brown bread', '1 slice', 70, 3.0, 12.0, 1.0],
  ['Sprouts salad', '1 cup', 110, 8.0, 18.0, 1.0],
  ['Sweet potato, boiled', '100 g', 90, 2.0, 21.0, 0.1],
  ['Cooking oil / ghee', '1 tsp', 40, 0.0, 0.0, 4.5],
];

function istTimestamp(dateStr: string, hour: number, minute: number): string {
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return new Date(`${dateStr}T${hh}:${mm}:00+05:30`).toISOString();
}

export function createSeedDatabase(now: Date = new Date()): GymOSDatabase {
  const rng = mulberry32(20261203);
  const today = istToday(now);
  const demoPwHash = hashDemoPassword('Demo@12345');

  const users: MockUser[] = [];
  const profiles: Profile[] = [];
  const staff_roles: StaffRole[] = [];
  const gyms: Gym[] = [];
  const gym_secrets: GymSecret[] = [];
  const plans: Plan[] = [];
  const members: Member[] = [];
  const subscriptions: Subscription[] = [];
  const checkins: Checkin[] = [];
  const shift_requests: ShiftRequest[] = [];
  const announcements: Announcement[] = [];
  const audit_events: AuditEvent[] = [];
  const workout_sessions: WorkoutSession[] = [];
  const workout_sets: WorkoutSet[] = [];
  const meal_logs: MealLog[] = [];
  const diet_targets: DietTarget[] = [];
  const water_logs: WaterLog[] = [];
  const body_metrics: BodyMetric[] = [];

  let nextAuditId = 1;
  const pushAudit = (
    gymId: string | null,
    actorId: string | null,
    actorName: string,
    action: string,
    entity: string,
    entityId: string | null,
    meta: Record<string, unknown> = {},
    createdAt?: string,
  ) => {
    audit_events.push({
      id: nextAuditId++,
      gym_id: gymId,
      actor_id: actorId,
      action,
      entity,
      entity_id: entityId,
      meta: { ...meta, actor_name: actorName },
      created_at: createdAt ?? now.toISOString(),
    });
  };

  const addUser = (email: string, fullName: string, phone: string | null = null): string => {
    const id = makeUuid(rng);
    users.push({
      id,
      email,
      password_hash: demoPwHash,
      must_change_password: false,
      created_at: now.toISOString(),
    });
    profiles.push({
      id,
      full_name: fullName,
      phone,
      avatar_url: null,
      dob: '1997-06-15',
      gender: 'male',
      height_cm: 173,
      goal: 'Strength & lean muscle',
      created_at: now.toISOString(),
    });
    return id;
  };

  // 1. Platform Admin
  const adminId = addUser('admin@gymos.test', 'Balaji (Admin)', '9000000000');
  staff_roles.push({
    id: makeUuid(rng),
    user_id: adminId,
    gym_id: null,
    role: 'platform_admin',
    created_at: now.toISOString(),
  });

  // 2. Catalogs
  const exercises: Exercise[] = EXERCISE_CATALOG.map(([name, muscle_group]) => ({
    id: makeUuid(rng),
    name,
    muscle_group,
    is_global: true,
    created_by: null,
  }));

  const food_items: FoodItem[] = FOOD_CATALOG.map(
    ([name, serving_desc, calories, protein_g, carbs_g, fat_g]) => ({
      id: makeUuid(rng),
      name,
      serving_desc,
      calories,
      protein_g,
      carbs_g,
      fat_g,
      is_global: true,
      created_by: null,
    }),
  );

  // 3. Gyms, plans, staff, members, subscriptions, checkins
  const ownerIdsByGym = new Map<string, string>();
  const deskIdsByGym = new Map<string, string>();

  GYM_SPECS.forEach((spec, gi) => {
    const gymId = makeUuid(rng);
    gyms.push({
      id: gymId,
      slug: spec.slug,
      name: spec.name,
      city: spec.city,
      address: spec.address,
      phone: spec.phone,
      lat: spec.lat,
      lng: spec.lng,
      geofence_enforced: false,
      geofence_radius_m: 200,
      capacity: spec.capacity,
      is_active: true,
      created_at: now.toISOString(),
    });

    gym_secrets.push({
      gym_id: gymId,
      checkin_key: `${spec.short}key2026demo01`,
      rotated_at: now.toISOString(),
    });

    const ownerId = addUser(`owner.${spec.short}@gymos.test`, `${spec.name} Owner`);
    const deskId = addUser(`desk.${spec.short}@gymos.test`, `${spec.name} Desk`);
    ownerIdsByGym.set(gymId, ownerId);
    deskIdsByGym.set(gymId, deskId);

    staff_roles.push(
      { id: makeUuid(rng), user_id: ownerId, gym_id: gymId, role: 'gym_owner', created_at: now.toISOString() },
      { id: makeUuid(rng), user_id: deskId, gym_id: gymId, role: 'gym_desk', created_at: now.toISOString() },
    );

    const gymPlans: Plan[] = [
      { id: makeUuid(rng), gym_id: gymId, name: 'Monthly', duration_days: 30, price_paise: 120000, is_active: true, created_at: now.toISOString() },
      { id: makeUuid(rng), gym_id: gymId, name: 'Quarterly', duration_days: 90, price_paise: 330000, is_active: true, created_at: now.toISOString() },
      { id: makeUuid(rng), gym_id: gymId, name: 'Half-yearly', duration_days: 180, price_paise: 600000, is_active: true, created_at: now.toISOString() },
      { id: makeUuid(rng), gym_id: gymId, name: 'Annual', duration_days: 365, price_paise: 1050000, is_active: true, created_at: now.toISOString() },
    ];
    plans.push(...gymPlans);

    // Announcements
    announcements.push(
      {
        id: makeUuid(rng),
        gym_id: gymId,
        title: 'Sunday Open Floor: 6 AM – 1 PM',
        body: 'Extended morning hours this weekend. Keep towels handy on the benches!',
        created_by: ownerId,
        created_at: new Date(now.getTime() - 2 * 86400_000).toISOString(),
      },
      {
        id: makeUuid(rng),
        gym_id: gymId,
        title: 'New Squat Racks Installed',
        body: 'Two calibrated power racks are now live in Zone B.',
        created_by: ownerId,
        created_at: new Date(now.getTime() - 6 * 86400_000).toISOString(),
      },
    );

    // 50 members per gym
    const modes: PaymentMode[] = ['cash', 'upi', 'upi', 'card'];
    const gymMembers: Member[] = [];

    for (let i = 1; i <= 50; i++) {
      const first = FIRST_NAMES[(i * 7 + gi) % FIRST_NAMES.length];
      const last = LAST_NAMES[(i * 11 + gi * 3) % LAST_NAMES.length];
      const phone = `9${String(((gi + 1) * 100000000 + i * 1234567) % 1000000000).padStart(9, '0')}`;
      const joinedDaysAgo = 15 + ((i * 13 + gi * 5) % 140);
      const joinedOn = subDaysDateStr(today, joinedDaysAgo);

      const mId = makeUuid(rng);
      const member: Member = {
        id: mId,
        gym_id: gymId,
        user_id: null,
        full_name: `${first} ${last}`,
        phone,
        email: `demo.member${gi + 1}.${i}@example.com`,
        emergency_contact: null,
        notes: null,
        state: 'active',
        joined_on: joinedOn,
        removed_at: null,
        removed_reason: null,
        created_by: deskId,
        created_at: istTimestamp(joinedOn, 9, 0),
      };
      gymMembers.push(member);
      members.push(member);

      // First subscription
      const p1 = gymPlans[i % 3];
      const end1 = addDaysDateStr(joinedOn, p1.duration_days - 1);
      subscriptions.push({
        id: makeUuid(rng),
        gym_id: gymId,
        member_id: mId,
        plan_id: p1.id,
        plan_name: p1.name,
        amount_paise: p1.price_paise,
        starts_on: joinedOn,
        ends_on: end1,
        payment_mode: modes[(i + gi) % modes.length],
        note: null,
        recorded_by: deskId,
        recorded_at: istTimestamp(joinedOn, 9, 15),
        is_void: false,
        voided_by: null,
        voided_at: null,
        void_reason: null,
      });

      // Renewal if ended (~78% renew; keep a few expiring & a few expired)
      if (end1 < today && i % 5 !== 0) {
        const renewStart = addDaysDateStr(end1, 1);
        const p2 = i % 7 === 0 ? gymPlans[0] : gymPlans[1];
        const end2 = addDaysDateStr(renewStart, p2.duration_days - 1);
        subscriptions.push({
          id: makeUuid(rng),
          gym_id: gymId,
          member_id: mId,
          plan_id: p2.id,
          plan_name: p2.name,
          amount_paise: p2.price_paise,
          starts_on: renewStart,
          ends_on: end2,
          payment_mode: 'upi',
          note: 'Renewal',
          recorded_by: deskId,
          recorded_at: istTimestamp(renewStart, 10, 0),
          is_void: false,
          voided_by: null,
          voided_at: null,
          void_reason: null,
        });
      }
    }

    // Force 4 members in each gym to be expiring within 1..6 days so Renewals Due is always rich
    for (let k = 0; k < 4; k++) {
      const m = gymMembers[10 + k];
      const endsTarget = addDaysDateStr(today, k + 1);
      const startTarget = subDaysDateStr(endsTarget, 29);
      // Replace their subscriptions with a crisp expiring one
      for (let sIdx = subscriptions.length - 1; sIdx >= 0; sIdx--) {
        if (subscriptions[sIdx].member_id === m.id) subscriptions.splice(sIdx, 1);
      }
      subscriptions.push({
        id: makeUuid(rng),
        gym_id: gymId,
        member_id: m.id,
        plan_id: gymPlans[0].id,
        plan_name: 'Monthly',
        amount_paise: 120000,
        starts_on: startTarget,
        ends_on: endsTarget,
        payment_mode: 'upi',
        note: null,
        recorded_by: deskId,
        recorded_at: istTimestamp(startTarget, 11, 0),
        is_void: false,
        voided_by: null,
        voided_at: null,
        void_reason: null,
      });
    }

    // Removed members (3 per gym with reasons)
    const reasons = ['Relocated', 'Cost', 'Injury'];
    for (let r = 0; r < 3; r++) {
      const rm = gymMembers[gymMembers.length - 1 - r];
      rm.state = 'removed';
      rm.removed_at = new Date(now.getTime() - (r + 3) * 86400_000).toISOString();
      rm.removed_reason = reasons[r];
      pushAudit(gymId, deskId, `${spec.name} Desk`, 'member.removed', 'member', rm.id, {
        reason: reasons[r],
      });
    }

    // 45 days of historical check-ins with morning & evening peaks
    for (let dayOffset = 44; dayOffset >= 1; dayOffset--) {
      const dStr = subDaysDateStr(today, dayOffset);
      for (const m of gymMembers) {
        if (m.state !== 'active' || m.joined_on > dStr) continue;
        // Per-member habit (~35-65% daily probability, slightly lower on Sundays)
        const habit = 0.35 + ((m.full_name.length % 5) * 0.06);
        if (rng() > habit) continue;
        const isMorning = rng() < 0.45;
        const hour = isMorning ? 6 + Math.floor(rng() * 3) : 17 + Math.floor(rng() * 4);
        const minute = Math.floor(rng() * 60);
        checkins.push({
          id: makeUuid(rng),
          gym_id: gymId,
          member_id: m.id,
          user_id: null,
          checked_in_at: istTimestamp(dStr, hour, minute),
          checkin_date: dStr,
          method: rng() < 0.85 ? 'qr' : 'desk',
        });
      }
    }

    // Today's check-ins (~40% of active members, many within last 90 min so crowd & feed look alive)
    for (let idx = 0; idx < gymMembers.length; idx++) {
      const m = gymMembers[idx];
      if (m.state !== 'active') continue;
      if (idx % 5 >= 2) continue; // 40%
      const minsAgo = idx < 18 ? 5 + Math.floor(rng() * 80) : 95 + Math.floor(rng() * 120);
      const ts = new Date(now.getTime() - minsAgo * 60_000).toISOString();
      checkins.push({
        id: makeUuid(rng),
        gym_id: gymId,
        member_id: m.id,
        user_id: null,
        checked_in_at: ts,
        checkin_date: today,
        method: rng() < 0.88 ? 'qr' : 'desk',
      });
    }
  });

  // 4. Special Demo Members + Linked Accounts (member1, member2, member3, expired, pending)
  const demoMemberConfigs = [
    {
      email: 'member1@gymos.test',
      name: 'Priya Sharma',
      phone: '9876543210',
      gymIdx: 0, // IronForge
    },
    {
      email: 'member2@gymos.test',
      name: 'Rohan Verma',
      phone: '9876543211',
      gymIdx: 1, // Pulse Arena
    },
    {
      email: 'member3@gymos.test',
      name: 'Arjun Reddy',
      phone: '9876543212',
      gymIdx: 2, // Titan
    },
  ];

  demoMemberConfigs.forEach((cfg) => {
    const gym = gyms[cfg.gymIdx];
    const deskId = deskIdsByGym.get(gym.id)!;
    const quarterly = plans.find((p) => p.gym_id === gym.id && p.name === 'Quarterly')!;
    const userId = addUser(cfg.email, cfg.name, cfg.phone);
    const memberId = makeUuid(rng);
    const startStr = subDaysDateStr(today, 30);
    const endStr = addDaysDateStr(startStr, quarterly.duration_days - 1);

    members.push({
      id: memberId,
      gym_id: gym.id,
      user_id: userId,
      full_name: cfg.name,
      phone: cfg.phone,
      email: cfg.email,
      emergency_contact: '9876500000',
      notes: 'Demo member account',
      state: 'active',
      joined_on: startStr,
      removed_at: null,
      removed_reason: null,
      created_by: deskId,
      created_at: istTimestamp(startStr, 8, 30),
    });

    subscriptions.push({
      id: makeUuid(rng),
      gym_id: gym.id,
      member_id: memberId,
      plan_id: quarterly.id,
      plan_name: quarterly.name,
      amount_paise: quarterly.price_paise,
      starts_on: startStr,
      ends_on: endStr,
      payment_mode: 'upi',
      note: 'Demo active plan',
      recorded_by: deskId,
      recorded_at: istTimestamp(startStr, 8, 35),
      is_void: false,
      voided_by: null,
      voided_at: null,
      void_reason: null,
    });

    // 12-day streak ending YESTERDAY (so scanning today extends it to 13!)
    for (let d = 12; d >= 1; d--) {
      const cDate = subDaysDateStr(today, d);
      checkins.push({
        id: makeUuid(rng),
        gym_id: gym.id,
        member_id: memberId,
        user_id: userId,
        checked_in_at: istTimestamp(cDate, 7, 15),
        checkin_date: cDate,
        method: 'qr',
      });
    }

    // 10 realistic workout sessions over 25 days with progressive overload
    for (let w = 0; w < 8; w++) {
      const wDate = subDaysDateStr(today, w * 3 + 1);
      const wsId = makeUuid(rng);
      const isPush = w % 2 === 0;
      workout_sessions.push({
        id: wsId,
        user_id: userId,
        gym_id: gym.id,
        performed_on: wDate,
        title: isPush ? 'Push Day' : 'Pull & Legs',
        muscle_groups: isPush ? ['Chest', 'Shoulders', 'Arms'] : ['Back', 'Legs'],
        duration_min: 50 + (w % 3) * 5,
        notes: 'Solid session, progressive overload.',
        created_at: istTimestamp(wDate, 8, 15),
      });

      const ex1 = isPush ? exercises[0] : exercises[6];
      const ex2 = isPush ? exercises[19] : exercises[12];
      const baseW = isPush ? 50 + (7 - w) * 2.5 : 80 + (7 - w) * 2.5;
      workout_sets.push(
        { id: makeUuid(rng), user_id: userId, session_id: wsId, exercise_id: ex1.id, exercise_name: ex1.name, set_no: 1, reps: 10, weight_kg: baseW - 10 },
        { id: makeUuid(rng), user_id: userId, session_id: wsId, exercise_id: ex1.id, exercise_name: ex1.name, set_no: 2, reps: 8, weight_kg: baseW },
        { id: makeUuid(rng), user_id: userId, session_id: wsId, exercise_id: ex2.id, exercise_name: ex2.name, set_no: 1, reps: 10, weight_kg: 35 },
      );
    }

    // Diet target + water + body metrics + 7 days of meals
    diet_targets.push({
      user_id: userId,
      calories: 2300,
      protein_g: 140,
      carbs_g: 250,
      fat_g: 70,
      water_ml: 3000,
    });

    water_logs.push({ user_id: userId, logged_on: today, ml: 1500 });

    for (let m = 0; m < 6; m++) {
      const mDate = subDaysDateStr(today, m * 4);
      body_metrics.push({
        id: makeUuid(rng),
        user_id: userId,
        measured_on: mDate,
        weight_kg: Number((75.4 - (5 - m) * 0.3).toFixed(1)),
        body_fat_pct: Number((18.5 - (5 - m) * 0.2).toFixed(1)),
      });
    }

    for (let d = 0; d < 7; d++) {
      const mDate = subDaysDateStr(today, d);
      const oats = food_items[17];
      const chicken = food_items[8];
      const rice = food_items[1];
      const whey = food_items[21];
      meal_logs.push(
        {
          id: makeUuid(rng),
          user_id: userId,
          logged_on: mDate,
          meal_type: 'breakfast',
          food_item_id: oats.id,
          name: oats.name,
          qty: 1.5,
          calories: oats.calories * 1.5,
          protein_g: oats.protein_g * 1.5,
          carbs_g: oats.carbs_g * 1.5,
          fat_g: oats.fat_g * 1.5,
          created_at: istTimestamp(mDate, 8, 30),
        },
        {
          id: makeUuid(rng),
          user_id: userId,
          logged_on: mDate,
          meal_type: 'lunch',
          food_item_id: chicken.id,
          name: chicken.name,
          qty: 1.5,
          calories: chicken.calories * 1.5,
          protein_g: chicken.protein_g * 1.5,
          carbs_g: chicken.carbs_g * 1.5,
          fat_g: chicken.fat_g * 1.5,
          created_at: istTimestamp(mDate, 13, 30),
        },
        {
          id: makeUuid(rng),
          user_id: userId,
          logged_on: mDate,
          meal_type: 'lunch',
          food_item_id: rice.id,
          name: rice.name,
          qty: 1,
          calories: rice.calories,
          protein_g: rice.protein_g,
          carbs_g: rice.carbs_g,
          fat_g: rice.fat_g,
          created_at: istTimestamp(mDate, 13, 35),
        },
        {
          id: makeUuid(rng),
          user_id: userId,
          logged_on: mDate,
          meal_type: 'snack',
          food_item_id: whey.id,
          name: whey.name,
          qty: 1,
          calories: whey.calories,
          protein_g: whey.protein_g,
          carbs_g: whey.carbs_g,
          fat_g: whey.fat_g,
          created_at: istTimestamp(mDate, 18, 0),
        },
      );
    }
  });

  // Expired demo member & Pending Activation demo member at IronForge
  const ironforge = gyms[0];
  const ironDesk = deskIdsByGym.get(ironforge.id)!;
  const expiredUid = addUser('expired.ironforge@gymos.test', 'Vikram (Expired)', '9876543298');
  const expiredMid = makeUuid(rng);
  const expStart = subDaysDateStr(today, 45);
  const expEnd = subDaysDateStr(today, 16);
  members.push({
    id: expiredMid,
    gym_id: ironforge.id,
    user_id: expiredUid,
    full_name: 'Vikram (Expired)',
    phone: '9876543298',
    email: 'expired.ironforge@gymos.test',
    emergency_contact: null,
    notes: 'Demo expired member',
    state: 'active',
    joined_on: expStart,
    removed_at: null,
    removed_reason: null,
    created_by: ironDesk,
    created_at: istTimestamp(expStart, 10, 0),
  });
  subscriptions.push({
    id: makeUuid(rng),
    gym_id: ironforge.id,
    member_id: expiredMid,
    plan_id: plans.find((p) => p.gym_id === ironforge.id && p.name === 'Monthly')!.id,
    plan_name: 'Monthly',
    amount_paise: 120000,
    starts_on: expStart,
    ends_on: expEnd,
    payment_mode: 'cash',
    note: null,
    recorded_by: ironDesk,
    recorded_at: istTimestamp(expStart, 10, 5),
    is_void: false,
    voided_by: null,
    voided_at: null,
    void_reason: null,
  });

  const pendingUid = addUser('pending.ironforge@gymos.test', 'Neha (Pending)', '9876543299');
  const pendingMid = makeUuid(rng);
  members.push({
    id: pendingMid,
    gym_id: ironforge.id,
    user_id: pendingUid,
    full_name: 'Neha (Pending)',
    phone: '9876543299',
    email: 'pending.ironforge@gymos.test',
    emergency_contact: null,
    notes: 'Shifted from Pulse Arena (awaiting activation)',
    state: 'pending',
    joined_on: today,
    removed_at: null,
    removed_reason: null,
    created_by: ironDesk,
    created_at: now.toISOString(),
  });

  // 2 pending shift requests at IronForge & Pulse Arena so /shifts inbox has real items
  const ironMember = members.find((m) => m.gym_id === ironforge.id && m.state === 'active' && !m.user_id)!;
  shift_requests.push({
    id: makeUuid(rng),
    user_id: null,
    from_member_id: ironMember.id,
    from_gym_id: ironforge.id,
    to_gym_id: gyms[1].id,
    new_member_id: null,
    status: 'pending',
    reason: 'Relocating closer to Madhapur office',
    decision_note: null,
    decided_by: null,
    decided_at: null,
    created_at: new Date(now.getTime() - 4 * 3600_000).toISOString(),
  });

  const pulseMember = members.find((m) => m.gym_id === gyms[1].id && m.state === 'active' && !m.user_id)!;
  shift_requests.push({
    id: makeUuid(rng),
    user_id: null,
    from_member_id: pulseMember.id,
    from_gym_id: gyms[1].id,
    to_gym_id: gyms[2].id,
    new_member_id: null,
    status: 'pending',
    reason: 'Want powerlifting competition racks',
    decision_note: null,
    decided_by: null,
    decided_at: null,
    created_at: new Date(now.getTime() - 12 * 3600_000).toISOString(),
  });

  return {
    version: 1,
    seeded_on: today,
    user_modified: false,
    next_audit_id: nextAuditId,
    users,
    profiles,
    staff_roles,
    gyms,
    gym_secrets,
    plans,
    members,
    subscriptions,
    checkins,
    shift_requests,
    announcements,
    audit_events,
    exercises,
    workout_sessions,
    workout_sets,
    food_items,
    meal_logs,
    diet_targets,
    water_logs,
    body_metrics,
  };
}
