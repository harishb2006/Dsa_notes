begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
insert into public.quick_notes (content) values ('exclusivekey');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
declare today date := (now() at time zone 'UTC')::date;
begin
  insert into public.notes (title,content) values ('Fixture note','{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"nestedkey inside a paragraph"}]}]}');
  insert into public.quick_notes (content) values ('quickkey');
  insert into public.problems (title, status, solved_date, approach) values ('Fixture problem','Solved',today,'approachkey');
  if (select count(*) from public.search_vault('nestedkey','notes')) <> 1 or
    (select count(*) from public.search_vault('quickkey','quick')) <> 1 or
    (select count(*) from public.search_vault('approachkey','problems')) <> 1 or
    exists (select 1 from public.search_vault('exclusivekey')) then
    raise exception 'Search failed to find owned content or exposed private content';
  end if;
  if not exists (select 1 from public.weekly_activity() where day = today and solved = 1 and captured = 2 and revised = 0) or
    (select count(*) from public.weekly_activity()) <> 7 then
    raise exception 'Weekly statistics did not match actual records';
  end if;
end;
$$;
rollback;
