-- =====================================================================
-- GymOS | seed_demo.sql : 5 demo gyms + ~50 members each + 45 days of history
-- Run ONCE after 0001 + 0002. Idempotent guard included. DEMO DATA ONLY (fake people).
-- Staff/member LOGIN accounts are created by scripts/seed-users.ts (needs service role).
-- =====================================================================
do $$
declare
  v_today date := public.ist_today();
begin
  if exists (select 1 from public.gyms where slug = 'ironforge-kukatpally') then
    raise notice 'demo data already present, skipping'; return;
  end if;

  insert into public.gyms(slug, name, city, address, phone, lat, lng, capacity) values
    ('ironforge-kukatpally', 'IronForge Fitness',     'Hyderabad', 'KPHB Colony, Kukatpally',   '9000000001', 17.4948, 78.3996, 90),
    ('pulse-arena-madhapur', 'Pulse Arena',           'Hyderabad', 'Madhapur Main Road',        '9000000002', 17.4483, 78.3915, 120),
    ('titan-gachibowli',     'Titan Strength Club',   'Hyderabad', 'Gachibowli, Near DLF',      '9000000003', 17.4401, 78.3489, 100),
    ('zenith-banjara',       'Zenith Fitness Hub',    'Hyderabad', 'Road No. 12, Banjara Hills','9000000004', 17.4126, 78.4482, 70),
    ('atlas-kondapur',       'Atlas Gym',             'Hyderabad', 'Kondapur Junction',         '9000000005', 17.4600, 78.3640, 80);

  insert into public.plans(gym_id, name, duration_days, price_paise)
  select g.id, p.name, p.d, p.price
    from public.gyms g
    cross join (values ('Monthly', 30, 120000), ('Quarterly', 90, 330000),
                       ('Half-yearly', 180, 600000), ('Annual', 365, 1050000)) p(name, d, price);

  -- ~50 members per gym (last 4 per gym are used below for removed / shifted states)
  insert into public.members(gym_id, full_name, phone, email, joined_on, state)
  select g.id,
         (array['Aarav','Vivaan','Aditya','Arjun','Sai','Reyansh','Krishna','Ishaan','Rohan','Karthik',
                'Ananya','Diya','Meera','Priya','Sneha','Kavya','Nisha','Pooja','Riya','Lakshmi',
                'Harsha','Varun','Tarun','Naveen','Suresh','Ramesh','Deepak','Manoj','Srinivas','Vamsi'])[1 + ((i * 7 + gi) % 30)]
         || ' ' ||
         (array['Reddy','Sharma','Kumar','Rao','Naidu','Patel','Singh','Gupta','Iyer','Nair',
                'Chowdary','Verma','Joshi','Mehta','Das','Yadav','Varma','Prasad','Raju','Goud'])[1 + ((i * 11 + gi * 3) % 20)],
         '9' || lpad(((gi * 100000000 + i * 1234567) % 1000000000)::text, 9, '0'),
         'demo.member' || gi || '.' || i || '@example.com',
         v_today - (10 + ((i * 13 + gi * 5) % 150))::int,
         'active'
    from (select id, row_number() over (order by slug) as gi from public.gyms) g
    cross join generate_series(1, 50) i;

  -- First subscription: starts on join date; plan by pattern.
  insert into public.subscriptions(gym_id, member_id, plan_id, plan_name, amount_paise, starts_on, ends_on, payment_mode)
  select m.gym_id, m.id, p.id, p.name, p.price_paise, m.joined_on, m.joined_on + p.duration_days - 1,
         (array['cash','upi','upi','card'])[1 + (abs(hashtext(m.id::text)) % 4)]
    from public.members m
    join lateral (
      select * from public.plans pl where pl.gym_id = m.gym_id
      order by pl.duration_days
      offset (abs(hashtext(m.id::text || 'p')) % 3) limit 1) p on true;

  -- Renewals: ~75% of members whose first plan has ended renew immediately (so most are active).
  insert into public.subscriptions(gym_id, member_id, plan_id, plan_name, amount_paise, starts_on, ends_on, payment_mode)
  select s.gym_id, s.member_id, p.id, p.name, p.price_paise, s.ends_on + 1, s.ends_on + p.duration_days,
         'upi'
    from public.subscriptions s
    join lateral (select * from public.plans pl where pl.gym_id = s.gym_id and pl.name = 'Quarterly') p on true
   where s.ends_on < v_today and (abs(hashtext(s.member_id::text || 'r')) % 100) < 75;

  -- Removed members (reasons) : 3 per gym; Shifted-out members : 1 per gym (handled next).
  with ranked as (
    select id, row_number() over (partition by gym_id order by phone desc) rn from public.members
  )
  update public.members m
     set state = 'removed', removed_at = now() - make_interval(days => (abs(hashtext(m.id::text)) % 25)),
         removed_reason = (array['Relocated','Cost','Injury'])[1 + (abs(hashtext(m.id::text)) % 3)]
    from ranked r where r.id = m.id and r.rn <= 3;

  -- Shifts: for each gym pick one active member -> shifts to the "next" gym (completed, new member is active there).
  with g as (select id, row_number() over (order by slug) gi from public.gyms),
  pick as (
    select distinct on (m.gym_id) m.* from public.members m where m.state = 'active' order by m.gym_id, m.phone
  ),
  moved as (
    update public.members m set state = 'shifted_out', removed_at = now() - interval '12 days', removed_reason = 'shifted'
      from pick where m.id = pick.id returning m.*
  ),
  newm as (
    insert into public.members(gym_id, full_name, phone, email, joined_on, state, notes)
    select tg.id, mv.full_name, mv.phone, mv.email, v_today - 11, 'active', 'Shifted from another gym'
      from moved mv
      join g fg on fg.id = mv.gym_id
      join g tg on tg.gi = (fg.gi % 5) + 1
    returning *
  )
  insert into public.shift_requests(from_member_id, from_gym_id, to_gym_id, new_member_id, status, reason, decided_at)
  select mv.id, mv.gym_id, nm.gym_id, nm.id, 'completed', 'Moving closer to home', now() - interval '12 days'
    from moved mv join newm nm on nm.phone = mv.phone and nm.full_name = mv.full_name;

  insert into public.subscriptions(gym_id, member_id, plan_id, plan_name, amount_paise, starts_on, ends_on, payment_mode)
  select m.gym_id, m.id, p.id, p.name, p.price_paise, v_today - 11, v_today - 11 + p.duration_days - 1, 'cash'
    from public.members m
    join lateral (select * from public.plans pl where pl.gym_id = m.gym_id and pl.name = 'Monthly') p on true
   where m.notes = 'Shifted from another gym';

  -- One pending shift request per two gyms for the demo inbox (user_id is null: staff-visible sample).
  insert into public.shift_requests(from_member_id, from_gym_id, to_gym_id, status, reason)
  select m.id, m.gym_id, g2.id, 'pending', 'Want a gym with more cardio equipment'
    from (select distinct on (gym_id) * from public.members
           where state = 'active' and notes is null order by gym_id, phone desc) m
    join (select id, row_number() over (order by slug) gi from public.gyms) g1 on g1.id = m.gym_id
    join (select id, row_number() over (order by slug) gi from public.gyms) g2 on g2.gi = (g1.gi % 5) + 1
   where g1.gi in (1, 3);

  -- Check-ins: 45 days of realistic history (peaks 6-9 AM and 6-9 PM).
  insert into public.checkins(gym_id, member_id, checked_in_at, checkin_date, method)
  select m.gym_id, m.id,
         ((gs.d::timestamp)
            + make_interval(hours => case when rr.a < 0.38 then 6 + floor(rr.b * 3)::int
                                          when rr.a < 0.78 then 18 + floor(rr.b * 3)::int
                                          when rr.a < 0.90 then 12 + floor(rr.b * 2)::int
                                          else 9 + floor(rr.b * 3)::int end,
                            mins => floor(rr.c * 59)::int)
         ) at time zone 'Asia/Kolkata',
         gs.d, 'qr'
    from (select m.*, (0.15 + (abs(hashtext(m.id::text)) % 70) / 100.0) as habit
            from public.members m where m.state in ('active', 'shifted_out')) m
    cross join lateral (select d::date as d from generate_series(v_today - 44, v_today - 1, interval '1 day') d) gs
    cross join lateral (select random() a, random() b, random() c, random() h where m.id is not null and gs.d is not null) rr
   where rr.h < m.habit
     and exists (select 1 from public.subscriptions s
                  where s.member_id = m.id and not s.is_void and gs.d between s.starts_on and s.ends_on)
     and gs.d >= m.joined_on
  on conflict (member_id, checkin_date) do nothing;

  -- TODAY: ~40% of members with a live plan checked in during the last 3 hours (never in the future),
  -- so the dashboard, crowd meter and "in gym now" look alive the moment you open the app.
  insert into public.checkins(gym_id, member_id, checked_in_at, checkin_date, method)
  select m.gym_id, m.id, t.ts, (t.ts at time zone 'Asia/Kolkata')::date, 'qr'
    from public.members m
    cross join lateral (
          select now() - random() * least(interval '180 minutes', now() - ((v_today::timestamp) at time zone 'Asia/Kolkata')) as ts,
                 random() as r
           where m.id is not null) t
   where m.state = 'active' and t.r < 0.40
     and exists (select 1 from public.subscriptions s
                  where s.member_id = m.id and not s.is_void and v_today between s.starts_on and s.ends_on)
  on conflict (member_id, checkin_date) do nothing;

  insert into public.announcements(gym_id, title, body)
  select id, 'Welcome to ' || name, 'Scan the QR at the entrance every visit to log attendance and track your workouts.'
    from public.gyms;
end $$;
