begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
insert into public.patterns (id,name) values ('20000000-0000-0000-0000-000000000001','Private pattern');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
declare problem uuid; pat uuid;
begin
  if (select count(*) from public.patterns) <> 14 or not exists (select 1 from public.pattern_topics) then
    raise exception 'Pattern seeding or isolation failed';
  end if;
  insert into public.problems (title) values ('Problem') returning id into problem;
  select id into pat from public.patterns where name = 'BFS';
  perform public.set_problem_patterns(problem, array[pat]);
  begin
    perform public.set_problem_patterns(problem, array['20000000-0000-0000-0000-000000000001'::uuid]);
    raise exception 'Cross-owner association accepted';
  exception when foreign_key_violation then null;
  end;
  if not exists (select 1 from public.problem_patterns where problem_id = problem and pattern_id = pat) then
    raise exception 'Failed pattern update lost the original association';
  end if;
  perform public.set_problem_patterns(problem, array[]::uuid[]);
  if exists (select 1 from public.problem_patterns where problem_id = problem) then
    raise exception 'Pattern removal failed';
  end if;
end;
$$;
rollback;
