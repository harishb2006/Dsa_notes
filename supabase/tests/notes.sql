begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
insert into public.topics (id, name) values ('20000000-0000-0000-0000-000000000001', 'Private topic');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
declare parent uuid; child uuid; quick uuid; note uuid;
begin
  if (select count(*) from public.topics) <> 17 then raise exception 'Invalid starter catalog or visibility'; end if;
  begin
    insert into public.notes (topic_id) values ('20000000-0000-0000-0000-000000000001');
    raise exception 'Cross-owner topic reference was accepted';
  exception when foreign_key_violation then null;
  end;
  insert into public.topics (name) values ('Parent') returning id into parent;
  insert into public.topics (name, parent_id) values ('Child', parent) returning id into child;
  begin
    update public.topics set parent_id = child where id = parent;
    raise exception 'Parent cycle was accepted';
  exception when raise_exception then
    if sqlerrm <> 'A topic cannot contain itself or one of its ancestors.' then raise; end if;
  end;
  perform public.move_topic(parent, -1);
  if (select position from public.topics where id = parent) <> 16 then raise exception 'Reorder failed'; end if;
  insert into public.quick_notes (topic_id,content) values (child,'Edge case') returning id into quick;
  note := public.convert_quick_note(quick);
  if exists (select 1 from public.quick_notes where id = quick) or
     (select title from public.notes where id = note) is distinct from 'Edge case' then
    raise exception 'Quick note conversion failed';
  end if;
  delete from public.topics where id = parent;
  if exists (select 1 from public.topics where id = child) or
     not exists (select 1 from public.notes where id = note and topic_id is null) then
    raise exception 'Topic deletion did not preserve the note';
  end if;
end;
$$;
rollback;
