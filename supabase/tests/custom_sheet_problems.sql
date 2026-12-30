begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
declare
  custom_id uuid;
begin
  insert into public.problems (title, difficulty, sheet_group)
    values ('Shared title','Hard',1) returning id into custom_id;
  perform public.install_practice_sheet('[{"number":1,"name":"Arrays & Hashing","entries":[{"number":1,"title":"Shared title","difficulty":"Easy"}]}]');
  if not exists (select 1 from public.problems where id = custom_id and sheet_group = 1 and practice_number is null) or
     not exists (select 1 from public.problems where practice_number = 1 and id <> custom_id) then
    raise exception 'Import did not keep the custom problem and its catalog counterpart separate';
  end if;
  perform public.set_problem_completion(custom_id, true);
  insert into public.sheet_note_pages (problem_id, title, document)
    values (custom_id, 'Custom solution', '{"type":"doc","content":[{"type":"paragraph"}]}');
  if not exists (select 1 from public.problems where id = custom_id and status = 'Solved' and next_revision is not null) then
    raise exception 'Completing a custom problem did not schedule a review';
  end if;
end;
$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$
begin
  if exists (select 1 from public.problems where sheet_group is not null) then
    raise exception 'A different account can see the custom problem';
  end if;
end;
$$;
rollback;
