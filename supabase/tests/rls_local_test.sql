\set ON_ERROR_STOP off
\pset pager off
\echo '--- DATA SANITY'
select (select count(*) from gyms) gyms,(select count(*) from members) members,(select count(*) from subscriptions) subs,
       (select count(*) from checkins) checkins,(select count(*) from shift_requests) shifts,
       (select count(*) from checkins where checkin_date=ist_today()) today;
select membership_state, count(*) from member_overview group by 1 order by 2 desc;

-- ids
select id as g1 from gyms where slug='ironforge-kukatpally' \gset
select id as g2 from gyms where slug='pulse-arena-madhapur' \gset
select key_ as k1 from (select checkin_key key_ from gym_secrets where gym_id=:'g1') x \gset
select id as mid, email as memail, full_name as mname from member_overview where gym_id=:'g1' and membership_state='active' and notes is null order by phone limit 1 offset 5 \gset
select id as exp_mid, email as exp_email from member_overview where gym_id=:'g1' and membership_state='expired' limit 1 \gset

insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-0000000000a1','admin@t.test'),
 ('00000000-0000-0000-0000-0000000000b1','owner1@t.test'),
 ('00000000-0000-0000-0000-0000000000c1','desk1@t.test'),
 ('00000000-0000-0000-0000-0000000000b2','owner2@t.test'),
 ('00000000-0000-0000-0000-0000000000c2','desk2@t.test');
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000d1', :'memail');
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000d2', :'exp_email');
insert into staff_roles(user_id,gym_id,role) values
 ('00000000-0000-0000-0000-0000000000a1',null,'platform_admin'),
 ('00000000-0000-0000-0000-0000000000b1',:'g1','gym_owner'),
 ('00000000-0000-0000-0000-0000000000c1',:'g1','gym_desk'),
 ('00000000-0000-0000-0000-0000000000b2',:'g2','gym_owner'),
 ('00000000-0000-0000-0000-0000000000c2',:'g2','gym_desk');
\echo '--- member auto-linked by email on signup (expect 2 rows with user_id set)'
select count(*) from members where user_id in ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000d2');

\echo '=== T1 owner1: sees only gym1 members (expect g2_visible=0)'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
select count(*) filter (where gym_id=:'g1') g1_visible, count(*) filter (where gym_id=:'g2') g2_visible from members;
select count(*) filter (where gym_id=:'g2') g2_overview_visible from member_overview;
rollback;

\echo '=== T2 owner1 -> dashboard of gym2 (expect forbidden) / own gym ok'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
select gym_dashboard(:'g2');
rollback;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
select jsonb_pretty(gym_dashboard(:'g1') - 'daily_checkins');
rollback;

\echo '=== T3 desk1: cannot read audit (0), cannot rotate key (forbidden), CAN read gym_secrets'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',true);
select count(*) audit_rows from audit_events;
select count(*) secrets_visible from gym_secrets;
select rotate_checkin_key(:'g1');
rollback;

\echo '=== T4 desk2 (other gym) tries to record subscription for gym1 member (expect forbidden)'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c2',true);
select record_subscription(:'mid', (select id from plans where gym_id=:'g1' limit 1));
rollback;

\echo '=== T5 desk1 records subscription (ok) + audit written; reception cannot edit plans'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',true);
select record_subscription(:'exp_mid', (select id from plans where gym_id=:'g1' and name='Monthly'), null, null, 'cash', 'test') is not null as recorded;
update plans set price_paise=1 where gym_id=:'g1';
select count(*) plans_with_price_1 from plans where price_paise=1;
rollback;

\echo '=== T6 member d1: QR check-in sequence'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select set_config('request.jwt.claims','{"email":"x"}',true);
select checkin_via_qr('ironforge-kukatpally','WRONGKEY')->>'status' as wrong_key;
select checkin_via_qr('ironforge-kukatpally',:'k1')->>'status' as first_scan;
select checkin_via_qr('ironforge-kukatpally',:'k1')->>'status' as second_scan;
select checkin_via_qr('pulse-arena-madhapur',(select checkin_key from gym_secrets where gym_id=:'g2'))->>'status' as other_gym_not_member;
\echo 'member reads gym_secrets (expect 0) and direct checkin insert (expect error)'
select count(*) from gym_secrets;
insert into checkins(gym_id,member_id,user_id) values (:'g1',:'mid','00000000-0000-0000-0000-0000000000d1');
select my_stats();
rollback;

\echo '=== T7 expired member d2 scan (expect expired)'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d2',true);
select checkin_via_qr('ironforge-kukatpally',:'k1')->>'status' as expired_scan;
rollback;

\echo '=== T8 privacy: member writes workout; desk/owner/admin cannot read it'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
insert into workout_sessions(user_id,title) values ('00000000-0000-0000-0000-0000000000d1','Push day');
insert into meal_logs(user_id,meal_type,name,calories) values ('00000000-0000-0000-0000-0000000000d1','lunch','Rice',205);
select count(*) own_sessions from workout_sessions;
insert into workout_sessions(user_id,title) values ('00000000-0000-0000-0000-0000000000d2','spoof');
rollback;
insert into workout_sessions(user_id,title) values ('00000000-0000-0000-0000-0000000000d1','Push day');
insert into meal_logs(user_id,meal_type,name,calories) values ('00000000-0000-0000-0000-0000000000d1','lunch','Rice',205);
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select (select count(*) from workout_sessions) admin_sees_sessions, (select count(*) from meal_logs) admin_sees_meals;
rollback;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
select (select count(*) from workout_sessions) owner_sees_sessions;
rollback;

\echo '=== T9 SHIFT FLOW d1: gym1 -> gym2'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select request_shift(:'mid', :'g2', 'Closer to office') as req \gset
commit;
\echo 'duplicate pending request (expect unique violation)'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select request_shift(:'mid', :'g2', 'again');
rollback;
\echo 'desk2 (destination) tries to approve (expect forbidden); desk1 approves'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c2',true);
select decide_shift(:'req', true, 'x');
rollback;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',true);
select decide_shift(:'req', true, 'All the best');
commit;
select state, removed_reason from members where id=:'mid';
select gym_id=:'g2' as at_gym2, state, notes from members where user_id='00000000-0000-0000-0000-0000000000d1' and gym_id=:'g2';
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select checkin_via_qr('ironforge-kukatpally',:'k1')->>'status' as old_gym_scan;
select checkin_via_qr('pulse-arena-madhapur',(select k from (select checkin_key k from public.gym_secrets where gym_id=:'g2') z))->>'status' as new_gym_before_plan;
commit;
select checkin_key as k2 from gym_secrets where gym_id=:'g2' \gset
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select checkin_via_qr('pulse-arena-madhapur',:'k2')->>'status' as new_gym_before_plan;
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c2',true);
select record_subscription((select id from members where user_id='00000000-0000-0000-0000-0000000000d1' and gym_id=:'g2'),(select id from plans where gym_id=:'g2' and name='Monthly'),null,null,'upi','shift activation') is not null as activated;
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select checkin_via_qr('pulse-arena-madhapur',:'k2')->>'status' as new_gym_after_plan;
select status from shift_requests where id=:'req';
select my_stats()->>'total_visits' as visits_kept_across_gyms;
commit;

\echo '=== T10 anon cannot call RPCs / read tables'
begin; set local role anon; select checkin_via_qr('x','y'); rollback;
begin; set local role anon; select count(*) from gyms; rollback;

\echo '=== T11 analytics'
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select name, active_members, expiring_7d, checkins_today, checkins_30d, shifted_in_30d, shifted_out_30d from platform_overview();
rollback;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
select count(*) at_risk from gym_at_risk(:'g1');
select * from gym_peak_hours(:'g1') order by visits desc limit 3;
rollback;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
select remove_member((select id from members where gym_id=:'g1' and state='active' limit 1),'Moved city');
select action, count(*) from audit_events group by 1 order by 1;
rollback;
