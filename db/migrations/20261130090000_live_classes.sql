-- Live classes: lessons taught on Google Meet.
--
-- An admin schedules a class for a course. The server first asks Google Meet
-- for a meeting space (src/lib/meet.server.ts) and stores its name and link
-- here with the class. Every student with an active enrolment on the course
-- sees the class in the portal and joins through that link from shortly
-- before it starts until it ends.
--
-- Afterwards the server reads Meet's conference records for the space: who
-- joined and for how long, and any recording or transcript. It hands them to
-- record_live_class_sync(), which files each participant and matches them to
-- a student on the course by the name they joined with. A participant the
-- name doesn't settle (a nickname, two students with one name, a guest) stays
-- unmatched until the admin links them by hand. A recording or transcript is
-- hidden from students until the admin shares it.
--
-- Cancelling a class keeps the row, so students see it was called off, and the
-- server locks the Meet space so the old link no longer lets anyone in.
--
--   stateDiagram-v2
--     [*] --> upcoming: scheduled (a Meet space is made)
--     upcoming --> live: starts_at - 15 min (the link opens)
--     live --> ended: ends_at
--     upcoming --> cancelled: admin cancels (the space is locked)
--     ended --> ended: attendance and recordings synced from Meet
--
--   | table                    | student                | instructor | admin |
--   |--------------------------|------------------------|------------|-------|
--   | live_classes             | my_live_classes()      | —          | all   |
--   | live_class_participants  | own minutes, via above | —          | all   |
--   | live_class_recordings    | shared ones, via above | —          | all   |

-- ── tables ──────────────────────────────────────────────────────────────

create table public.live_classes (
  id uuid primary key default gen_random_uuid(),
  course_slug text not null references public.courses (slug),
  title text not null check (char_length(title) between 1 and 160),
  agenda text not null default '' check (char_length(agenda) <= 4000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  -- Meet's resource name for the space ("spaces/abc123") and its join link
  meet_space text not null unique check (meet_space ~ '^spaces/[A-Za-z0-9_-]+$'),
  meet_url text not null check (meet_url ~ '^https://meet\.google\.com/'),
  meet_code text check (char_length(meet_code) <= 40),
  cancelled_at timestamptz,
  -- when attendance and recordings were last read from Meet
  synced_at timestamptz,
  created_by uuid references public.staff (id) default private.uid(),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '8 hours')
);
create index live_classes_course on public.live_classes (course_slug, starts_at);
create index live_classes_starts on public.live_classes (starts_at);

comment on column public.live_classes.meet_space is 'Google Meet''s resource name for the space, spaces/{id}';
comment on column public.live_classes.synced_at is 'when attendance and recordings were last read from Meet';

-- One person in a class, as Meet reports them, across all the times they
-- joined. enrolment_id is who they are on the course, once known.
-- meet_participant is Meet's user (users/{id}) for someone signed in to
-- Google, which stays the same across every meeting held in the class's
-- space; for a guest or phone caller it is the participant's resource name.
create table public.live_class_participants (
  id uuid primary key default gen_random_uuid(),
  live_class_id uuid not null references public.live_classes (id) on delete cascade,
  meet_participant text not null check (char_length(meet_participant) <= 300),
  display_name text not null check (char_length(display_name) <= 300),
  kind text not null check (kind in ('signed_in', 'anonymous', 'phone')),
  first_joined_at timestamptz,
  last_left_at timestamptz,
  minutes integer not null default 0 check (minutes between 0 and 1440),
  enrolment_id uuid references public.enrolments (id) on delete set null,
  -- 'name' when the sync matched them, 'admin' when linked by hand
  matched_by text check (matched_by in ('name', 'admin')),
  unique (live_class_id, meet_participant),
  check ((enrolment_id is null) = (matched_by is null))
);
create index live_class_participants_enrolment on public.live_class_participants (enrolment_id);

-- A recording (a Drive file) or transcript (a Google Doc) Meet made.
create table public.live_class_recordings (
  id uuid primary key default gen_random_uuid(),
  live_class_id uuid not null references public.live_classes (id) on delete cascade,
  kind text not null check (kind in ('recording', 'transcript')),
  -- Meet's resource name for it
  meet_name text not null unique check (char_length(meet_name) <= 300),
  url text check (url ~ '^https://'),
  started_at timestamptz,
  ended_at timestamptz,
  -- students see it only once an admin shares it
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index live_class_recordings_class on public.live_class_recordings (live_class_id);

-- ── rules ───────────────────────────────────────────────────────────────

-- A class stays on its course and keeps its Meet space.
create function private.live_class_before_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.course_slug <> old.course_slug then
    raise exception 'A live class can''t move to another course' using errcode = '23514';
  end if;
  if new.meet_space <> old.meet_space then
    raise exception 'A live class keeps its Meet space' using errcode = '23514';
  end if;
  if old.cancelled_at is not null and new.cancelled_at is not null
     and (new.starts_at <> old.starts_at or new.ends_at <> old.ends_at) then
    raise exception 'This class was cancelled; schedule a new one' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger live_class_before_update before update on public.live_classes
  for each row execute function private.live_class_before_update();

-- A participant can only be linked to an enrolment on the class's course,
-- and a hand-made link is stamped as such.
create function private.live_class_participant_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.enrolment_id is null then
    new.matched_by := null;
    return new;
  end if;
  if not exists (
    select 1 from public.enrolments e
    join public.live_classes c on c.course_slug = e.course_slug
    where e.id = new.enrolment_id and c.id = new.live_class_id
  ) then
    raise exception 'That student isn''t on this class''s course' using errcode = '23514';
  end if;
  new.matched_by := coalesce(new.matched_by, 'admin');
  return new;
end;
$$;

create trigger live_class_participant_before before insert or update on public.live_class_participants
  for each row execute function private.live_class_participant_before();

create trigger audit after insert or update or delete on public.live_classes
  for each row execute function private.audit();

-- ── syncing from Meet ───────────────────────────────────────────────────

-- How a name is compared: case, spacing and accents don't count.
create function private.name_key(p text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(trim(translate(p,
    'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖòóôõöÙÚÛÜùúûüÑñÇç',
    'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuNnCc')), '\s+', ' ', 'g'));
$$;

-- Files what the server read from Meet for one class. p_participants is an
-- array of {meet_participant, display_name, kind, first_joined_at,
-- last_left_at, minutes}; p_recordings of {meet_name, kind, url, started_at,
-- ended_at}. Running it again with newer figures updates them in place. A
-- link the admin made by hand is never overwritten; a participant with no
-- link is matched to the one student on the course with that name, if there
-- is exactly one. Returns how many participants are still unmatched.
create function public.record_live_class_sync(
  p_class uuid,
  p_participants jsonb,
  p_recordings jsonb
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_class public.live_classes;
  v_unmatched integer;
begin
  if not private.is_admin() then
    raise exception 'Only an admin can manage live classes' using errcode = '42501';
  end if;
  select * into v_class from public.live_classes where id = p_class for update;
  if not found then
    raise exception 'No such live class' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_participants, '[]')) <> 'array'
     or jsonb_typeof(coalesce(p_recordings, '[]')) <> 'array' then
    raise exception 'Meet''s figures didn''t arrive as lists' using errcode = '22023';
  end if;

  insert into public.live_class_participants as p
    (live_class_id, meet_participant, display_name, kind, first_joined_at, last_left_at, minutes)
  select p_class, x.meet_participant, coalesce(nullif(trim(x.display_name), ''), 'Unknown'),
         x.kind, x.first_joined_at, x.last_left_at, least(greatest(coalesce(x.minutes, 0), 0), 1440)
  from jsonb_to_recordset(coalesce(p_participants, '[]')) as x (
    meet_participant text, display_name text, kind text,
    first_joined_at timestamptz, last_left_at timestamptz, minutes integer
  )
  on conflict (live_class_id, meet_participant) do update
    set display_name = excluded.display_name,
        kind = excluded.kind,
        first_joined_at = excluded.first_joined_at,
        last_left_at = excluded.last_left_at,
        minutes = excluded.minutes;

  -- match the unlinked by name: one student on the course with that name
  update public.live_class_participants p
     set enrolment_id = m.enrolment_id, matched_by = 'name'
    from (
      select p2.id, min(e.id::text)::uuid as enrolment_id
      from public.live_class_participants p2
      join public.enrolments e on e.course_slug = v_class.course_slug
        and e.status in ('active', 'paused', 'completed')
      join public.students s on s.id = e.student_id
        and private.name_key(s.full_name) = private.name_key(p2.display_name)
      where p2.live_class_id = p_class and p2.enrolment_id is null and p2.kind = 'signed_in'
      group by p2.id
      having count(distinct s.id) = 1
    ) m
   where p.id = m.id;

  insert into public.live_class_recordings as r
    (live_class_id, kind, meet_name, url, started_at, ended_at)
  select p_class, x.kind, x.meet_name, x.url, x.started_at, x.ended_at
  from jsonb_to_recordset(coalesce(p_recordings, '[]')) as x (
    meet_name text, kind text, url text, started_at timestamptz, ended_at timestamptz
  )
  on conflict (meet_name) do update
    set url = excluded.url, started_at = excluded.started_at, ended_at = excluded.ended_at
    where r.live_class_id = p_class;

  update public.live_classes set synced_at = now() where id = p_class;

  select count(*) into v_unmatched from public.live_class_participants
  where live_class_id = p_class and enrolment_id is null;
  return v_unmatched;
end;
$$;

-- ── access ──────────────────────────────────────────────────────────────

grant select, insert, update, delete on
  public.live_classes, public.live_class_participants, public.live_class_recordings
  to authenticated;

alter table public.live_classes enable row level security;
alter table public.live_class_participants enable row level security;
alter table public.live_class_recordings enable row level security;

create policy live_classes_admin on public.live_classes for all to authenticated
  using (private.is_admin()) with check (private.is_admin());
create policy live_class_participants_admin on public.live_class_participants for all to authenticated
  using (private.is_admin()) with check (private.is_admin());
create policy live_class_recordings_admin on public.live_class_recordings for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

revoke execute on function public.record_live_class_sync(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.record_live_class_sync(uuid, jsonb, jsonb) to authenticated;

-- ── what a student can do ───────────────────────────────────────────────

-- The live classes of every course the caller is actively enrolled on, from
-- the last 60 days on. A cancelled class keeps its title and time but not its
-- link. minutes is how long the caller was in it, once synced; recordings are
-- the ones an admin has shared.
create function public.my_live_classes()
returns table (
  id uuid,
  course_slug text,
  course text,
  title text,
  agenda text,
  starts_at timestamptz,
  ends_at timestamptz,
  cancelled boolean,
  meet_url text,
  minutes integer,
  synced boolean,
  recordings jsonb
)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select e.id, e.course_slug from public.enrolments e
    where e.student_id = private.student_id() and e.status = 'active'
  )
  select
    c.id,
    c.course_slug,
    coalesce(co.title, c.course_slug),
    c.title,
    c.agenda,
    c.starts_at,
    c.ends_at,
    c.cancelled_at is not null,
    case when c.cancelled_at is null then c.meet_url end,
    (select sum(p.minutes)::integer from public.live_class_participants p
      where p.live_class_id = c.id and p.enrolment_id in (select m.id from mine m)),
    c.synced_at is not null,
    coalesce((
      select jsonb_agg(jsonb_build_object('kind', r.kind, 'url', r.url, 'started_at', r.started_at)
                       order by r.kind, r.started_at)
      from public.live_class_recordings r
      where r.live_class_id = c.id and r.shared and r.url is not null
    ), '[]'::jsonb)
  from public.live_classes c
  left join public.courses co on co.slug = c.course_slug
  where c.course_slug in (select m.course_slug from mine m)
    and c.ends_at > now() - interval '60 days'
  order by c.starts_at;
$$;

revoke execute on function public.my_live_classes() from public, anon;
grant execute on function public.my_live_classes() to authenticated;
