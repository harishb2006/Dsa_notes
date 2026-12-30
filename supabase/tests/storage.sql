begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
insert into storage.objects (bucket_id,name) values ('note-images','00000000-0000-0000-0000-000000000002/private.png');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
begin
  if exists (select 1 from storage.objects where bucket_id = 'note-images') then
    raise exception 'A private image from another account is visible';
  end if;
  begin
    insert into storage.objects (bucket_id,name) values ('note-images','00000000-0000-0000-0000-000000000002/invalid.png');
    raise exception 'Writing to another account image folder was accepted';
  exception when insufficient_privilege then null;
  end;
  insert into storage.objects (bucket_id,name) values ('note-images','00000000-0000-0000-0000-000000000001/own.png');
  if (select count(*) from storage.objects where bucket_id = 'note-images') <> 1 then
    raise exception 'The owner cannot read their own uploaded image';
  end if;
end;
$$;
rollback;
