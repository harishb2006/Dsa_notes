begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);

select public.import_daily_problems('2026-12-30', '[
  {"title":"Majority Element","url":"https://leetcode.com/problems/majority-element","difficulty":null},
  {"title":"Other task","url":"https://leetcode.com/problems/other","difficulty":"Hard"}
]');
select public.import_daily_problems('2026-12-30', '[
  {"title":"Majority Element","url":"https://leetcode.com/problems/majority-element","difficulty":"Easy"},
  {"title":"Other task","url":"https://leetcode.com/problems/other","difficulty":"Hard"}
]');
select public.import_daily_problems('2026-12-31', '[
  {"title":"Majority Element","url":"https://leetcode.com/problems/majority-element","difficulty":null}
]');
select public.install_practice_sheet('[{"number":1,"name":"Arrays & Hashing","entries":[{"number":1,"title":"Majority Element","difficulty":"Easy"}]}]');

do $$
begin
  if (select count(*) from public.problems where daily_date = '2026-12-30') <> 2 or
     (select count(*) from public.problems where daily_date = '2026-12-31') <> 1 or
     not exists (select 1 from public.problems where daily_date = '2026-12-30' and daily_slot = 1 and difficulty is null) or
     not exists (select 1 from public.problems where daily_date is null and practice_number = 1) then
    raise exception 'Daily imports lost order, optional difficulty, or independent practice progress';
  end if;
  perform public.import_daily_problems('2026-12-30', '[
    {"title":"Third task","url":"https://leetcode.com/problems/third","difficulty":null},
    {"title":"Fourth task","url":"https://leetcode.com/problems/fourth","difficulty":null}
  ]');
end;
$$;

do $$
begin
  begin
    perform public.import_daily_problems('2026-12-30', '[{"title":"Fifth task","url":"https://leetcode.com/problems/fifth","difficulty":null}]');
    raise exception 'Accepted a fifth problem for one date';
  exception when raise_exception then
    if SQLERRM <> 'This date already has four problems.' then raise; end if;
  end;
end;
$$;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$
begin
  if exists (select 1 from public.problems where daily_date is not null) then
    raise exception 'A different account can see the daily sheet';
  end if;
end;
$$;
rollback;
