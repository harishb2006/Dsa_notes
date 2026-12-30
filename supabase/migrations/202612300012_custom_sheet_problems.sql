alter table public.problems
  add column sheet_group smallint check (sheet_group between 1 and 18),
  add constraint problem_has_one_sheet_position check (practice_number is null or sheet_group is null);

grant insert (sheet_group) on public.problems to authenticated;
create index custom_sheet_problems_by_group on public.problems (owner_id, sheet_group, created_at, id) where sheet_group is not null;

-- Restore catalog rows without claiming a custom problem with the same title.
create or replace function public.install_practice_sheet(groups jsonb)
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
        where owner_id = account and practice_number is null and sheet_group is null and lower(btrim(title)) = lower(entry_title)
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
