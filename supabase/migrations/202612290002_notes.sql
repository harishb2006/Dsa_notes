create table public.topics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  parent_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 8000),
  position integer not null default 0,
  learning boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id),
  foreign key (owner_id, parent_id) references public.topics(owner_id, id) on delete cascade
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  topic_id uuid,
  title text not null default 'Untitled note' check (char_length(btrim(title)) between 1 and 160),
  content jsonb not null default '{"type":"doc","content":[]}' check (
    jsonb_typeof(content) = 'object' and content ->> 'type' = 'doc' and pg_column_size(content) <= 1000000
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id),
  foreign key (owner_id, topic_id) references public.topics(owner_id, id) on delete set null (topic_id)
);
create table public.quick_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  topic_id uuid,
  content text not null check (char_length(btrim(content)) between 1 and 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (owner_id, topic_id) references public.topics(owner_id, id) on delete set null (topic_id)
);
create index topics_by_parent on public.topics (owner_id, parent_id, position, id);
create index notes_by_topic on public.notes (owner_id, topic_id, updated_at desc);
create index quick_notes_by_topic on public.quick_notes (owner_id, topic_id, updated_at desc);
create index notes_by_owner_update on public.notes (owner_id, updated_at desc);
create index quick_notes_by_owner_update on public.quick_notes (owner_id, updated_at desc);

do $$
declare t text;
begin
  foreach t in array array['topics','notes','quick_notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_data on public.%I to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t);
    execute format('create trigger update_timestamp before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

create function public.check_topic_parent()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 0));
  if exists (
    with recursive ancestors as (
      select id, parent_id from public.topics where owner_id = new.owner_id and id = new.parent_id
      union
      select t.id, t.parent_id from public.topics t join ancestors a on t.id = a.parent_id
      where t.owner_id = new.owner_id
    ) select 1 from ancestors where id = new.id
  ) or new.id = new.parent_id then
    raise exception 'A topic cannot contain itself or one of its ancestors.';
  end if;
  if tg_op = 'INSERT' or new.parent_id is distinct from old.parent_id then
    select coalesce(max(position), -1) + 1 into new.position
    from public.topics where owner_id = new.owner_id and parent_id is not distinct from new.parent_id;
  end if;
  return new;
end;
$$;
create trigger topic_parent before insert or update of parent_id on public.topics
for each row execute function public.check_topic_parent();

create function public.move_topic(topic uuid, direction integer)
returns void language plpgsql set search_path = '' as $$
declare
  current_topic public.topics;
  neighbor public.topics;
  caller uuid := auth.uid();
begin
  if caller is null or direction not in (-1,1) then raise exception 'Invalid move'; end if;
  perform pg_advisory_xact_lock(hashtextextended(caller::text, 0));
  select * into strict current_topic from public.topics where owner_id = caller and id = topic;
  select * into neighbor from public.topics
  where owner_id = caller and parent_id is not distinct from current_topic.parent_id
    and ((direction = 1 and (position, id) > (current_topic.position, topic)) or
         (direction = -1 and (position, id) < (current_topic.position, topic)))
  order by case when direction = 1 then position end asc, case when direction = 1 then id end asc,
           case when direction = -1 then position end desc, case when direction = -1 then id end desc
  limit 1;
  if neighbor.id is not null then
    update public.topics set position = case when id = topic then neighbor.position else current_topic.position end
    where owner_id = caller and id in (topic, neighbor.id);
  end if;
end;
$$;
revoke all on function public.move_topic(uuid,integer) from public, anon;
grant execute on function public.move_topic(uuid,integer) to authenticated;

create function public.seed_topics_for(account uuid)
returns void language sql set search_path = '' as $$
  insert into public.topics (owner_id, name, description)
  select account, name, description from (values
  ('Arrays','Work with indexed collections and in-place transformations.'),
  ('Strings','Compare, transform, and search sequences of characters.'),
  ('Hashing','Use maps and sets for membership, counts, and fast lookups.'),
  ('Two Pointers','Scan and compare elements using coordinated indices.'),
  ('Sliding Window','Track information over a changing contiguous range.'),
  ('Binary Search','Halve a sorted range or search a monotonic answer space.'),
  ('Linked Lists','Traverse and rewire node-based sequences.'),
  ('Stack and Queue','Model last-in-first-out and first-in-first-out workflows.'),
  ('Trees','Traverse and reason about hierarchical structures.'),
  ('Graphs','Explore relationships, reachability, and paths.'),
  ('Recursion','Solve problems using smaller versions of the same problem.'),
  ('Backtracking','Explore choices and undo state before trying alternatives.'),
  ('Greedy','Build solutions from locally optimal decisions.'),
  ('Dynamic Programming','Reuse results from overlapping subproblems.'),
  ('Heaps','Retrieve and maintain the highest-priority elements.'),
  ('Tries','Store sequences by shared prefixes.'),
  ('Bit Manipulation','Use binary representations to track compact state.')
) as catalog(name, description);
$$;
revoke all on function public.seed_topics_for(uuid) from public, anon, authenticated;

create function public.seed_topics()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_topics_for(new.id);
  return new;
end;
$$;
revoke all on function public.seed_topics() from public, anon, authenticated;
create trigger seed_vault_topics after insert on public.profiles for each row execute function public.seed_topics();
select public.seed_topics_for(id) from public.profiles;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('note-images', 'note-images', false, 5242880, array['image/png','image/jpeg','image/webp','image/gif']);
create policy read_note_images on storage.objects for select to authenticated
using (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy insert_note_images on storage.objects for insert to authenticated
with check (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create function public.convert_quick_note(quick_id uuid)
returns uuid language plpgsql set search_path = '' as $$
declare
  source public.quick_notes;
  result uuid;
begin
  select * into strict source from public.quick_notes
    where owner_id = auth.uid() and id = quick_id for update;
  insert into public.notes (topic_id, title, content)
  values (source.topic_id, coalesce(nullif(btrim(left(split_part(source.content, E'\n', 1), 120)), ''), 'Quick note'),
    jsonb_build_object('type', 'doc', 'content', (
      select jsonb_agg(case when part = '' then jsonb_build_object('type', 'paragraph') else
        jsonb_build_object('type', 'paragraph', 'content',
          jsonb_build_array(jsonb_build_object('type', 'text', 'text', part))) end order by position)
      from unnest(string_to_array(source.content, E'\n')) with ordinality as lines(part, position)
    ))) returning id into result;
  delete from public.quick_notes where owner_id = auth.uid() and id = quick_id;
  return result;
end;
$$;
revoke all on function public.convert_quick_note(uuid) from public, anon;
grant execute on function public.convert_quick_note(uuid) to authenticated;
