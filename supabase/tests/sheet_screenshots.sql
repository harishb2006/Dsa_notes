begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);

insert into public.patterns (id, name) values ('30000000-0000-0000-0000-000000000001', 'Screenshot fixture');
insert into public.sheet_screenshots (pattern_id, object_name, label) values (
  '30000000-0000-0000-0000-000000000001', 'sheet-30000000-0000-0000-0000-000000000001.png', 'Fixture image'
);
insert into storage.objects (bucket_id, name) values
  ('note-images', '00000000-0000-0000-0000-000000000001/sheet-30000000-0000-0000-0000-000000000001.png'),
  ('note-images', '00000000-0000-0000-0000-000000000001/existing-note.png');

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);

do $$
begin
  if exists (select 1 from public.sheet_screenshots) then
    raise exception 'Another account can see the screenshot record';
  end if;
  if exists (select 1 from storage.objects where name like '%sheet-30000000-0000-0000-0000-000000000001.png') then
    raise exception 'Another account can read the screenshot file';
  end if;
  begin
    insert into public.sheet_screenshots (pattern_id, object_name, label) values (
      '30000000-0000-0000-0000-000000000001', 'sheet-30000000-0000-0000-0000-000000000002.png', 'Cross-account image'
    );
    raise exception 'Cross-account attachment was allowed';
  exception when foreign_key_violation then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
begin
  if not exists (select 1 from storage.objects where name like '%sheet-30000000-0000-0000-0000-000000000001.png') then
    raise exception 'Owner cannot read their screenshot file';
  end if;
  delete from public.sheet_screenshots where pattern_id = '30000000-0000-0000-0000-000000000001';
  if not found then raise exception 'Owner cannot remove their screenshot record'; end if;
end;
$$;
rollback;
