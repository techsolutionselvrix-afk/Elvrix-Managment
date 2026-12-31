-- ELVRIX MANAGEMENT: database schema for Supabase (PostgreSQL)
-- Run once in the Supabase SQL editor, on an empty project.

-- 1. TYPES AND TABLES
create type public.app_role as enum ('founder', 'member');
create type public.attendance_status as enum ('pending', 'present', 'absent');

create table public.settings (
  id boolean primary key default true check (id),      -- only one row can exist
  site_open time not null default '10:30',
  site_close time not null default '20:00',
  checkin_start time not null default '11:00',
  checkin_end time not null default '11:30',
  finalize_at time not null default '19:30',
  working_days int[] not null default '{1,2,3,4,5,6}', -- 1 = Monday, 7 = Sunday
  idea_cycle_days int not null default 14,
  launch_date date not null default (now() at time zone 'Asia/Kolkata')::date
);
insert into public.settings default values;

create table public.holidays (day date primary key, name text not null);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  description text,
  created_at timestamptz not null default now()
);

create sequence public.team_id_seq;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  team_id text not null unique,                        -- ELX-001, used to log in
  role public.app_role not null default 'member',
  full_name text not null,
  designation text,
  contact_email text,
  phone text,
  avatar_path text,
  group_id uuid references public.groups(id) on delete restrict,
  joined_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  is_active boolean not null default true,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  check (role = 'founder' or group_id is not null)     -- every member has a group
);
create unique index one_founder on public.profiles (role) where role = 'founder';
create index on public.profiles (group_id);

create table public.attendance (
  user_id uuid not null references public.profiles(id),
  work_date date not null,
  status public.attendance_status not null,
  checked_in_at timestamptz,
  confirmed_at timestamptz,
  set_by_founder boolean not null default false,
  primary key (user_id, work_date)
);
create index on public.attendance (work_date);

create table public.finalized_days (
  work_date date primary key,
  finalized_at timestamptz not null default now()
);

create table public.attendance_changes (              -- history of founder changes
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id),
  work_date date not null,
  old_status public.attendance_status,
  new_status public.attendance_status not null,
  reason text not null,
  changed_by uuid not null references public.profiles(id),
  changed_at timestamptz not null default now()
);

create table public.work_updates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  work_date date not null,
  title text not null,
  note text,
  follow_up_on date,                                   -- when to talk to them again
  follow_up_note text,                                 -- whom to talk to
  created_at timestamptz not null default now()
);
create index on public.work_updates (user_id, work_date desc);

create table public.work_files (
  id uuid primary key default gen_random_uuid(),
  update_id uuid not null references public.work_updates(id) on delete cascade,
  path text not null unique,
  file_name text not null
);
create index on public.work_files (update_id);

create table public.project_ideas (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles(id),
  title text not null,
  description text not null,
  market_need text not null,                           -- why the market will want it
  profit_plan text not null,                           -- how Elvrix earns from it
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.project_ideas (author_id, created_at desc);

create table public.payouts (                          -- money paid to a person
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  amount numeric(12,2) not null check (amount > 0),
  paid_on date not null,
  note text,
  created_at timestamptz not null default now()
);
create index on public.payouts (user_id);

create table public.company_transactions (             -- never put salaries here
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('income', 'expense')),
  amount numeric(12,2) not null check (amount > 0),
  happened_on date not null,
  note text not null,
  created_at timestamptz not null default now()
);

-- 2. HELPERS. app_now() is the only clock in the system.
create function public.app_now() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;

create function public.ist_today() returns date
language sql stable set search_path = '' as
$$ select (public.app_now() at time zone 'Asia/Kolkata')::date $$;

create function public.ist_time() returns time
language sql stable set search_path = '' as
$$ select (public.app_now() at time zone 'Asia/Kolkata')::time $$;

create function public.is_founder() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = auth.uid() and role = 'founder' and is_active) $$;

create function public.can_use_app() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p cross join public.settings s
    where p.id = auth.uid() and p.is_active
      and (p.role = 'founder'
           or (public.ist_time() >= s.site_open and public.ist_time() < s.site_close))
  ) $$;

create function public.my_group_id() returns uuid
language sql stable security definer set search_path = '' as
$$ select group_id from public.profiles where id = auth.uid() $$;

create function public.can_view_person(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_use_app() and (
    p_user = auth.uid() or public.is_founder()
    or exists (select 1 from public.profiles
               where id = p_user and group_id = public.my_group_id())) $$;

create function public.is_working_day(p_day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select extract(isodow from p_day)::int = any (s.working_days)
     and not exists (select 1 from public.holidays h where h.day = p_day)
  from public.settings s $$;

-- 3. ATTENDANCE
-- Call after login, on every app load, and at 11:00 if the app is already open.
create function public.check_in() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := public.ist_today();
  s public.settings;
  v_done boolean;
begin
  if not public.can_use_app() then raise exception 'SITE_CLOSED'; end if;
  select * into s from public.settings;
  if public.is_working_day(v_today)
     and public.ist_time() between s.checkin_start and s.checkin_end then
    v_done := public.is_founder() or exists (
      select 1 from public.work_updates
      where user_id = auth.uid() and work_date = v_today);
    insert into public.attendance (user_id, work_date, status, checked_in_at, confirmed_at)
    values (auth.uid(), v_today,
            (case when v_done then 'present' else 'pending' end)::public.attendance_status,
            public.app_now(), case when v_done then public.app_now() end)
    on conflict (user_id, work_date) do nothing;
  end if;
  return coalesce((select status::text from public.attendance
    where user_id = auth.uid() and work_date = v_today), 'not_marked');
end $$;

-- Saves the update and its files together, then confirms pending attendance.
-- p_files: [{"path": "<user id>/<date>/<uuid>.pdf", "file_name": "report.pdf"}]
create function public.submit_work_update(
  p_title text, p_note text default null, p_follow_up_on date default null,
  p_follow_up_note text default null, p_files jsonb default '[]'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  f jsonb;
begin
  if not public.can_use_app() then raise exception 'SITE_CLOSED'; end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'TITLE_REQUIRED'; end if;
  if coalesce(trim(p_note), '') = '' and jsonb_array_length(p_files) = 0 then
    raise exception 'NOTE_OR_FILE_REQUIRED';
  end if;
  insert into public.work_updates (user_id, work_date, title, note, follow_up_on, follow_up_note)
  values (auth.uid(), public.ist_today(), trim(p_title), p_note, p_follow_up_on, p_follow_up_note)
  returning id into v_id;
  for f in select * from jsonb_array_elements(p_files) loop
    if split_part(f->>'path', '/', 1) <> auth.uid()::text or not exists (
      select 1 from storage.objects
      where bucket_id = 'work-files' and name = f->>'path') then
      raise exception 'FILE_NOT_FOUND';
    end if;
    insert into public.work_files (update_id, path, file_name)
    values (v_id, f->>'path', f->>'file_name');
  end loop;
  update public.attendance set status = 'present', confirmed_at = public.app_now()
  where user_id = auth.uid() and work_date = public.ist_today() and status = 'pending'
    and public.ist_time() < (select finalize_at from public.settings);
  return v_id;
end $$;

-- Founder only. Works for any day, before or after the final time.
create function public.set_attendance(
  p_user uuid, p_day date, p_status public.attendance_status, p_reason text
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old public.attendance_status;
begin
  if not public.is_founder() then raise exception 'FOUNDER_ONLY'; end if;
  if p_status = 'pending' then raise exception 'USE_PRESENT_OR_ABSENT'; end if;
  if p_day > public.ist_today() then raise exception 'FUTURE_DATE'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  select status into v_old from public.attendance
    where user_id = p_user and work_date = p_day for update;
  insert into public.attendance (user_id, work_date, status, confirmed_at, set_by_founder)
  values (p_user, p_day, p_status, public.app_now(), true)
  on conflict (user_id, work_date) do update
    set status = excluded.status, confirmed_at = excluded.confirmed_at, set_by_founder = true;
  insert into public.attendance_changes (user_id, work_date, old_status, new_status, reason, changed_by)
  values (p_user, p_day, v_old, p_status, p_reason, auth.uid());
end $$;

-- Runs every 5 minutes. Finalizes the day at 19:30 and logs members out after 20:00.
-- If a run is missed, the next run catches up on the last 7 days.
-- Nobody is marked absent on the day they join.
create function public.run_clock() returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.settings;
  d date;
begin
  select * into s from public.settings;
  for d in
    select g::date from generate_series(
      greatest(s.launch_date, public.ist_today() - 7)::timestamp,
      public.ist_today()::timestamp, interval '1 day') g
    where (g::date < public.ist_today() or public.ist_time() >= s.finalize_at)
      and public.is_working_day(g::date)
      and not exists (select 1 from public.finalized_days f where f.work_date = g::date)
  loop
    update public.attendance set status = 'absent'
      where work_date = d and status = 'pending';
    insert into public.attendance (user_id, work_date, status)
      select id, d, 'absent' from public.profiles where is_active and joined_on < d
      on conflict (user_id, work_date) do nothing;
    insert into public.finalized_days (work_date) values (d);
  end loop;
  if public.ist_time() >= s.site_close or public.ist_time() < s.site_open then
    delete from auth.sessions
      where user_id in (select id from public.profiles where role = 'member');
  end if;
end $$;

-- 4. READS FOR SCREENS
create function public.get_clock() returns jsonb   -- callable before login
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('now', public.app_now(),
    'is_open', public.ist_time() >= s.site_open and public.ist_time() < s.site_close,
    'site_open', s.site_open, 'site_close', s.site_close,
    'checkin_start', s.checkin_start, 'checkin_end', s.checkin_end,
    'finalize_at', s.finalize_at, 'is_working_day', public.is_working_day(public.ist_today()))
  from public.settings s $$;

create function public.attendance_on(p_day date)
returns table (user_id uuid, full_name text, role public.app_role, group_name text,
               status text, checked_in_at timestamptz, set_by_founder boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_founder() then raise exception 'FOUNDER_ONLY'; end if;
  return query
  select p.id, p.full_name, p.role, g.name,
    case when a.status is not null then a.status::text
         when not public.is_working_day(p_day) then 'day_off'
         when p_day = p.joined_on or p_day > public.ist_today() or (p_day = public.ist_today()
              and public.ist_time() <= s.checkin_end) then 'not_marked'
         else 'absent' end,
    a.checked_in_at, coalesce(a.set_by_founder, false)
  from public.profiles p cross join public.settings s
  left join public.groups g on g.id = p.group_id
  left join public.attendance a on a.user_id = p.id and a.work_date = p_day
  where (p.is_active and p.joined_on <= p_day) or a.status is not null
  order by p.role, p.full_name;
end $$;

create function public.founder_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_income numeric; v_expense numeric; v_paid numeric;
begin
  if not public.is_founder() then raise exception 'FOUNDER_ONLY'; end if;
  select coalesce(sum(amount) filter (where kind = 'income'), 0),
         coalesce(sum(amount) filter (where kind = 'expense'), 0)
    into v_income, v_expense from public.company_transactions;
  select coalesce(sum(amount), 0) into v_paid from public.payouts;
  return jsonb_build_object(
    'total_people', (select count(*) from public.profiles where is_active),
    'total_groups', (select count(*) from public.groups),
    'today', (select jsonb_object_agg(status, n) from (
        select status, count(*) n from public.attendance_on(public.ist_today()) group by status) t),
    'my_received', (select coalesce(sum(amount), 0) from public.payouts where user_id = auth.uid()),
    'company_income', v_income, 'company_expense', v_expense, 'paid_to_people', v_paid,
    'company_balance', v_income - v_expense - v_paid);
end $$;

create function public.my_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s public.settings;
begin
  if not public.can_use_app() then raise exception 'SITE_CLOSED'; end if;
  select * into s from public.settings;
  return jsonb_build_object(
    'group_name', (select name from public.groups where id = public.my_group_id()),
    'present_days', (select count(*) from public.attendance where user_id = auth.uid() and status = 'present'),
    'absent_days', (select count(*) from public.attendance where user_id = auth.uid() and status = 'absent'),
    'today_status', coalesce((select status::text from public.attendance
        where user_id = auth.uid() and work_date = public.ist_today()), 'not_marked'),
    'work_updates', (select count(*) from public.work_updates where user_id = auth.uid()),
    'ideas', (select count(*) from public.project_ideas where author_id = auth.uid()),
    'received', (select coalesce(sum(amount), 0) from public.payouts where user_id = auth.uid()),
    'idea_due_on', (select coalesce(
        (max(i.created_at) at time zone 'Asia/Kolkata')::date, p.joined_on) + s.idea_cycle_days
      from public.profiles p left join public.project_ideas i on i.author_id = p.id
      where p.id = auth.uid() group by p.joined_on));
end $$;

-- Everyone sees every idea with its author's name, even across groups.
create function public.list_ideas(p_only_founder boolean default false)
returns table (id uuid, author_id uuid, author_name text, title text, description text,
               market_need text, profit_plan text, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.author_id, p.full_name, i.title, i.description,
         i.market_need, i.profit_plan, i.created_at, i.updated_at
  from public.project_ideas i join public.profiles p on p.id = i.author_id
  where public.can_use_app() and (not p_only_founder or p.role = 'founder')
  order by i.created_at desc $$;

create function public.update_my_profile(
  p_full_name text, p_contact_email text, p_phone text, p_avatar_path text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_use_app() then raise exception 'SITE_CLOSED'; end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'NAME_REQUIRED'; end if;
  update public.profiles set full_name = trim(p_full_name), contact_email = p_contact_email,
    phone = p_phone, avatar_path = p_avatar_path where id = auth.uid();
end $$;

create function public.password_changed() returns void
language sql security definer set search_path = '' as
$$ update public.profiles set must_change_password = false where id = auth.uid() $$;

create function public.next_team_id() returns text   -- called by the server only
language sql security definer set search_path = '' as
$$ select 'ELX-' || lpad(nextval('public.team_id_seq')::text, 3, '0') $$;

create function public.keep_idea_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.author_id := old.author_id;
  new.created_at := old.created_at;
  new.updated_at := public.app_now();
  return new;
end $$;
create trigger keep_idea_author before update on public.project_ideas
  for each row execute function public.keep_idea_author();

-- 5. ROW LEVEL SECURITY. No policy means no access.
alter table public.settings enable row level security;
alter table public.holidays enable row level security;
alter table public.groups enable row level security;
alter table public.profiles enable row level security;
alter table public.attendance enable row level security;
alter table public.finalized_days enable row level security;
alter table public.attendance_changes enable row level security;
alter table public.work_updates enable row level security;
alter table public.work_files enable row level security;
alter table public.project_ideas enable row level security;
alter table public.payouts enable row level security;
alter table public.company_transactions enable row level security;

create policy founder_all on public.settings for all to authenticated
  using ((select public.is_founder())) with check ((select public.is_founder()));
create policy founder_all on public.holidays for all to authenticated
  using ((select public.is_founder())) with check ((select public.is_founder()));
create policy founder_all on public.groups for all to authenticated
  using ((select public.is_founder())) with check ((select public.is_founder()));
create policy founder_all on public.payouts for all to authenticated
  using ((select public.is_founder())) with check ((select public.is_founder()));
create policy founder_all on public.company_transactions for all to authenticated
  using ((select public.is_founder())) with check ((select public.is_founder()));
create policy founder_update on public.profiles for update to authenticated
  using ((select public.is_founder())) with check ((select public.is_founder()));
create policy founder_read on public.attendance_changes for select to authenticated
  using ((select public.is_founder()));

create policy read_holidays on public.holidays for select to authenticated
  using ((select public.can_use_app()));
create policy read_own_group on public.groups for select to authenticated
  using ((select public.can_use_app()) and id = (select public.my_group_id()));
create policy read_people on public.profiles for select to authenticated
  using (public.can_view_person(id));
create policy read_attendance on public.attendance for select to authenticated
  using ((select public.can_use_app()) and (user_id = (select auth.uid()) or (select public.is_founder())));
create policy read_updates on public.work_updates for select to authenticated
  using (public.can_view_person(user_id));
create policy read_files on public.work_files for select to authenticated
  using (exists (select 1 from public.work_updates u where u.id = update_id));
create policy read_own_payouts on public.payouts for select to authenticated
  using ((select public.can_use_app()) and user_id = (select auth.uid()));

create policy read_ideas on public.project_ideas for select to authenticated
  using ((select public.can_use_app()));
create policy add_idea on public.project_ideas for insert to authenticated
  with check ((select public.can_use_app()) and author_id = (select auth.uid()));
create policy edit_idea on public.project_ideas for update to authenticated
  using ((select public.can_use_app()) and (author_id = (select auth.uid()) or (select public.is_founder())));
create policy delete_idea on public.project_ideas for delete to authenticated
  using ((select public.is_founder()));

-- 6. PERMISSIONS
-- New Supabase projects give the API no access to new tables, so it is granted here.
-- A grant opens the door to a table; the policies above decide which rows.
revoke all on all tables in schema public from anon, authenticated;
grant select, update on public.settings, public.profiles to authenticated;
grant select on public.attendance, public.attendance_changes,
  public.work_updates, public.work_files to authenticated;
grant select, insert, update, delete on public.holidays, public.groups,
  public.payouts, public.company_transactions, public.project_ideas to authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update on public.profiles to service_role;

-- Postgres lets everyone run new functions, so close them first.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.get_clock() to anon, authenticated;
grant execute on function
  public.is_founder(), public.can_use_app(), public.my_group_id(), public.can_view_person(uuid),
  public.check_in(), public.submit_work_update(text, text, date, text, jsonb),
  public.set_attendance(uuid, date, public.attendance_status, text),
  public.attendance_on(date), public.founder_dashboard(), public.my_dashboard(),
  public.list_ideas(boolean), public.update_my_profile(text, text, text, text),
  public.password_changed()
  to authenticated;
grant execute on function public.next_team_id() to service_role;

-- 7. FILE STORAGE. Every path starts with the owner's user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', false, 2097152, '{image/jpeg,image/png,image/webp}'),
  ('work-files', 'work-files', false, 10485760, '{application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv}');

create policy upload_own on storage.objects for insert to authenticated with check (
  bucket_id in ('avatars', 'work-files') and (select public.can_use_app())
  and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy read_avatars on storage.objects for select to authenticated using (
  bucket_id = 'avatars' and (select public.can_use_app()));
create policy read_work_files on storage.objects for select to authenticated using (
  bucket_id = 'work-files' and public.can_view_person(((storage.foldername(name))[1])::uuid));

-- 8. SCHEDULE. Supabase Cron.
create extension if not exists pg_cron;
select cron.schedule('elvrix-clock', '*/5 * * * *', 'select public.run_clock()');
