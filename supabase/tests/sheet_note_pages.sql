begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
insert into public.patterns (id, name) values ('30000000-0000-0000-0000-000000000001', 'Notebook fixture');
insert into public.sheet_note_pages (pattern_id, title, document) values
  ('30000000-0000-0000-0000-000000000001','First page','{"type":"doc","content":[{"type":"paragraph"}]}'),
  ('30000000-0000-0000-0000-000000000001','Second page','{"type":"doc","content":[{"type":"paragraph"}]}');
delete from public.sheet_note_pages where title = 'First page';

do $$
begin
  if (select count(*) from public.sheet_note_pages where pattern_id = '30000000-0000-0000-0000-000000000001') <> 1 then
    raise exception 'Deleting a page changed its sibling';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$
begin
  if exists (select 1 from public.sheet_note_pages) then
    raise exception 'Another account can read the notebook';
  end if;
  begin
    insert into public.sheet_note_pages (pattern_id, title, document) values (
      '30000000-0000-0000-0000-000000000001','Cross-account page','{"type":"doc","content":[]}'
    );
    raise exception 'Another account can add a page to this notebook';
  exception when foreign_key_violation then null;
  end;
end;
$$;
rollback;
