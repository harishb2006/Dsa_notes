begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
begin
  if (select count(*) from public.profiles) <> 1 then
    raise exception 'Profile trigger or visibility failed';
  end if;
  update public.profiles set display_name = 'My workspace' where id = auth.uid();
  if not found then raise exception 'Own profile is not writable'; end if;
  update public.profiles set display_name = 'Other workspace' where id <> auth.uid();
  if found then raise exception 'Foreign profile is writable'; end if;
end;
$$;
rollback;
