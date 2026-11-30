-- Live classes: the admin schedules them and files what Meet reports; a
-- student sees the classes of the courses they are active on, their own
-- minutes and the shared recordings; nobody else reaches anything.
begin;
create schema tap;
create extension pgtap with schema tap;
grant usage on schema tap to anon, authenticated, worker;
set local search_path = public, tap;
grant anon, authenticated, worker to current_user with inherit false, set true;
select plan(28);

insert into neon_auth."user" (id, name, email, "emailVerified") values
  ('e0000000-0000-0000-0000-000000000001', 'Head', 'head@tests.invalid', true),
  ('e0000000-0000-0000-0000-000000000002', 'Ife', 'ife@tests.invalid', true);
insert into public.staff (id, full_name, email, role) values
  ('e0000000-0000-0000-0000-000000000001', 'Head', 'head@tests.invalid', 'admin'),
  ('e0000000-0000-0000-0000-000000000002', 'Ife', 'ife@tests.invalid', 'instructor');
insert into public.courses (slug, title) values
  ('live-course', 'Live Course'), ('other-live', 'Other Live');
insert into public.students (id, full_name, email) values
  ('e0000000-0000-0000-0000-0000000000a1', 'Adaeze Okafor', 'adaeze@tests.invalid'),
  ('e0000000-0000-0000-0000-0000000000a2', 'Tunde Bello', 'tunde@tests.invalid'),
  ('e0000000-0000-0000-0000-0000000000a3', 'Tunde Bello', 'tunde2@tests.invalid'),
  ('e0000000-0000-0000-0000-0000000000a4', 'Kemi Ade', 'kemi@tests.invalid');
insert into public.enrolments (id, student_id, course_slug, status) values
  ('e0000000-0000-0000-0000-0000000000e1', 'e0000000-0000-0000-0000-0000000000a1', 'live-course', 'active'),
  ('e0000000-0000-0000-0000-0000000000e2', 'e0000000-0000-0000-0000-0000000000a2', 'live-course', 'active'),
  ('e0000000-0000-0000-0000-0000000000e3', 'e0000000-0000-0000-0000-0000000000a3', 'live-course', 'active'),
  ('e0000000-0000-0000-0000-0000000000e4', 'e0000000-0000-0000-0000-0000000000a4', 'other-live', 'active'),
  ('e0000000-0000-0000-0000-0000000000e5', 'e0000000-0000-0000-0000-0000000000a4', 'live-course', 'awaiting_payment');

-- ── as the admin ───────────────────────────────────────────────────────

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "e0000000-0000-0000-0000-000000000001"}', true);

select lives_ok($$
  insert into public.live_classes (id, course_slug, title, starts_at, ends_at, meet_space, meet_url, meet_code) values
    ('e0000000-0000-0000-0000-0000000000c1', 'live-course', 'Week 1: Variables',
     now() - interval '3 hours', now() - interval '1 hour',
     'spaces/aaa111', 'https://meet.google.com/aaa-bbbb-ccc', 'aaa-bbbb-ccc'),
    ('e0000000-0000-0000-0000-0000000000c2', 'live-course', 'Week 2: Loops',
     now() + interval '1 day', now() + interval '1 day 2 hours',
     'spaces/bbb222', 'https://meet.google.com/bbb-cccc-ddd', 'bbb-cccc-ddd'),
    ('e0000000-0000-0000-0000-0000000000c3', 'other-live', 'Other intro',
     now() + interval '2 days', now() + interval '2 days 1 hour',
     'spaces/ccc333', 'https://meet.google.com/ccc-dddd-eee', 'ccc-dddd-eee')
$$, 'the admin schedules live classes');
select is((select created_by from public.live_classes where id = 'e0000000-0000-0000-0000-0000000000c1'),
  'e0000000-0000-0000-0000-000000000001'::uuid, 'which records who scheduled it');

select throws_ok($$
  insert into public.live_classes (course_slug, title, starts_at, ends_at, meet_space, meet_url)
  values ('live-course', 'Backwards', now(), now() - interval '1 hour', 'spaces/x1', 'https://meet.google.com/x')
$$, '23514', null, 'a class ends after it starts');
select throws_ok($$
  insert into public.live_classes (course_slug, title, starts_at, ends_at, meet_space, meet_url)
  values ('live-course', 'Marathon', now(), now() + interval '9 hours', 'spaces/x2', 'https://meet.google.com/x')
$$, '23514', null, 'and lasts no more than eight hours');
select throws_ok($$
  insert into public.live_classes (course_slug, title, starts_at, ends_at, meet_space, meet_url)
  values ('live-course', 'Elsewhere', now(), now() + interval '1 hour', 'spaces/x3', 'https://example.com/x')
$$, '23514', null, 'and is held on Google Meet');
select throws_ok($$
  insert into public.live_classes (course_slug, title, starts_at, ends_at, meet_space, meet_url)
  values ('live-course', 'Twin', now(), now() + interval '1 hour', 'spaces/aaa111', 'https://meet.google.com/x')
$$, '23505', null, 'one class per Meet space');
select throws_ok($$ update public.live_classes set course_slug = 'other-live' where id = 'e0000000-0000-0000-0000-0000000000c2' $$,
  '23514', null, 'a class stays on its course');
select throws_ok($$ update public.live_classes set meet_space = 'spaces/zzz' where id = 'e0000000-0000-0000-0000-0000000000c2' $$,
  '23514', null, 'and keeps its Meet space');
select lives_ok($$ update public.live_classes set starts_at = starts_at + interval '1 hour', ends_at = ends_at + interval '1 hour'
  where id = 'e0000000-0000-0000-0000-0000000000c2' $$, 'but can be moved to another time');

select is(public.record_live_class_sync('e0000000-0000-0000-0000-0000000000c1',
  '[{"meet_participant": "conferenceRecords/r1/participants/p1", "display_name": "adaeze  OKAFOR", "kind": "signed_in",
     "first_joined_at": "2026-01-01T10:00:00Z", "last_left_at": "2026-01-01T11:00:00Z", "minutes": 55},
    {"meet_participant": "conferenceRecords/r1/participants/p2", "display_name": "Tunde Bello", "kind": "signed_in", "minutes": 40},
    {"meet_participant": "conferenceRecords/r1/participants/p3", "display_name": "Kemi Ade", "kind": "signed_in", "minutes": 30},
    {"meet_participant": "conferenceRecords/r1/participants/p4", "display_name": "Guest", "kind": "anonymous", "minutes": 5}]',
  '[{"meet_name": "conferenceRecords/r1/recordings/x", "kind": "recording", "url": "https://drive.google.com/file/d/x/view"},
    {"meet_name": "conferenceRecords/r1/transcripts/y", "kind": "transcript", "url": "https://docs.google.com/document/d/y"}]'),
  3, 'syncing from Meet files everyone and reports who is unmatched');
select is((select enrolment_id from public.live_class_participants where meet_participant = 'conferenceRecords/r1/participants/p1'),
  'e0000000-0000-0000-0000-0000000000e1'::uuid, 'a student is matched by name, whatever the case and spacing');
select is((select enrolment_id from public.live_class_participants where meet_participant = 'conferenceRecords/r1/participants/p2'),
  null, 'two students with one name are left for the admin');
select is((select enrolment_id from public.live_class_participants where meet_participant = 'conferenceRecords/r1/participants/p3'),
  null, 'as is a student who isn''t active on this course');
select is((select count(*)::int from public.live_classes where synced_at is not null), 1, 'the class is stamped as synced');

select throws_ok($$ update public.live_class_participants set enrolment_id = 'e0000000-0000-0000-0000-0000000000e4'
  where meet_participant = 'conferenceRecords/r1/participants/p3' $$,
  '23514', 'That student isn''t on this class''s course', 'a participant is only linked to someone on the course');
update public.live_class_participants set enrolment_id = 'e0000000-0000-0000-0000-0000000000e2'
  where meet_participant = 'conferenceRecords/r1/participants/p2';
select is((select matched_by from public.live_class_participants where meet_participant = 'conferenceRecords/r1/participants/p2'),
  'admin', 'the admin links one by hand');

select is(public.record_live_class_sync('e0000000-0000-0000-0000-0000000000c1',
  '[{"meet_participant": "conferenceRecords/r1/participants/p1", "display_name": "Adaeze Okafor", "kind": "signed_in", "minutes": 58},
    {"meet_participant": "conferenceRecords/r1/participants/p2", "display_name": "Tunde Bello", "kind": "signed_in", "minutes": 45}]',
  '[]'), 2, 'syncing again updates the figures');
select is((select minutes from public.live_class_participants where meet_participant = 'conferenceRecords/r1/participants/p1'),
  58, 'in place');
select is((select matched_by from public.live_class_participants where meet_participant = 'conferenceRecords/r1/participants/p2'),
  'admin', 'and keeps the admin''s link');

update public.live_class_recordings set shared = true where kind = 'recording';
update public.live_classes set cancelled_at = now() where id = 'e0000000-0000-0000-0000-0000000000c2';
select throws_ok($$ update public.live_classes set starts_at = starts_at + interval '1 hour', ends_at = ends_at + interval '1 hour'
  where id = 'e0000000-0000-0000-0000-0000000000c2' $$, '23514', null, 'a cancelled class can''t be moved');

-- ── as an instructor ───────────────────────────────────────────────────

select set_config('request.jwt.claims', '{"sub": "e0000000-0000-0000-0000-000000000002"}', true);
select is((select count(*)::int from public.live_classes) + (select count(*)::int from public.live_class_participants)
  + (select count(*)::int from public.live_class_recordings), 0, 'an instructor sees no live classes');
select throws_ok($$ select public.record_live_class_sync('e0000000-0000-0000-0000-0000000000c1', '[]', '[]') $$,
  '42501', null, 'and can''t sync one');
select is((select count(*)::int from public.my_live_classes()), 0, 'my_live_classes() gives staff nothing');

-- ── as a student (Adaeze) ──────────────────────────────────────────────

reset role;
select set_config('request.jwt.claims', '{"sub": "e0000000-0000-0000-0000-000000000001"}', true);
select public.set_student_login('e0000000-0000-0000-0000-0000000000a1', repeat('h', 64));
select set_config('test.adaeze', (select auth_user_id::text from public.students
  where id = 'e0000000-0000-0000-0000-0000000000a1'), true);
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.adaeze'))::text, true);

select is((select count(*)::int from public.live_classes) + (select count(*)::int from public.live_class_participants),
  0, 'a student reads no table directly');
select is((select array_agg(title order by starts_at) from public.my_live_classes()),
  array['Week 1: Variables', 'Week 2: Loops'], 'a student sees their own courses'' classes only');
select is((select minutes from public.my_live_classes() where title = 'Week 1: Variables'), 58,
  'with how long they were in each');
select is((select meet_url from public.my_live_classes() where title = 'Week 2: Loops'), null,
  'a cancelled class gives no link');
select is((select jsonb_array_length(recordings) from public.my_live_classes() where title = 'Week 1: Variables'), 1,
  'and only the shared recordings');

select * from finish();
rollback;
