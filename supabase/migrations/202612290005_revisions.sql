alter table public.problems
  add column next_revision date,
  add column last_revised timestamptz,
  add column revision_step integer not null default 0 check (revision_step between 0 and 11);

create table public.revisions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  problem_id uuid not null,
  outcome text not null check (outcome in ('Remembered', 'Needed some help', 'Could not solve')),
  revised_on date not null,
  next_revision date not null check (next_revision > revised_on),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (owner_id, problem_id) references public.problems(owner_id, id) on delete cascade
);
alter table public.revisions enable row level security;
revoke all on public.revisions from anon, authenticated;
grant select on public.revisions to authenticated;
create policy read_own_revision on public.revisions for select to authenticated
using ((select auth.uid()) = owner_id);
create index revisions_by_problem on public.revisions (owner_id, problem_id, created_at desc);
create index revisions_by_date on public.revisions (owner_id, created_at desc);
create index problems_by_revision on public.problems (owner_id, next_revision, id) where next_revision is not null;

revoke insert, update on public.problems from authenticated;
grant insert (owner_id, topic_id, title, url, difficulty, status, solved_date, approach, code, time_complexity, space_complexity, mistakes, personal_notes)
  on public.problems to authenticated;
grant update (topic_id, title, url, difficulty, status, solved_date, approach, code, time_complexity, space_complexity, mistakes, personal_notes)
  on public.problems to authenticated;

update public.problems p set next_revision = p.solved_date + u.revision_intervals[1]
from public.profiles u where p.owner_id = u.id and p.status = 'Solved';

create function public.schedule_on_solve()
returns trigger language plpgsql set search_path = '' as $$
declare first_interval integer;
begin
  if new.status <> 'Solved' then
    new.next_revision := null;
    new.last_revised := case when tg_op = 'UPDATE' then old.last_revised else null end;
    new.revision_step := 0;
  elsif tg_op = 'INSERT' or old.status <> 'Solved' or
    (new.solved_date is distinct from old.solved_date and old.last_revised is null and old.next_revision is not null) then
    select revision_intervals[1] into strict first_interval from public.profiles where id = new.owner_id;
    new.next_revision := new.solved_date + first_interval;
    new.revision_step := 0;
  end if;
  return new;
end;
$$;
create trigger schedule_problem_revision before insert or update of status, solved_date on public.problems
for each row execute function public.schedule_on_solve();

create function public.record_revision(problem uuid, result text, attempt uuid)
returns date language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  current_problem public.problems;
  preferences public.profiles;
  step integer;
  today date;
  next_day date;
begin
  if caller is null or result not in ('Remembered', 'Needed some help', 'Could not solve') or attempt is null then
    raise exception 'Invalid revision';
  end if;
  select * into strict current_problem from public.problems where owner_id = caller and id = problem for update;
  select next_revision into next_day from public.revisions where owner_id = caller and problem_id = problem and id = attempt;
  if found then return next_day; end if;
  if current_problem.status <> 'Solved' then raise exception 'Solve this problem before scheduling a revision.'; end if;
  select * into strict preferences from public.profiles where id = caller;
  today := (now() at time zone preferences.time_zone)::date;
  step := case result
    when 'Remembered' then least(current_problem.revision_step + 1, cardinality(preferences.revision_intervals) - 1)
    when 'Needed some help' then least(greatest(current_problem.revision_step - 1, 0), cardinality(preferences.revision_intervals) - 1)
    else 0
  end;
  next_day := today + preferences.revision_intervals[step + 1];
  insert into public.revisions (id, owner_id, problem_id, outcome, revised_on, next_revision)
  values (attempt, caller, problem, result, today, next_day);
  update public.problems set next_revision = next_day, last_revised = now(), revision_step = step
  where owner_id = caller and id = problem;
  return next_day;
end;
$$;
revoke all on function public.record_revision(uuid,text,uuid) from public, anon;
grant execute on function public.record_revision(uuid,text,uuid) to authenticated;

create function public.change_revision_date(problem uuid, next_day date)
returns void language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  today date;
begin
  if caller is null then raise exception 'Sign in first'; end if;
  select (now() at time zone time_zone)::date into strict today from public.profiles where id = caller;
  if next_day < today then raise exception 'Choose today or a later date'; end if;
  update public.problems set next_revision = next_day where owner_id = caller and id = problem and status = 'Solved';
  if not found then raise exception 'Solved problem not found'; end if;
end;
$$;
revoke all on function public.change_revision_date(uuid,date) from public, anon;
grant execute on function public.change_revision_date(uuid,date) to authenticated;

create function public.validate_profile_preferences()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.time_zone) then
    raise exception 'Choose a valid time zone';
  end if;
  if new.revision_intervals is distinct from
    array(select distinct days from unnest(new.revision_intervals) days order by days) then
    raise exception 'Revision intervals must be unique and in increasing order';
  end if;
  return new;
end;
$$;
create trigger validate_preferences before insert or update of revision_intervals, time_zone on public.profiles
for each row execute function public.validate_profile_preferences();
