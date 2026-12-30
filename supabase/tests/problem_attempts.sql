begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);

do $$
declare
  problem uuid;
  attempt uuid := gen_random_uuid();
begin
  perform public.install_practice_sheet('[{"number":1,"name":"Arrays & Hashing","entries":[{"number":1,"title":"Attempt fixture","difficulty":"Easy"}]}]');
  select id into strict problem from public.problems where practice_number = 1;
  perform public.save_problem_attempt(problem, attempt, 'first version', 'first notes', '');
  perform public.save_problem_attempt(problem, gen_random_uuid(), 'second version', 'new notes', '');
  perform public.save_problem_attempt(problem, attempt, 'stale retry', 'stale notes', '');
  if (select count(*) from public.problem_attempts) <> 2
    or not exists (select 1 from public.problem_attempts where id = attempt and code = 'first version')
    or not exists (select 1 from public.problems where id = problem and code = 'second version' and personal_notes = 'new notes') then
    raise exception 'An attempt or its retry overwrote history or the newer working copy';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$
begin
  if exists (select 1 from public.problem_attempts) then
    raise exception 'Attempt history is visible to a different account';
  end if;
end;
$$;
rollback;
