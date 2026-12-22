-- AlphaLearn accounts: profiles, synced progress, days played and the admin view.
-- Run once in the Supabase SQL editor (or with `psql -f`). Every table has row level security,
-- and players reach the data only through the grants, policies and functions below.

-- Supabase grants everything in `public` to anon and authenticated by default, tables and
-- functions alike. Each object below has that taken away first, so its grants are the whole list.

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text,
  email text,
  created_at timestamptz default now(),
  last_seen_at timestamptz
);

create table public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  summary jsonb not null,
  version int not null,
  updated_at timestamptz default now()
);

-- One row per player and day played. `day` is the player's own local date.
create table public.activity (
  user_id uuid references auth.users (id) on delete cascade,
  day date,
  primary key (user_id, day)
);

-- Emails of the people who may open the admin page. Edited only from the SQL editor.
create table public.admins (
  email text primary key
);

alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.activity enable row level security;
alter table public.admins enable row level security;

revoke all on table public.profiles, public.progress, public.activity, public.admins from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Profiles: a player reads their own row and may only move their own last_seen_at.
-- ---------------------------------------------------------------------------------------------

grant select on table public.profiles to authenticated;
grant update (last_seen_at) on table public.profiles to authenticated;

create policy "profiles: read own row" on public.profiles
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "profiles: update own row" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Progress: a player reads their own row; writes go only through push_progress.
-- ---------------------------------------------------------------------------------------------

grant select on table public.progress to authenticated;

create policy "progress: read own row" on public.progress
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Activity: a player adds their own days, within about a year back and a day ahead (the
-- player's local date can be a day past the server's). The app inserts with ON CONFLICT DO
-- NOTHING, which needs to see the player's existing rows, so they may read their own rows too.
-- Nobody updates or deletes through the API.
-- ---------------------------------------------------------------------------------------------

grant select, insert on table public.activity to authenticated;

create policy "activity: read own rows" on public.activity
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "activity: add own rows" on public.activity
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and day between current_date - 400 and current_date + 1
  );

-- Admins: no grants and no policies, so the API can't reach the table at all.

-- ---------------------------------------------------------------------------------------------
-- A profile for every new account, filled from the Google sign-in.
-- ---------------------------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.email
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts made before this script ran get a profile too.
insert into public.profiles (user_id, name, email)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'), u.email
from auth.users u
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------------------------
-- push_progress: save the signed-in player's progress if nobody saved since they last pulled.
-- Returns the new version, or null when the stored version is not p_expected. A state over
-- 500 kB or a summary over 20 kB is refused (a real one is a small fraction of that).
-- ---------------------------------------------------------------------------------------------

create function public.push_progress(p_state jsonb, p_summary jsonb, p_expected int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_version int;
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  if p_state is null or p_summary is null or p_expected is null then
    raise exception 'missing progress';
  end if;
  if pg_column_size(p_state) > 500000 or pg_column_size(p_summary) > 20000 then
    raise exception 'progress too large';
  end if;

  if p_expected = 0 then
    insert into public.progress (user_id, state, summary, version, updated_at)
    values (v_user, p_state, p_summary, 1, now())
    on conflict (user_id) do nothing
    returning version into v_version;
  else
    update public.progress
    set state = p_state, summary = p_summary, version = version + 1, updated_at = now()
    where user_id = v_user and version = p_expected
    returning version into v_version;
  end if;

  return v_version;
end;
$$;

revoke execute on function public.push_progress(jsonb, jsonb, int) from public, anon;
grant execute on function public.push_progress(jsonb, jsonb, int) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Admin check and the admin view. An admin is a listed email signed in with Google, so an
-- email/password account someone made with an admin's address is not one.
-- ---------------------------------------------------------------------------------------------

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(auth.jwt() ->> 'email')
  )
  and (coalesce(auth.jwt() -> 'app_metadata' ->> 'provider', '') = 'google'
       or coalesce(auth.jwt() -> 'app_metadata' -> 'providers', '[]'::jsonb) ? 'google');
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Every player with a profile, with their summary (null until they first save progress).
create function public.admin_players()
returns table (user_id uuid, name text, email text, last_seen_at timestamptz, summary jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'not an admin';
  end if;

  return query
    select p.user_id, p.name, p.email, p.last_seen_at, g.summary
    from public.profiles p
    left join public.progress g on g.user_id = p.user_id
    order by p.last_seen_at desc nulls last, p.created_at;
end;
$$;

revoke execute on function public.admin_players() from public, anon;
grant execute on function public.admin_players() to authenticated;

-- Players active on each day from p_from ('YYYY-MM-DD', the admin's own local start day) on,
-- oldest day first. `day` comes back as 'YYYY-MM-DD' text.
create function public.admin_activity(p_from text)
returns table (day text, players int)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_from date;
begin
  if not public.is_admin() then
    raise exception 'not an admin';
  end if;
  if p_from is null or p_from !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'p_from must be a date as YYYY-MM-DD';
  end if;
  begin
    v_from := p_from::date;
  exception when others then
    raise exception 'p_from must be a date as YYYY-MM-DD';
  end;
  -- '2026-02-30' does not cast; a date that did cast must read back as given.
  if to_char(v_from, 'YYYY-MM-DD') <> p_from then
    raise exception 'p_from must be a date as YYYY-MM-DD';
  end if;

  return query
    select to_char(a.day, 'YYYY-MM-DD'), count(distinct a.user_id)::int
    from public.activity a
    where a.day >= v_from
    group by a.day
    order by a.day;
end;
$$;

revoke execute on function public.admin_activity(text) from public, anon;
grant execute on function public.admin_activity(text) to authenticated;
