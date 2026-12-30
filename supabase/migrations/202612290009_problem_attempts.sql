create table public.problem_attempts (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  problem_id uuid not null,
  code text not null check (char_length(code) <= 30000 and btrim(code) <> ''),
  created_at timestamptz not null default now(),
  foreign key (owner_id, problem_id) references public.problems(owner_id, id) on delete cascade
);
create index attempts_by_problem on public.problem_attempts (owner_id, problem_id, created_at desc, id desc);
alter table public.problem_attempts enable row level security;
revoke all on public.problem_attempts from anon, authenticated;
grant select, insert on public.problem_attempts to authenticated;
create policy own_problem_attempts on public.problem_attempts to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create function public.save_problem_attempt(
  problem uuid, attempt uuid, snippet text, notes text, reminders text
)
returns table (id uuid, code text, created_at timestamptz)
language plpgsql set search_path = '' as $$
declare
  account uuid := auth.uid();
  inserted uuid;
begin
  if account is null or attempt is null then raise exception 'Invalid attempt'; end if;
  perform 1 from public.problems p
    where p.owner_id = account and p.id = problem and p.practice_number is not null for update;
  if not found then raise exception 'Problem is unavailable'; end if;

  insert into public.problem_attempts as a (id, problem_id, code) values (attempt, problem, snippet)
  on conflict on constraint problem_attempts_pkey do nothing returning a.id into inserted;
  if inserted is not null then
    update public.problems p set code = snippet, personal_notes = notes, mistakes = reminders
    where p.owner_id = account and p.id = problem;
  end if;

  return query select a.id, a.code, a.created_at from public.problem_attempts a
    where a.owner_id = account and a.problem_id = problem and a.id = attempt;
  if not found then raise exception 'Attempt is unavailable'; end if;
end;
$$;
revoke all on function public.save_problem_attempt(uuid,uuid,text,text,text) from public, anon;
grant execute on function public.save_problem_attempt(uuid,uuid,text,text,text) to authenticated;
