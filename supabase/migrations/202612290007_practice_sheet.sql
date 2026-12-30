alter table public.problems
  add column practice_number integer check (practice_number between 1 and 250),
  add column struggling boolean not null default false,
  add column felt_difficulty text check (felt_difficulty in ('Easy', 'Medium', 'Hard')),
  add unique (owner_id, practice_number);
grant update (practice_number, struggling, felt_difficulty) on public.problems to authenticated;
create index problems_struggling on public.problems (owner_id, updated_at desc, id) where struggling;

alter table public.patterns
  add column practice_group integer check (practice_group between 1 and 18),
  add column revision_notes text not null default '' check (char_length(revision_notes) <= 10000),
  add column revision_code text not null default '' check (char_length(revision_code) <= 30000),
  add column struggle_points text not null default '' check (char_length(struggle_points) <= 10000),
  add unique (owner_id, practice_group);

create function public.install_practice_sheet(groups jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  account uuid := auth.uid();
  group_data jsonb;
  entry jsonb;
  group_number integer;
  group_name text;
  topic_name text;
  topic uuid;
  pattern uuid;
  existing uuid;
  entry_number integer;
  entry_title text;
  entry_url text;
begin
  if account is null or jsonb_typeof(groups) is distinct from 'array' then
    raise exception 'Invalid practice sheet';
  end if;
  if jsonb_array_length(groups) > 18 then raise exception 'Too many practice groups'; end if;
  perform pg_advisory_xact_lock(hashtextextended(account::text, 0));
  for group_data in select value from jsonb_array_elements(groups) loop
    group_number := (group_data->>'number')::integer;
    group_name := group_data->>'name';
    topic_name := coalesce(group_data->>'topic', group_name);
    if group_number is null or jsonb_typeof(group_data->'entries') is distinct from 'array' then
      raise exception 'Invalid practice group';
    end if;
    if jsonb_array_length(group_data->'entries') > 25 then raise exception 'Too many practice entries'; end if;

    select id into topic from public.topics
      where owner_id = account and parent_id is null and lower(name) = lower(topic_name)
      order by position, id limit 1;
    if topic is null then
      insert into public.topics (name) values (topic_name) returning id into topic;
    end if;

    select id into pattern from public.patterns
      where owner_id = account and (practice_group = group_number or (practice_group is null and lower(name) = lower(group_name)))
      order by (practice_group is not null) desc, created_at, id limit 1;
    if pattern is null then
      insert into public.patterns (name, practice_group) values (group_name, group_number) returning id into pattern;
    else
      update public.patterns set practice_group = group_number where id = pattern and practice_group is null;
    end if;
    insert into public.pattern_topics (pattern_id, topic_id) values (pattern, topic) on conflict do nothing;

    for entry in select value from jsonb_array_elements(group_data->'entries') loop
      entry_number := (entry->>'number')::integer;
      entry_title := entry->>'title';
      entry_url := coalesce(entry->>'url', '');
      if entry_number is null then raise exception 'Missing practice number'; end if;
      if exists (select 1 from public.problems p where p.owner_id = account and p.practice_number = entry_number) then
        update public.problems set url = entry_url where owner_id = account and practice_number = entry_number and url = '' and entry_url <> '';
        continue;
      end if;
      select id into existing from public.problems
        where owner_id = account and practice_number is null and lower(btrim(title)) = lower(entry_title)
        order by case status when 'Solved' then 0 when 'Attempted' then 1 else 2 end, created_at, id
        limit 1 for update;
      if existing is null then
        insert into public.problems (title, difficulty, topic_id, url)
          values (entry_title, entry->>'difficulty', topic, entry_url) returning id into existing;
      end if;
      update public.problems set practice_number = entry_number, url = coalesce(nullif(url, ''), entry_url) where id = existing;
    end loop;
  end loop;
end;
$$;
revoke all on function public.install_practice_sheet(jsonb) from public, anon;
grant execute on function public.install_practice_sheet(jsonb) to authenticated;

create function public.set_problem_completion(problem uuid, complete boolean)
returns void language plpgsql set search_path = '' as $$
declare
  account uuid := auth.uid();
  today date;
begin
  if account is null or complete is null then raise exception 'Invalid completion'; end if;
  select (now() at time zone time_zone)::date into strict today from public.profiles where id = account;
  update public.problems
    set status = case when complete then 'Solved' else 'Attempted' end,
        solved_date = case when complete then coalesce(solved_date, today) else null end
    where owner_id = account and id = problem and (status = 'Solved') <> complete;
  if not found and not exists (select 1 from public.problems where owner_id = account and id = problem) then
    raise exception 'Problem not found';
  end if;
end;
$$;
revoke all on function public.set_problem_completion(uuid,boolean) from public, anon;
grant execute on function public.set_problem_completion(uuid,boolean) to authenticated;
