begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);

do $$
declare
  original_problem uuid;
  old_date date := (now() at time zone 'UTC')::date - 1;
  fixture jsonb := '[{"number":1,"name":"Arrays & Hashing","entries":[
    {"number":1,"title":"Existing problem","difficulty":"Medium","url":"https://neetcode.io/problems/example"},
    {"number":2,"title":"Missing URL","difficulty":"Easy","url":"https://leetcode.com/problems/example/"},
    {"number":3,"title":"New problem","difficulty":"Hard","url":"https://leetcode.com/problems/new-problem/"}
  ]}]';
begin
  insert into public.problems (title, status, solved_date, personal_notes, url)
    values ('Existing problem','Solved',old_date,'Keep this note','https://example.org/my-link')
    returning id into original_problem;
  insert into public.problems (title) values ('Missing URL');
  perform public.install_practice_sheet(fixture);
  perform public.install_practice_sheet(fixture);
  if (select count(*) from public.problems) <> 3 or
     (select count(*) from public.patterns where practice_group = 1) <> 1 then
    raise exception 'Installing the sheet twice created duplicates';
  end if;
  if not exists (select 1 from public.problems where id = original_problem and practice_number = 1
    and solved_date = old_date and personal_notes = 'Keep this note' and url = 'https://example.org/my-link') then
    raise exception 'Import did not preserve the existing problem';
  end if;
  if not exists (select 1 from public.problems where practice_number = 2 and url = 'https://leetcode.com/problems/example/') or
     not exists (select 1 from public.problems where practice_number = 3 and url = 'https://leetcode.com/problems/new-problem/') then
    raise exception 'Import did not store the supplied URLs';
  end if;
  select id into original_problem from public.problems where practice_number = 3;
  update public.problems set struggling = true, felt_difficulty = 'Hard' where id = original_problem;
  perform public.set_problem_completion(original_problem, true);
  perform public.record_revision(original_problem, 'Remembered', gen_random_uuid());
  if not exists (select 1 from public.problems where id = original_problem and status = 'Solved'
    and struggling and next_revision is not null and felt_difficulty = 'Hard') then
    raise exception 'Completion or revision lost the independent struggle flag';
  end if;
  perform public.set_problem_completion(original_problem, false);
  if not exists (select 1 from public.problems where id = original_problem and status = 'Attempted' and struggling) then
    raise exception 'Undo completion lost the flag';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$
begin
  if exists (select 1 from public.problems where practice_number is not null) or
     exists (select 1 from public.patterns where practice_group is not null) then
    raise exception 'Another account can see the installed sheet records';
  end if;
end;
$$;
rollback;
