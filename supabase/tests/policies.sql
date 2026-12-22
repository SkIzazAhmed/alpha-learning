-- Checks that players can reach only their own data and that only admins get the admin view.
--
-- How to run: after 0001_accounts.sql, paste this whole file into the Supabase SQL editor and
-- press Run (or: psql "<connection string>" -v ON_ERROR_STOP=1 -f supabase/tests/policies.sql).
-- It makes two test players, A (an admin) and B, inside one transaction and rolls everything
-- back at the end, so nothing is left behind. If it finishes without an error, every check
-- passed; a failed check stops the script with an error starting "FAIL:" that says which one.

begin;

-- Two test accounts. The trigger on auth.users gives each a profile.
insert into auth.users (id, aud, role, email, raw_user_meta_data)
values
  ('00000000-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'policy-test-a@example.com',
   '{"full_name": "Policy Test A"}'),
  ('00000000-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'policy-test-b@example.com',
   '{"full_name": "Policy Test B"}');

insert into public.admins (email) values ('Policy-Test-A@example.com');

do $$
begin
  if (select count(*) from public.profiles
      where user_id in ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b')
        and name like 'Policy Test _' and email like 'policy-test-_@example.com') <> 2 then
    raise exception 'FAIL: on_auth_user_created did not fill both profiles';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Signed out (anon): no data and no functions.
-- ---------------------------------------------------------------------------------------------

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);

do $$
begin
  begin
    perform public.push_progress('{}', '{}', 0);
    raise exception 'FAIL: anon called push_progress';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.is_admin();
    raise exception 'FAIL: anon called is_admin';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.progress;
    raise exception 'FAIL: anon read progress';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.profiles;
    raise exception 'FAIL: anon read profiles';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Player A saves progress and logs a day.
-- ---------------------------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000a", "email": "policy-test-a@example.com", "role": "authenticated",
   "app_metadata": {"provider": "google"}}', true);

do $$
begin
  if public.push_progress('{"fund": 1}', '{"fund": 1}', 0) is distinct from 1 then
    raise exception 'FAIL: first push did not return version 1';
  end if;
  if public.push_progress('{"fund": 2}', '{"fund": 2}', 0) is not null then
    raise exception 'FAIL: a second first push was not refused';
  end if;
  if public.push_progress('{"fund": 2}', '{"fund": 2}', 5) is not null then
    raise exception 'FAIL: a push with the wrong version was not refused';
  end if;
  if public.push_progress('{"fund": 2}', '{"fund": 2}', 1) is distinct from 2 then
    raise exception 'FAIL: push with the right version did not return version 2';
  end if;
  if (select state ->> 'fund' from public.progress) is distinct from '2' then
    raise exception 'FAIL: A cannot read their own progress';
  end if;

  -- Oversized progress is refused, and the row is left as it was.
  begin
    perform public.push_progress(
      jsonb_build_object('big', (select string_agg(md5(i::text), '') from generate_series(1, 16000) i)), '{}', 2);
    raise exception 'FAIL: a state over 500 kB was saved';
  exception when raise_exception then
    if sqlerrm <> 'progress too large' then raise; end if;
  end;
  begin
    perform public.push_progress('{}',
      jsonb_build_object('big', (select string_agg(md5(i::text), '') from generate_series(1, 700) i)), 2);
    raise exception 'FAIL: a summary over 20 kB was saved';
  exception when raise_exception then
    if sqlerrm <> 'progress too large' then raise; end if;
  end;
  if (select version from public.progress) is distinct from 2 then
    raise exception 'FAIL: a refused push changed the row';
  end if;

  insert into public.activity (user_id, day) values ('00000000-0000-4000-8000-00000000000a', current_date);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Player B: only their own rows, and no admin view.
-- ---------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000b", "email": "policy-test-b@example.com", "role": "authenticated",
   "app_metadata": {"provider": "google"}}', true);

do $$
declare
  n int;
begin
  -- Reading
  if exists (select 1 from public.progress where user_id = '00000000-0000-4000-8000-00000000000a') then
    raise exception 'FAIL: B can read A''s progress';
  end if;
  if exists (select 1 from public.profiles where user_id = '00000000-0000-4000-8000-00000000000a') then
    raise exception 'FAIL: B can read A''s profile';
  end if;
  if exists (select 1 from public.activity where user_id = '00000000-0000-4000-8000-00000000000a') then
    raise exception 'FAIL: B can read A''s activity';
  end if;
  if (select count(*) from public.profiles) <> 1 then
    raise exception 'FAIL: B does not see exactly their own profile';
  end if;
  begin
    perform 1 from public.admins;
    raise exception 'FAIL: B can read admins';
  exception when insufficient_privilege then null;
  end;

  -- push_progress only ever writes the caller's row: B pushing A's version makes no change to A.
  if public.push_progress('{"fund": 99}', '{"fund": 99}', 2) is not null then
    raise exception 'FAIL: B''s push with A''s version was not refused';
  end if;
  if public.push_progress('{"fund": 5}', '{"fund": 5}', 0) is distinct from 1 then
    raise exception 'FAIL: B''s own first push did not return version 1';
  end if;

  -- Writing progress directly
  begin
    update public.progress set state = '{"fund": 99}' where user_id = '00000000-0000-4000-8000-00000000000a';
    raise exception 'FAIL: B can update progress directly';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.progress (user_id, state, summary, version)
    values ('00000000-0000-4000-8000-00000000000a', '{}', '{}', 9);
    raise exception 'FAIL: B can insert progress directly';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.progress;
    raise exception 'FAIL: B can delete progress';
  exception when insufficient_privilege then null;
  end;

  -- Profiles: last_seen_at on their own row only
  update public.profiles set last_seen_at = now() where user_id = '00000000-0000-4000-8000-00000000000b';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'FAIL: B cannot update their own last_seen_at';
  end if;
  update public.profiles set last_seen_at = now() where user_id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics n = row_count;
  if n <> 0 then
    raise exception 'FAIL: B can update A''s last_seen_at';
  end if;
  begin
    update public.profiles set name = 'Someone else' where user_id = '00000000-0000-4000-8000-00000000000b';
    raise exception 'FAIL: B can change their profile name';
  exception when insufficient_privilege then null;
  end;

  -- Activity: own rows, added the way the app adds them (ON CONFLICT DO NOTHING, twice)
  insert into public.activity (user_id, day) values ('00000000-0000-4000-8000-00000000000b', current_date)
  on conflict (user_id, day) do nothing;
  insert into public.activity (user_id, day) values ('00000000-0000-4000-8000-00000000000b', current_date)
  on conflict (user_id, day) do nothing;
  insert into public.activity (user_id, day) values ('00000000-0000-4000-8000-00000000000b', current_date - 40)
  on conflict (user_id, day) do nothing;
  if (select count(*) from public.activity) <> 2 then
    raise exception 'FAIL: B''s own activity rows are not as added';
  end if;
  -- Days are kept to about a year back and one day ahead.
  begin
    insert into public.activity (user_id, day) values ('00000000-0000-4000-8000-00000000000b', current_date - 401);
    raise exception 'FAIL: B can add a day more than 400 days back';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.activity (user_id, day) values ('00000000-0000-4000-8000-00000000000b', current_date + 2);
    raise exception 'FAIL: B can add a day two days ahead';
  exception when insufficient_privilege then null;
  end;
  insert into public.activity (user_id, day) values ('00000000-0000-4000-8000-00000000000b', current_date - 400);
  insert into public.activity (user_id, day) values ('00000000-0000-4000-8000-00000000000b', current_date + 1);
  begin
    insert into public.activity (user_id, day) values ('00000000-0000-4000-8000-00000000000a', current_date - 1);
    raise exception 'FAIL: B can add activity for A';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.activity set day = current_date - 2;
    raise exception 'FAIL: B can update activity';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.activity;
    raise exception 'FAIL: B can delete activity';
  exception when insufficient_privilege then null;
  end;

  -- Admin view
  if public.is_admin() then
    raise exception 'FAIL: B is reported as an admin';
  end if;
  begin
    perform * from public.admin_players();
    raise exception 'FAIL: admin_players returned data to a non-admin';
  exception when raise_exception then
    if sqlerrm <> 'not an admin' then raise; end if;
  end;
  begin
    perform * from public.admin_activity(to_char(current_date - 29, 'YYYY-MM-DD'));
    raise exception 'FAIL: admin_activity returned data to a non-admin';
  exception when raise_exception then
    if sqlerrm <> 'not an admin' then raise; end if;
  end;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Signed in but with no user id in the token: push_progress refuses.
-- ---------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"role": "authenticated"}', true);

do $$
begin
  begin
    perform public.push_progress('{}', '{}', 0);
    raise exception 'FAIL: push_progress ran without a user id';
  exception when raise_exception then
    if sqlerrm <> 'not signed in' then raise; end if;
  end;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Player A is an admin (the admins row differs only in letter case).
-- ---------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000a", "email": "policy-test-a@example.com", "role": "authenticated",
   "app_metadata": {"provider": "google"}}', true);

do $$
begin
  if not public.is_admin() then
    raise exception 'FAIL: A is not reported as an admin';
  end if;
  if (select count(*) from public.admin_players()
      where user_id in ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b')) <> 2 then
    raise exception 'FAIL: admin_players does not list both players';
  end if;
  if (select summary ->> 'fund' from public.admin_players()
      where user_id = '00000000-0000-4000-8000-00000000000a') is distinct from '2' then
    raise exception 'FAIL: admin_players does not return A''s summary';
  end if;
  if (select email from public.admin_players()
      where user_id = '00000000-0000-4000-8000-00000000000b') is distinct from 'policy-test-b@example.com' then
    raise exception 'FAIL: admin_players does not return B''s email';
  end if;
  -- Today: A and B played (B's days 40 and 400 days ago are before the window's start).
  if coalesce((select players from public.admin_activity(to_char(current_date - 29, 'YYYY-MM-DD'))
               where day = to_char(current_date, 'YYYY-MM-DD')), 0) < 2 then
    raise exception 'FAIL: admin_activity does not count both players today';
  end if;
  if exists (select 1 from public.admin_activity(to_char(current_date - 29, 'YYYY-MM-DD'))
             where day < to_char(current_date - 29, 'YYYY-MM-DD')) then
    raise exception 'FAIL: admin_activity returns days before the start day';
  end if;
  -- The start day is the admin's own: one day later leaves out the day before it.
  if not exists (select 1 from public.admin_activity(to_char(current_date - 40, 'YYYY-MM-DD'))
                 where day = to_char(current_date - 40, 'YYYY-MM-DD')) then
    raise exception 'FAIL: admin_activity leaves out its start day';
  end if;
  if exists (select 1 from public.admin_activity(to_char(current_date - 39, 'YYYY-MM-DD'))
             where day = to_char(current_date - 40, 'YYYY-MM-DD')) then
    raise exception 'FAIL: admin_activity returns the day before its start day';
  end if;
  -- A start day that is not a date is refused.
  declare
    bad text;
  begin
    foreach bad in array array['30', '2026-12', '2026-13-01', '2026-02-30', '2026-12-01x', ''] loop
      begin
        perform * from public.admin_activity(bad);
        raise exception 'FAIL: admin_activity took % as a start day', bad;
      exception when raise_exception then
        if sqlerrm <> 'p_from must be a date as YYYY-MM-DD' then raise; end if;
      end;
    end loop;
    begin
      perform * from public.admin_activity(null);
      raise exception 'FAIL: admin_activity took null as a start day';
    exception when raise_exception then
      if sqlerrm <> 'p_from must be a date as YYYY-MM-DD' then raise; end if;
    end;
  end;
  -- Admins still can't read the admins table itself.
  begin
    perform 1 from public.admins;
    raise exception 'FAIL: an admin can read the admins table';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- A's email signed in another way (email and password, not Google) is not an admin.
-- ---------------------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000a", "email": "policy-test-a@example.com", "role": "authenticated",
   "app_metadata": {"provider": "email"}}', true);

do $$
begin
  if public.is_admin() then
    raise exception 'FAIL: an admin email signed in with provider email is an admin';
  end if;
  begin
    perform * from public.admin_players();
    raise exception 'FAIL: admin_players returned data to a non-Google sign-in';
  exception when raise_exception then
    if sqlerrm <> 'not an admin' then raise; end if;
  end;
end;
$$;

select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000a", "email": "policy-test-a@example.com", "role": "authenticated"}', true);

do $$
begin
  if public.is_admin() then
    raise exception 'FAIL: an admin email with no sign-in provider is an admin';
  end if;
end;
$$;

select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-00000000000a", "email": "policy-test-a@example.com", "role": "authenticated",
   "app_metadata": {"provider": "google"}}', true);

-- A player who has never saved progress still shows up, with no summary.
reset role;
delete from public.progress where user_id = '00000000-0000-4000-8000-00000000000b';
set local role authenticated;

do $$
begin
  if not exists (select 1 from public.admin_players()
                 where user_id = '00000000-0000-4000-8000-00000000000b' and summary is null) then
    raise exception 'FAIL: admin_players leaves out players with no progress';
  end if;
end;
$$;

reset role;
rollback;
