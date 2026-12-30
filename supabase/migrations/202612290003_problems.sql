create table public.problems (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  topic_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  url text not null default '' check (url = '' or (char_length(url) <= 2048 and url ~ '^https?://[^[:space:]]+$')),
  difficulty text not null default 'Medium' check (difficulty in ('Easy', 'Medium', 'Hard')),
  difficulty_rank integer generated always as (case difficulty when 'Easy' then 1 when 'Medium' then 2 else 3 end) stored,
  status text not null default 'Not Started' check (status in ('Not Started', 'Attempted', 'Solved')),
  solved_date date,
  approach text not null default '' check (char_length(approach) <= 30000),
  code text not null default '' check (char_length(code) <= 30000),
  time_complexity text not null default '' check (char_length(time_complexity) <= 200),
  space_complexity text not null default '' check (char_length(space_complexity) <= 200),
  mistakes text not null default '' check (char_length(mistakes) <= 10000),
  personal_notes text not null default '' check (char_length(personal_notes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id),
  foreign key (owner_id, topic_id) references public.topics(owner_id, id) on delete set null (topic_id),
  check ((status = 'Solved') = (solved_date is not null))
);
create table public.note_problem_links (
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  note_id uuid not null,
  problem_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, note_id, problem_id),
  foreign key (owner_id, note_id) references public.notes(owner_id, id) on delete cascade,
  foreign key (owner_id, problem_id) references public.problems(owner_id, id) on delete cascade
);
alter table public.quick_notes add column problem_id uuid,
  add foreign key (owner_id, problem_id) references public.problems(owner_id, id) on delete set null (problem_id);

create index problems_by_topic on public.problems (owner_id, topic_id);
create index problems_by_created on public.problems (owner_id, created_at desc);
create index problems_by_status on public.problems (owner_id, status, difficulty, solved_date desc);
create index notes_by_problem on public.note_problem_links (owner_id, problem_id);
create index quick_by_problem on public.quick_notes (owner_id, problem_id);

do $$
declare t text;
begin
  foreach t in array array['problems','note_problem_links'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_data on public.%I to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t);
    execute format('create trigger update_timestamp before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

create or replace function public.convert_quick_note(quick_id uuid)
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
  if source.problem_id is not null then
    insert into public.note_problem_links (note_id, problem_id) values (result, source.problem_id);
  end if;
  delete from public.quick_notes where owner_id = auth.uid() and id = quick_id;
  return result;
end;
$$;
