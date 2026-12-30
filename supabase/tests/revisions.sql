begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
insert into public.problems (id,owner_id,title,status,solved_date) values
  ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Private solved problem','Solved',current_date);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
declare
  problem uuid;
  attempt uuid := gen_random_uuid();
  today date := (now() at time zone 'UTC')::date;
begin
  insert into public.problems (title,status,solved_date) values ('Solved problem','Solved',today) returning id into problem;
  if (select next_revision from public.problems where id = problem) <> today + 1 then
    raise exception 'Initial schedule incorrect';
  end if;
  if public.record_revision(problem,'Remembered',attempt) <> today + 3 then
    raise exception 'Remembered should advance schedule';
  end if;
  if public.record_revision(problem,'Remembered',attempt) <> today + 3 or (select count(*) from public.revisions) <> 1 then
    raise exception 'Revision retry created another event';
  end if;
  if public.record_revision(problem,'Could not solve',gen_random_uuid()) <> today + 1 then
    raise exception 'Unsuccessful revision should reset schedule';
  end if;
  perform public.change_revision_date(problem, today + 10);
  if (select next_revision from public.problems where id = problem) <> today + 10 then
    raise exception 'Manual rescheduling failed';
  end if;
  begin
    perform public.record_revision('20000000-0000-0000-0000-000000000001','Remembered',gen_random_uuid());
    raise exception 'A different account revised the private problem';
  exception when no_data_found then null;
  end;
  begin
    update public.problems set next_revision = today where id = problem;
    raise exception 'Direct schedule write accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
