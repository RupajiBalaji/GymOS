-- =====================================================================
-- GymOS  |  0001_schema.sql   (Supabase / PostgreSQL 15+)
-- Run in: Supabase Dashboard -> SQL Editor (or `supabase db push`)
-- Design rules:
--   * Every business table carries gym_id (tenant). RLS enforces isolation.
--   * Writes that matter (subscriptions, check-ins, shifts, removal) happen ONLY
--     through SECURITY DEFINER functions (RPC) that re-check the caller's role
--     and write an audit event. No direct INSERT/UPDATE/DELETE policies on them.
--   * Money = integer paise. Dates for business logic use IST (ist_today()).
--   * Nothing is hard-deleted: members are soft-removed, subscriptions are voided.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- enums ----------------------------------------------------
do $$ begin
  create type app_role as enum ('platform_admin', 'gym_owner', 'gym_desk');
exception when duplicate_object then null; end $$;
do $$ begin
  create type member_state as enum ('pending', 'active', 'removed', 'shifted_out');
exception when duplicate_object then null; end $$;
do $$ begin
  create type shift_status as enum ('pending', 'approved', 'rejected', 'cancelled', 'completed');
exception when duplicate_object then null; end $$;

-- ---------- time helper ----------------------------------------------
create or replace function public.ist_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- ---------- core tables ----------------------------------------------
create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name text not null,
  city text,
  address text,
  phone text,
  lat double precision,
  lng double precision,
  geofence_enforced boolean not null default false,
  geofence_radius_m int not null default 200 check (geofence_radius_m between 30 and 2000),
  capacity int not null default 80 check (capacity > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- QR key lives apart so members can read gyms but never the key.
create table public.gym_secrets (
  gym_id uuid primary key references public.gyms(id) on delete cascade,
  checkin_key text not null default encode(gen_random_bytes(16), 'hex'),
  rotated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  dob date,
  gender text,
  height_cm numeric(5,1),
  goal text,
  created_at timestamptz not null default now()
);

-- platform_admin rows have gym_id NULL; gym roles have gym_id set.
create table public.staff_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  gym_id uuid references public.gyms(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  check ((role = 'platform_admin' and gym_id is null) or (role <> 'platform_admin' and gym_id is not null)),
  unique (user_id, gym_id, role)
);
create unique index staff_roles_one_admin on public.staff_roles(user_id) where role = 'platform_admin';

-- A "member" row = one person's membership record AT ONE GYM.
-- user_id is filled when the person signs up (linked by email/phone).
create table public.members (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  phone text,
  email text,
  emergency_contact text,
  notes text,
  state member_state not null default 'active',
  joined_on date not null default public.ist_today(),
  removed_at timestamptz,
  removed_reason text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index members_gym_user_uq on public.members(gym_id, user_id) where user_id is not null;
create unique index members_gym_phone_uq on public.members(gym_id, phone)
  where phone is not null and state in ('pending', 'active');
create index members_gym_state_idx on public.members(gym_id, state);
create index members_user_idx on public.members(user_id);
create index members_email_idx on public.members(lower(email));

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  name text not null,
  duration_days int not null check (duration_days between 1 and 1100),
  price_paise bigint not null check (price_paise >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Manual subscription entries made by the gym executive (no payment gateway).
-- Plan name/price are SNAPSHOTS so later plan edits never rewrite history.
-- Corrections = void + new entry (never edit/delete).
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  plan_id uuid references public.plans(id) on delete set null,
  plan_name text not null,
  amount_paise bigint not null check (amount_paise >= 0),
  starts_on date not null,
  ends_on date not null,
  payment_mode text not null default 'cash' check (payment_mode in ('cash', 'upi', 'card', 'bank', 'other')),
  note text,
  recorded_by uuid references auth.users(id),
  recorded_at timestamptz not null default now(),
  is_void boolean not null default false,
  voided_by uuid references auth.users(id),
  voided_at timestamptz,
  void_reason text,
  check (ends_on >= starts_on)
);
create index subs_member_idx on public.subscriptions(member_id, ends_on desc);
create index subs_gym_idx on public.subscriptions(gym_id, ends_on);

-- Append-only. One row per member per day (idempotent QR scans).
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  checked_in_at timestamptz not null default now(),
  checkin_date date not null default public.ist_today(),
  method text not null default 'qr' check (method in ('qr', 'desk')),
  unique (member_id, checkin_date)
);
create index checkins_gym_time_idx on public.checkins(gym_id, checked_in_at desc);
create index checkins_user_date_idx on public.checkins(user_id, checkin_date);

create table public.shift_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  from_member_id uuid not null references public.members(id) on delete cascade,
  from_gym_id uuid not null references public.gyms(id) on delete cascade,
  to_gym_id uuid not null references public.gyms(id) on delete cascade,
  new_member_id uuid references public.members(id) on delete set null,
  status shift_status not null default 'pending',
  reason text,
  decision_note text,
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (from_gym_id <> to_gym_id)
);
create unique index shift_one_pending on public.shift_requests(from_member_id) where status = 'pending';
create index shift_from_idx on public.shift_requests(from_gym_id, status);
create index shift_to_idx on public.shift_requests(to_gym_id, status);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  title text not null,
  body text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  gym_id uuid references public.gyms(id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity text,
  entity_id uuid,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_gym_time_idx on public.audit_events(gym_id, created_at desc);

-- ---------- member-owned fitness data (private to the user) ----------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  muscle_group text not null,
  is_global boolean not null default false,
  created_by uuid references auth.users(id) on delete cascade
);
create unique index exercises_global_name_uq on public.exercises(lower(name)) where is_global;

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  gym_id uuid references public.gyms(id) on delete set null,
  performed_on date not null default public.ist_today(),
  title text,
  muscle_groups text[] not null default '{}',
  duration_min int check (duration_min is null or duration_min between 1 and 600),
  notes text,
  created_at timestamptz not null default now()
);
create index ws_user_date_idx on public.workout_sessions(user_id, performed_on desc);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  exercise_id uuid references public.exercises(id) on delete set null,
  exercise_name text not null,
  set_no int not null default 1,
  reps int check (reps is null or reps between 0 and 1000),
  weight_kg numeric(6,2) check (weight_kg is null or weight_kg >= 0)
);
create index wset_session_idx on public.workout_sets(session_id);
create index wset_user_ex_idx on public.workout_sets(user_id, exercise_name);

create table public.food_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  serving_desc text not null default '1 serving',
  calories numeric(7,1) not null check (calories >= 0),
  protein_g numeric(6,1) not null default 0,
  carbs_g numeric(6,1) not null default 0,
  fat_g numeric(6,1) not null default 0,
  is_global boolean not null default false,
  created_by uuid references auth.users(id) on delete cascade
);
create unique index food_global_name_uq on public.food_items(lower(name)) where is_global;

create table public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_on date not null default public.ist_today(),
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  food_item_id uuid references public.food_items(id) on delete set null,
  name text not null,
  qty numeric(6,2) not null default 1 check (qty > 0),
  calories numeric(7,1) not null check (calories >= 0),
  protein_g numeric(6,1) not null default 0,
  carbs_g numeric(6,1) not null default 0,
  fat_g numeric(6,1) not null default 0,
  created_at timestamptz not null default now()
);
create index meal_user_date_idx on public.meal_logs(user_id, logged_on desc);

create table public.diet_targets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  calories int not null default 2200,
  protein_g int not null default 120,
  carbs_g int not null default 250,
  fat_g int not null default 70,
  water_ml int not null default 3000
);

create table public.water_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_on date not null default public.ist_today(),
  ml int not null default 0 check (ml >= 0),
  primary key (user_id, logged_on)
);

create table public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_on date not null default public.ist_today(),
  weight_kg numeric(5,1),
  body_fat_pct numeric(4,1),
  unique (user_id, measured_on)
);

-- =====================================================================
-- Authorization helpers (SECURITY DEFINER so they can read staff_roles)
-- =====================================================================
create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff_roles where user_id = auth.uid() and role = 'platform_admin')
$$;

create or replace function public.has_gym_role(p_gym uuid, p_roles app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_platform_admin()
      or exists (select 1 from public.staff_roles
                 where user_id = auth.uid() and gym_id = p_gym and role = any (p_roles))
$$;

create or replace function public.is_gym_staff(p_gym uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_gym_role(p_gym, array['gym_owner', 'gym_desk']::app_role[])
$$;

create or replace function public.is_member_of_gym(p_gym uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members
                 where gym_id = p_gym and user_id = auth.uid() and state in ('pending', 'active'))
$$;

create or replace function public.is_my_member_row(p_member uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where id = p_member and user_id = auth.uid())
$$;

create or replace function public.log_audit(p_gym uuid, p_action text, p_entity text, p_entity_id uuid, p_meta jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into public.audit_events(gym_id, actor_id, action, entity, entity_id, meta)
  values (p_gym, auth.uid(), p_action, p_entity, p_entity_id,
          coalesce(p_meta, '{}'::jsonb)
          || jsonb_build_object('actor_name', (select full_name from public.profiles where id = auth.uid())))
$$;

-- ---------- triggers --------------------------------------------------
create or replace function public.tg_gym_secret() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.gym_secrets(gym_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger gym_secret_after_insert after insert on public.gyms
for each row execute function public.tg_gym_secret();

-- New auth user -> profile + auto-link any gym membership rows created for their email/phone.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)), new.phone)
  on conflict (id) do nothing;

  update public.members
     set user_id = new.id
   where user_id is null and state in ('pending', 'active')
     and ((new.email is not null and lower(email) = lower(new.email))
       or (new.phone is not null and phone is not null and phone = new.phone));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Manual re-link (called by the app after sign-in; harmless if nothing to link).
create or replace function public.link_my_memberships() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then return 0; end if;
  update public.members
     set user_id = auth.uid()
   where user_id is null and state in ('pending', 'active')
     and ((email is not null and lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
       or (phone is not null and phone = coalesce(auth.jwt() ->> 'phone', '')));
  get diagnostics n = row_count;
  return n;
end $$;

-- =====================================================================
-- View: one row per member with derived membership state
-- =====================================================================
create or replace view public.member_overview with (security_invoker = true) as
select
  m.*,
  s.ends_on     as current_ends_on,
  s.plan_name   as current_plan,
  lc.last_checkin_at,
  case
    when m.state = 'removed'     then 'removed'
    when m.state = 'shifted_out' then 'shifted_out'
    when m.state = 'pending'     then 'pending'
    when s.ends_on is null       then 'no_plan'
    when s.ends_on < public.ist_today() then 'expired'
    when s.ends_on <= public.ist_today() + 7 then 'expiring'
    else 'active'
  end as membership_state
from public.members m
left join lateral (
  select ends_on, plan_name from public.subscriptions
  where member_id = m.id and not is_void order by ends_on desc limit 1
) s on true
left join lateral (
  select max(checked_in_at) as last_checkin_at from public.checkins where member_id = m.id
) lc on true;

-- =====================================================================
-- RPC: staff actions
-- =====================================================================
create or replace function public.record_subscription(
  p_member uuid, p_plan uuid, p_starts date default null,
  p_amount_paise bigint default null, p_mode text default 'cash', p_note text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare m public.members; pl public.plans; v_start date; v_id uuid;
begin
  select * into m from public.members where id = p_member;
  if not found then raise exception 'member_not_found' using errcode = 'P0002'; end if;
  if not public.is_gym_staff(m.gym_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if m.state in ('removed', 'shifted_out') then raise exception 'member_not_active' using errcode = 'P0001'; end if;
  select * into pl from public.plans where id = p_plan and gym_id = m.gym_id and is_active;
  if not found then raise exception 'plan_not_found' using errcode = 'P0002'; end if;

  v_start := coalesce(
    p_starts,
    (select max(ends_on) + 1 from public.subscriptions
      where member_id = p_member and not is_void and ends_on >= public.ist_today()),
    public.ist_today());

  insert into public.subscriptions(gym_id, member_id, plan_id, plan_name, amount_paise,
                                   starts_on, ends_on, payment_mode, note, recorded_by)
  values (m.gym_id, p_member, pl.id, pl.name, coalesce(p_amount_paise, pl.price_paise),
          v_start, v_start + pl.duration_days - 1, p_mode, p_note, auth.uid())
  returning id into v_id;

  update public.members set state = 'active' where id = p_member and state = 'pending';
  update public.shift_requests set status = 'completed'
   where new_member_id = p_member and status = 'approved';

  perform public.log_audit(m.gym_id, 'subscription.recorded', 'subscription', v_id,
    jsonb_build_object('member_id', p_member, 'plan', pl.name, 'starts_on', v_start,
                       'amount_paise', coalesce(p_amount_paise, pl.price_paise), 'mode', p_mode));
  return v_id;
end $$;

create or replace function public.void_subscription(p_sub uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.subscriptions;
begin
  select * into s from public.subscriptions where id = p_sub;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_gym_staff(s.gym_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
  if s.is_void then return; end if;
  update public.subscriptions
     set is_void = true, voided_by = auth.uid(), voided_at = now(), void_reason = p_reason
   where id = p_sub;
  perform public.log_audit(s.gym_id, 'subscription.voided', 'subscription', p_sub,
    jsonb_build_object('reason', p_reason, 'member_id', s.member_id));
end $$;

create or replace function public.remove_member(p_member uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare m public.members;
begin
  select * into m from public.members where id = p_member;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_gym_staff(m.gym_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
  update public.members
     set state = 'removed', removed_at = now(), removed_reason = p_reason
   where id = p_member and state <> 'removed';
  perform public.log_audit(m.gym_id, 'member.removed', 'member', p_member, jsonb_build_object('reason', p_reason));
end $$;

create or replace function public.restore_member(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m public.members;
begin
  select * into m from public.members where id = p_member;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_gym_staff(m.gym_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.members set state = 'active', removed_at = null, removed_reason = null
   where id = p_member and state in ('removed', 'shifted_out');
  perform public.log_audit(m.gym_id, 'member.restored', 'member', p_member, '{}');
end $$;

create or replace function public.desk_checkin(p_member uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.members; v_id uuid;
begin
  select * into m from public.members where id = p_member;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_gym_staff(m.gym_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if m.state <> 'active' then return jsonb_build_object('status', 'not_active'); end if;
  if not exists (select 1 from public.subscriptions where member_id = m.id and not is_void
                   and public.ist_today() between starts_on and ends_on) then
    return jsonb_build_object('status', 'expired');
  end if;
  insert into public.checkins(gym_id, member_id, user_id, method)
  values (m.gym_id, m.id, m.user_id, 'desk')
  on conflict (member_id, checkin_date) do nothing returning id into v_id;
  if v_id is null then return jsonb_build_object('status', 'already'); end if;
  perform public.log_audit(m.gym_id, 'checkin.desk', 'checkin', v_id, jsonb_build_object('member_id', m.id));
  return jsonb_build_object('status', 'ok', 'checkin_id', v_id);
end $$;

create or replace function public.rotate_checkin_key(p_gym uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_key text := encode(gen_random_bytes(16), 'hex');
begin
  if not public.has_gym_role(p_gym, array['gym_owner']::app_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.gym_secrets set checkin_key = v_key, rotated_at = now() where gym_id = p_gym;
  perform public.log_audit(p_gym, 'gym.qr_rotated', 'gym', p_gym, '{}');
  return v_key;
end $$;

-- =====================================================================
-- RPC: member QR check-in   (the heart of the product)
-- Returns {status: ok|already|expired|not_member|pending_activation|bad_key|
--          gym_not_found|unauthenticated|location_required|too_far, ...}
-- =====================================================================
create or replace function public.checkin_via_qr(
  p_slug text, p_key text, p_lat double precision default null, p_lng double precision default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  g public.gyms; v_key text; m public.members; v_ends date; v_id uuid; v_dist double precision;
begin
  if auth.uid() is null then return jsonb_build_object('status', 'unauthenticated'); end if;
  select * into g from public.gyms where slug = p_slug and is_active;
  if not found then return jsonb_build_object('status', 'gym_not_found'); end if;
  select checkin_key into v_key from public.gym_secrets where gym_id = g.id;
  if v_key is distinct from p_key then return jsonb_build_object('status', 'bad_key'); end if;

  select * into m from public.members where gym_id = g.id and user_id = auth.uid() and state = 'active';
  if not found then
    if exists (select 1 from public.members where gym_id = g.id and user_id = auth.uid() and state = 'pending') then
      return jsonb_build_object('status', 'pending_activation', 'gym', g.name);
    end if;
    return jsonb_build_object('status', 'not_member', 'gym', g.name);
  end if;

  if g.geofence_enforced and g.lat is not null and g.lng is not null then
    if p_lat is null or p_lng is null then return jsonb_build_object('status', 'location_required'); end if;
    v_dist := 2 * 6371000 * asin(sqrt(
      power(sin(radians(p_lat - g.lat) / 2), 2) +
      cos(radians(g.lat)) * cos(radians(p_lat)) * power(sin(radians(p_lng - g.lng) / 2), 2)));
    if v_dist > g.geofence_radius_m then
      return jsonb_build_object('status', 'too_far', 'distance_m', round(v_dist));
    end if;
  end if;

  select max(ends_on) into v_ends from public.subscriptions
   where member_id = m.id and not is_void and public.ist_today() between starts_on and ends_on;
  if v_ends is null then
    return jsonb_build_object('status', 'expired', 'gym', g.name,
      'last_ends_on', (select max(ends_on) from public.subscriptions where member_id = m.id and not is_void));
  end if;

  insert into public.checkins(gym_id, member_id, user_id, method)
  values (g.id, m.id, auth.uid(), 'qr')
  on conflict (member_id, checkin_date) do nothing returning id into v_id;

  return jsonb_build_object(
    'status', case when v_id is null then 'already' else 'ok' end,
    'gym', g.name, 'gym_id', g.id, 'member_id', m.id, 'member_name', m.full_name,
    'ends_on', v_ends, 'days_left', v_ends - public.ist_today());
end $$;

-- =====================================================================
-- RPC: gym shifting
-- =====================================================================
create or replace function public.request_shift(p_from_member uuid, p_to_gym uuid, p_reason text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare m public.members; v_id uuid;
begin
  select * into m from public.members where id = p_from_member;
  if not found or m.user_id is distinct from auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  if m.state <> 'active' then raise exception 'member_not_active' using errcode = 'P0001'; end if;
  if m.gym_id = p_to_gym then raise exception 'same_gym' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.gyms where id = p_to_gym and is_active) then
    raise exception 'gym_not_found' using errcode = 'P0002';
  end if;
  insert into public.shift_requests(user_id, from_member_id, from_gym_id, to_gym_id, reason)
  values (auth.uid(), m.id, m.gym_id, p_to_gym, p_reason) returning id into v_id;
  perform public.log_audit(m.gym_id, 'shift.requested', 'shift_request', v_id, jsonb_build_object('to_gym', p_to_gym));
  return v_id;
end $$;

create or replace function public.cancel_shift(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.shift_requests set status = 'cancelled'
   where id = p_request and user_id = auth.uid() and status = 'pending';
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;

create or replace function public.decide_shift(p_request uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.shift_requests; m public.members; v_new uuid; v_from_name text;
begin
  select * into r from public.shift_requests where id = p_request;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.is_gym_staff(r.from_gym_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if r.status <> 'pending' then raise exception 'already_decided' using errcode = 'P0001'; end if;

  if not p_approve then
    update public.shift_requests set status = 'rejected', decision_note = p_note,
           decided_by = auth.uid(), decided_at = now() where id = p_request;
    perform public.log_audit(r.from_gym_id, 'shift.rejected', 'shift_request', p_request, jsonb_build_object('note', p_note));
    return;
  end if;

  select * into m from public.members where id = r.from_member_id;
  select name into v_from_name from public.gyms where id = r.from_gym_id;

  update public.members set state = 'shifted_out', removed_at = now(), removed_reason = 'shifted'
   where id = m.id;

  -- Create (or revive) the membership record at the destination gym as PENDING.
  select id into v_new from public.members where gym_id = r.to_gym_id and user_id = r.user_id;
  if v_new is null then
    insert into public.members(gym_id, user_id, full_name, phone, email, state, notes, created_by)
    values (r.to_gym_id, r.user_id, m.full_name, m.phone, m.email, 'pending',
            'Shifted from ' || coalesce(v_from_name, 'another gym'), auth.uid())
    returning id into v_new;
  else
    update public.members set state = 'pending', removed_at = null, removed_reason = null where id = v_new;
  end if;

  update public.shift_requests set status = 'approved', decision_note = p_note, new_member_id = v_new,
         decided_by = auth.uid(), decided_at = now() where id = p_request;

  perform public.log_audit(r.from_gym_id, 'shift.approved_out', 'shift_request', p_request, jsonb_build_object('to_gym', r.to_gym_id));
  perform public.log_audit(r.to_gym_id, 'shift.incoming', 'shift_request', p_request, jsonb_build_object('from_gym', r.from_gym_id));
end $$;

-- =====================================================================
-- RPC: analytics (all re-check authorization)
-- =====================================================================
create or replace function public.gym_dashboard(p_gym uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := public.ist_today();
  v jsonb;
begin
  if not public.is_gym_staff(p_gym) then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'active_members',  (select count(*) from public.member_overview where gym_id = p_gym and membership_state in ('active', 'expiring')),
    'expiring_7d',     (select count(*) from public.member_overview where gym_id = p_gym and membership_state = 'expiring'),
    'expired_30d',     (select count(*) from public.member_overview where gym_id = p_gym and membership_state = 'expired' and current_ends_on >= v_today - 30),
    'pending',         (select count(*) from public.members where gym_id = p_gym and state = 'pending'),
    'new_30d',         (select count(*) from public.members where gym_id = p_gym and joined_on >= v_today - 30),
    'checkins_today',  (select count(*) from public.checkins where gym_id = p_gym and checkin_date = v_today),
    'in_gym_now',      (select count(*) from public.checkins where gym_id = p_gym and checked_in_at > now() - interval '90 minutes'),
    'shifted_out_30d', (select count(*) from public.shift_requests where from_gym_id = p_gym and status in ('approved', 'completed') and decided_at >= now() - interval '30 days'),
    'shifted_in_30d',  (select count(*) from public.shift_requests where to_gym_id = p_gym and status in ('approved', 'completed') and decided_at >= now() - interval '30 days'),
    'removed_30d',     (select count(*) from public.members where gym_id = p_gym and state = 'removed' and removed_at >= now() - interval '30 days'),
    'retention_30d',   (
      with base as (
        select distinct member_id from public.subscriptions
         where gym_id = p_gym and not is_void and (v_today - 30) between starts_on and ends_on),
      kept as (
        select b.member_id from base b join public.members m on m.id = b.member_id
         where m.state = 'active' and exists (
           select 1 from public.subscriptions s where s.member_id = b.member_id and not s.is_void and s.ends_on >= v_today))
      select case when (select count(*) from base) = 0 then null
             else round(100.0 * (select count(*) from kept) / (select count(*) from base), 1) end),
    'daily_checkins',  (
      select coalesce(jsonb_agg(jsonb_build_object('date', d::date, 'count', coalesce(c.n, 0)) order by d), '[]'::jsonb)
        from generate_series(v_today - 29, v_today, interval '1 day') d
        left join (select checkin_date, count(*) n from public.checkins where gym_id = p_gym group by 1) c
               on c.checkin_date = d::date),
    'churn_reasons',   (
      select coalesce(jsonb_agg(jsonb_build_object('reason', reason, 'count', n) order by n desc), '[]'::jsonb)
        from (select coalesce(removed_reason, 'unspecified') reason, count(*) n
                from public.members where gym_id = p_gym and state in ('removed', 'shifted_out')
                 and removed_at >= now() - interval '90 days' group by 1) x)
  ) into v;
  return v;
end $$;

create or replace function public.gym_peak_hours(p_gym uuid)
returns table(dow int, hour int, visits bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_gym_staff(p_gym) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select extract(dow from checked_in_at at time zone 'Asia/Kolkata')::int,
           extract(hour from checked_in_at at time zone 'Asia/Kolkata')::int,
           count(*)
      from public.checkins
     where gym_id = p_gym and checked_in_at >= now() - interval '56 days'
     group by 1, 2 order by 1, 2;
end $$;

create or replace function public.gym_at_risk(p_gym uuid, p_days int default 14)
returns table(member_id uuid, full_name text, phone text, last_checkin_at timestamptz, days_since int, ends_on date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_gym_staff(p_gym) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select o.id, o.full_name, o.phone, o.last_checkin_at,
           case when o.last_checkin_at is null then null
                else (public.ist_today() - (o.last_checkin_at at time zone 'Asia/Kolkata')::date) end,
           o.current_ends_on
      from public.member_overview o
     where o.gym_id = p_gym and o.membership_state in ('active', 'expiring')
       and o.joined_on < public.ist_today() - p_days
       and (o.last_checkin_at is null or o.last_checkin_at < now() - make_interval(days => p_days))
     order by o.last_checkin_at nulls first;
end $$;

-- Staff directory for a gym (names/emails live in profiles/auth, which RLS hides) - owner/admin only.
create or replace function public.gym_staff_list(p_gym uuid)
returns table(user_id uuid, role app_role, full_name text, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.has_gym_role(p_gym, array['gym_owner']::app_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select r.user_id, r.role, p.full_name, u.email::text, r.created_at
      from public.staff_roles r
      join auth.users u on u.id = r.user_id
      left join public.profiles p on p.id = r.user_id
     where r.gym_id = p_gym
     order by r.role, p.full_name;
end $$;

create or replace function public.gym_crowd(p_gym uuid) returns int
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_gym_staff(p_gym) or public.is_member_of_gym(p_gym)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (select count(*)::int from public.checkins where gym_id = p_gym and checked_in_at > now() - interval '90 minutes');
end $$;

create or replace function public.platform_overview()
returns table(gym_id uuid, name text, city text, active_members bigint, expiring_7d bigint,
              checkins_today bigint, checkins_30d bigint, shifted_in_30d bigint, shifted_out_30d bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select g.id, g.name, g.city,
      (select count(*) from public.member_overview o where o.gym_id = g.id and o.membership_state in ('active', 'expiring')),
      (select count(*) from public.member_overview o where o.gym_id = g.id and o.membership_state = 'expiring'),
      (select count(*) from public.checkins c where c.gym_id = g.id and c.checkin_date = public.ist_today()),
      (select count(*) from public.checkins c where c.gym_id = g.id and c.checkin_date >= public.ist_today() - 29),
      (select count(*) from public.shift_requests s where s.to_gym_id = g.id and s.status in ('approved', 'completed') and s.decided_at >= now() - interval '30 days'),
      (select count(*) from public.shift_requests s where s.from_gym_id = g.id and s.status in ('approved', 'completed') and s.decided_at >= now() - interval '30 days')
    from public.gyms g order by g.name;
end $$;

-- Member's personal stats (streaks across ALL gyms they ever attended)
create or replace function public.my_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  with d as (select distinct checkin_date dt from public.checkins where user_id = auth.uid()),
  g as (select dt, dt - (row_number() over (order by dt))::int grp from d),
  runs as (select min(dt) s, max(dt) e, count(*) len from g group by grp)
  select jsonb_build_object(
    'total_visits',   (select count(*) from d),
    'visits_30d',     (select count(*) from d where dt >= public.ist_today() - 29),
    'current_streak', coalesce((select len from runs where e >= public.ist_today() - 1 order by e desc limit 1), 0),
    'longest_streak', coalesce((select max(len) from runs), 0)
  )
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.gyms enable row level security;
alter table public.gym_secrets enable row level security;
alter table public.profiles enable row level security;
alter table public.staff_roles enable row level security;
alter table public.members enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.checkins enable row level security;
alter table public.shift_requests enable row level security;
alter table public.announcements enable row level security;
alter table public.audit_events enable row level security;
alter table public.exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;
alter table public.food_items enable row level security;
alter table public.meal_logs enable row level security;
alter table public.diet_targets enable row level security;
alter table public.water_logs enable row level security;
alter table public.body_metrics enable row level security;

-- gyms: any signed-in user can list active gyms (needed for the shift picker); staff see their own even if inactive.
create policy gyms_select on public.gyms for select to authenticated
  using (is_active or public.is_gym_staff(id));
create policy gyms_insert on public.gyms for insert to authenticated with check (public.is_platform_admin());
create policy gyms_update on public.gyms for update to authenticated
  using (public.has_gym_role(id, array['gym_owner']::app_role[]))
  with check (public.has_gym_role(id, array['gym_owner']::app_role[]));
create policy gyms_delete on public.gyms for delete to authenticated using (public.is_platform_admin());

-- gym_secrets: staff may READ the key (to print the poster); only rotate_checkin_key() changes it.
create policy gym_secrets_select on public.gym_secrets for select to authenticated using (public.is_gym_staff(gym_id));

-- profiles: strictly own.
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- staff_roles: read own; platform admin manages all; owner manages desk roles of own gym.
create policy staff_roles_select on public.staff_roles for select to authenticated
  using (user_id = auth.uid() or public.is_platform_admin() or (gym_id is not null and public.has_gym_role(gym_id, array['gym_owner']::app_role[])));
create policy staff_roles_insert on public.staff_roles for insert to authenticated
  with check (public.is_platform_admin() or (role = 'gym_desk' and public.has_gym_role(gym_id, array['gym_owner']::app_role[])));
create policy staff_roles_delete on public.staff_roles for delete to authenticated
  using (public.is_platform_admin() or (role = 'gym_desk' and public.has_gym_role(gym_id, array['gym_owner']::app_role[])));

-- members: staff of the gym, or the person themself. Staff can add/edit; nobody deletes (use remove_member()).
create policy members_select on public.members for select to authenticated
  using (public.is_gym_staff(gym_id) or user_id = auth.uid());
create policy members_insert on public.members for insert to authenticated
  with check (public.is_gym_staff(gym_id) and state in ('pending', 'active'));
create policy members_update on public.members for update to authenticated
  using (public.is_gym_staff(gym_id)) with check (public.is_gym_staff(gym_id));

-- plans
create policy plans_select on public.plans for select to authenticated
  using (public.is_gym_staff(gym_id) or public.is_member_of_gym(gym_id));
create policy plans_insert on public.plans for insert to authenticated
  with check (public.has_gym_role(gym_id, array['gym_owner']::app_role[]));
create policy plans_update on public.plans for update to authenticated
  using (public.has_gym_role(gym_id, array['gym_owner']::app_role[]))
  with check (public.has_gym_role(gym_id, array['gym_owner']::app_role[]));

-- subscriptions / checkins / audit: read-only via RLS; writes through RPC only.
create policy subs_select on public.subscriptions for select to authenticated
  using (public.is_gym_staff(gym_id) or public.is_my_member_row(member_id));
create policy checkins_select on public.checkins for select to authenticated
  using (public.is_gym_staff(gym_id) or user_id = auth.uid());
create policy audit_select on public.audit_events for select to authenticated
  using (gym_id is not null and public.has_gym_role(gym_id, array['gym_owner']::app_role[]));

-- shift requests: the member, or staff of either gym.
create policy shift_select on public.shift_requests for select to authenticated
  using (user_id = auth.uid() or public.is_gym_staff(from_gym_id) or public.is_gym_staff(to_gym_id));

-- announcements
create policy ann_select on public.announcements for select to authenticated
  using (public.is_gym_staff(gym_id) or public.is_member_of_gym(gym_id));
create policy ann_insert on public.announcements for insert to authenticated with check (public.is_gym_staff(gym_id));
create policy ann_update on public.announcements for update to authenticated
  using (public.is_gym_staff(gym_id)) with check (public.is_gym_staff(gym_id));
create policy ann_delete on public.announcements for delete to authenticated using (public.is_gym_staff(gym_id));

-- exercises / food catalog: global rows readable by all; users manage their own custom rows.
create policy ex_select on public.exercises for select to authenticated using (is_global or created_by = auth.uid());
create policy ex_insert on public.exercises for insert to authenticated with check (created_by = auth.uid() and not is_global);
create policy ex_update on public.exercises for update to authenticated using (created_by = auth.uid() and not is_global) with check (created_by = auth.uid() and not is_global);
create policy ex_delete on public.exercises for delete to authenticated using (created_by = auth.uid() and not is_global);
create policy food_select on public.food_items for select to authenticated using (is_global or created_by = auth.uid());
create policy food_insert on public.food_items for insert to authenticated with check (created_by = auth.uid() and not is_global);
create policy food_update on public.food_items for update to authenticated using (created_by = auth.uid() and not is_global) with check (created_by = auth.uid() and not is_global);
create policy food_delete on public.food_items for delete to authenticated using (created_by = auth.uid() and not is_global);

-- personal fitness data: owner-only, full CRUD. Gym staff and platform admin can NOT read these.
create policy ws_all on public.workout_sessions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy wset_all on public.workout_sets for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy meal_all on public.meal_logs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy dt_all on public.diet_targets for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy water_all on public.water_logs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy bm_all on public.body_metrics for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =====================================================================
-- Privileges: lock functions to signed-in users only; tables via RLS.
-- =====================================================================
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
-- direct DML on RPC-only tables is blocked by the absence of policies (RLS default-deny).

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p
           join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' and p.proname not in ('ist_today', 'tg_gym_secret', 'handle_new_user')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
grant execute on function public.ist_today() to authenticated, anon;
