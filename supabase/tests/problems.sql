begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
insert into public.problems (id,owner_id,title) values ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Private problem');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
declare problem uuid; quick uuid; note uuid;
begin
  if exists (select 1 from public.problems) then raise exception 'Foreign problem visible'; end if;
  begin
    insert into public.problems (title,status) values ('Invalid','Solved');
    raise exception 'Solved problem without date accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.quick_notes (content,problem_id) values ('Cross-account','20000000-0000-0000-0000-000000000001');
    raise exception 'Cross-owner problem link accepted';
  exception when foreign_key_violation then null;
  end;
  insert into public.problems (title) values ('Own problem') returning id into problem;
  insert into public.quick_notes (content,problem_id) values ('Linked observation',problem) returning id into quick;
  note := public.convert_quick_note(quick);
  if not exists (select 1 from public.note_problem_links where note_id = note and problem_id = problem) then
    raise exception 'Conversion discarded problem link';
  end if;
  delete from public.problems where id = problem;
  if not exists (select 1 from public.notes where id = note) or exists (select 1 from public.note_problem_links) then
    raise exception 'Removing problem left a broken link';
  end if;
end;
$$;
rollback;
