import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const force = process.argv.includes('--force');
if (process.env.NODE_ENV === 'production' && !force) {
  console.error('Refusing to run seed:users in production without --force');
  process.exit(1);
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_PASSWORD = 'Demo@12345';

const GYM_SHORT_MAP: Record<string, string> = {
  ironforge: 'ironforge-kukatpally',
  pulse: 'pulse-arena-madhapur',
  titan: 'titan-gachibowli',
  zenith: 'zenith-banjara',
  atlas: 'atlas-kondapur',
};

async function ensureAuthUser(email: string, fullName: string): Promise<string> {
  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) throw listErr;

  const existing = listData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (existing) return existing.id;

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) throw error ?? new Error(`Failed to create user ${email}`);
  return data.user.id;
}

async function main() {
  const credentials: Array<{ email: string; role: string; gym: string; password: string }> = [];

  // 1. Platform Admin
  const adminEmail = 'admin@gymos.test';
  const adminId = await ensureAuthUser(adminEmail, 'Balaji (Admin)');
  const { data: existingAdmin } = await supabase
    .from('staff_roles')
    .select('id')
    .eq('user_id', adminId)
    .eq('role', 'platform_admin')
    .maybeSingle();
  if (!existingAdmin) {
    await supabase.from('staff_roles').insert({
      user_id: adminId,
      gym_id: null,
      role: 'platform_admin',
    });
  }
  credentials.push({ email: adminEmail, role: 'platform_admin', gym: 'All', password: DEMO_PASSWORD });

  // 2. Gyms & Staff
  const { data: gyms, error: gymsErr } = await supabase.from('gyms').select('id, slug, name');
  if (gymsErr) throw gymsErr;

  for (const [short, slug] of Object.entries(GYM_SHORT_MAP)) {
    const gym = gyms?.find((g) => g.slug === slug);
    if (!gym) continue;

    const ownerEmail = `owner.${short}@gymos.test`;
    const ownerId = await ensureAuthUser(ownerEmail, `${gym.name} Owner`);
    await supabase
      .from('staff_roles')
      .upsert(
        { user_id: ownerId, gym_id: gym.id, role: 'gym_owner' },
        { onConflict: 'user_id,gym_id,role', ignoreDuplicates: true },
      );
    credentials.push({ email: ownerEmail, role: 'gym_owner', gym: gym.name, password: DEMO_PASSWORD });

    const deskEmail = `desk.${short}@gymos.test`;
    const deskId = await ensureAuthUser(deskEmail, `${gym.name} Desk`);
    await supabase
      .from('staff_roles')
      .upsert(
        { user_id: deskId, gym_id: gym.id, role: 'gym_desk' },
        { onConflict: 'user_id,gym_id,role', ignoreDuplicates: true },
      );
    credentials.push({ email: deskEmail, role: 'gym_desk', gym: gym.name, password: DEMO_PASSWORD });
  }

  // 3. Active Demo Members
  const memberSpecs = [
    { email: 'member1@gymos.test', slug: 'ironforge-kukatpally', name: 'Priya Sharma' },
    { email: 'member2@gymos.test', slug: 'pulse-arena-madhapur', name: 'Rohan Verma' },
    { email: 'member3@gymos.test', slug: 'titan-gachibowli', name: 'Arjun Reddy' },
  ];

  const { data: exercises } = await supabase
    .from('exercises')
    .select('id, name, muscle_group')
    .eq('is_global', true)
    .limit(10);

  const { data: foods } = await supabase
    .from('food_items')
    .select('id, name, calories, protein_g, carbs_g, fat_g')
    .eq('is_global', true)
    .limit(6);

  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  for (const spec of memberSpecs) {
    const gym = gyms?.find((g) => g.slug === spec.slug);
    if (!gym) continue;

    const { data: alreadyLinked } = await supabase
      .from('members')
      .select('id, user_id, full_name')
      .eq('gym_id', gym.id)
      .ilike('email', spec.email)
      .maybeSingle();

    let memberRowId = alreadyLinked?.id;
    let memberFullName = alreadyLinked?.full_name ?? spec.name;

    if (!memberRowId) {
      const { data: candidates } = await supabase
        .from('member_overview')
        .select('id, full_name')
        .eq('gym_id', gym.id)
        .is('user_id', null)
        .eq('membership_state', 'active')
        .limit(1);

      const picked = candidates?.[0];
      if (picked) {
        memberRowId = picked.id;
        memberFullName = picked.full_name;
        await supabase.from('members').update({ email: spec.email }).eq('id', picked.id);
      }
    }

    const userId = await ensureAuthUser(spec.email, memberFullName);
    if (memberRowId) {
      await supabase.from('members').update({ user_id: userId }).eq('id', memberRowId).is('user_id', null);
    }

    const { count: wsCount } = await supabase
      .from('workout_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);

    if ((wsCount ?? 0) === 0 && exercises && exercises.length > 0) {
      const { data: session } = await supabase
        .from('workout_sessions')
        .insert({
          user_id: userId,
          gym_id: gym.id,
          performed_on: todayStr,
          title: 'Upper Body Push',
          muscle_groups: ['Chest', 'Shoulders'],
          duration_min: 52,
          notes: 'Felt strong on bench press.',
        })
        .select('id')
        .single();

      if (session) {
        const ex1 = exercises[0];
        const ex2 = exercises[1] ?? exercises[0];
        await supabase.from('workout_sets').insert([
          { user_id: userId, session_id: session.id, exercise_id: ex1.id, exercise_name: ex1.name, set_no: 1, reps: 10, weight_kg: 50 },
          { user_id: userId, session_id: session.id, exercise_id: ex1.id, exercise_name: ex1.name, set_no: 2, reps: 8, weight_kg: 60 },
          { user_id: userId, session_id: session.id, exercise_id: ex2.id, exercise_name: ex2.name, set_no: 1, reps: 12, weight_kg: 22.5 },
        ]);
      }
    }

    await supabase.from('diet_targets').upsert({
      user_id: userId,
      calories: 2300,
      protein_g: 140,
      carbs_g: 250,
      fat_g: 70,
      water_ml: 3000,
    });

    await supabase.from('water_logs').upsert({
      user_id: userId,
      logged_on: todayStr,
      ml: 1500,
    });

    await supabase.from('body_metrics').upsert(
      { user_id: userId, measured_on: todayStr, weight_kg: 74.5 },
      { onConflict: 'user_id,measured_on' },
    );

    const { count: mealCount } = await supabase
      .from('meal_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('logged_on', todayStr);

    if ((mealCount ?? 0) === 0 && foods && foods.length > 0) {
      const f1 = foods[0];
      const f2 = foods[1] ?? foods[0];
      await supabase.from('meal_logs').insert([
        {
          user_id: userId,
          logged_on: todayStr,
          meal_type: 'breakfast',
          food_item_id: f1.id,
          name: f1.name,
          qty: 2,
          calories: f1.calories * 2,
          protein_g: f1.protein_g * 2,
          carbs_g: f1.carbs_g * 2,
          fat_g: f1.fat_g * 2,
        },
        {
          user_id: userId,
          logged_on: todayStr,
          meal_type: 'lunch',
          food_item_id: f2.id,
          name: f2.name,
          qty: 1,
          calories: f2.calories,
          protein_g: f2.protein_g,
          carbs_g: f2.carbs_g,
          fat_g: f2.fat_g,
        },
      ]);
    }

    credentials.push({ email: spec.email, role: 'member', gym: gym.name, password: DEMO_PASSWORD });
  }

  // 4. Expired & Pending demo members at IronForge
  const ironforge = gyms?.find((g) => g.slug === 'ironforge-kukatpally');
  if (ironforge) {
    const { data: expLinked } = await supabase
      .from('members')
      .select('id')
      .eq('gym_id', ironforge.id)
      .ilike('email', 'expired.ironforge@gymos.test')
      .maybeSingle();
    if (!expLinked) {
      const { data: expCand } = await supabase
        .from('member_overview')
        .select('id')
        .eq('gym_id', ironforge.id)
        .is('user_id', null)
        .eq('membership_state', 'expired')
        .limit(1);
      if (expCand?.[0]) {
        await supabase.from('members').update({ email: 'expired.ironforge@gymos.test' }).eq('id', expCand[0].id);
      }
    }
    const expUid = await ensureAuthUser('expired.ironforge@gymos.test', 'Vikram (Expired)');
    await supabase
      .from('members')
      .update({ user_id: expUid })
      .eq('gym_id', ironforge.id)
      .ilike('email', 'expired.ironforge@gymos.test')
      .is('user_id', null);
    credentials.push({ email: 'expired.ironforge@gymos.test', role: 'member (expired)', gym: ironforge.name, password: DEMO_PASSWORD });

    const { data: pendLinked } = await supabase
      .from('members')
      .select('id')
      .eq('gym_id', ironforge.id)
      .ilike('email', 'pending.ironforge@gymos.test')
      .maybeSingle();
    const pendUid = await ensureAuthUser('pending.ironforge@gymos.test', 'Neha (Pending)');
    if (!pendLinked) {
      await supabase.from('members').insert({
        gym_id: ironforge.id,
        user_id: pendUid,
        full_name: 'Neha (Pending)',
        phone: '9876543299',
        email: 'pending.ironforge@gymos.test',
        state: 'pending',
        notes: 'Demo pending activation member',
      });
    }
    credentials.push({ email: 'pending.ironforge@gymos.test', role: 'member (pending)', gym: ironforge.name, password: DEMO_PASSWORD });
  }

  console.log('\nSeeded Supabase demo accounts:\n');
  console.table(credentials);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
