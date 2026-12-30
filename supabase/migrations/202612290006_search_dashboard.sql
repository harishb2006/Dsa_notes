create function public.note_text(document jsonb)
returns text language sql immutable set search_path = '' as $$
  select coalesce(string_agg(value #>> '{}', ' ' order by n), '')
  from jsonb_path_query(document, 'strict $.**.text') with ordinality as words(value, n);
$$;

create index topic_search on public.topics using gin (to_tsvector('simple', name || ' ' || description));
create index note_search on public.notes using gin (to_tsvector('simple', title || ' ' || public.note_text(content)));
create index quick_note_search on public.quick_notes using gin (to_tsvector('simple', content));
create index problem_search on public.problems using gin (to_tsvector('simple', title || ' ' || approach));
create index pattern_search on public.patterns using gin (to_tsvector('simple', name || ' ' || explanation || ' ' || clues));
create index quick_notes_created on public.quick_notes (owner_id, created_at);
create index notes_created on public.notes (owner_id, created_at);
create index problems_solved_day on public.problems (owner_id, solved_date) where solved_date is not null;
create index revisions_local_day on public.revisions (owner_id, revised_on);

create function public.search_vault(term text, category text default '', skip integer default 0, take integer default 20)
returns table (kind text, id uuid, title text, snippet text, total bigint)
language sql stable set search_path = '' as $$
  with search as (
    select websearch_to_tsquery('simple', left(btrim(term), 120)) as query,
      lower(left(btrim(term), 120)) as literal, auth.uid() as owner
  ), matches as (
    select 'topics' as kind, t.id, t.name as title, left(t.description, 240) as snippet, t.updated_at
    from public.topics t cross join search s where t.owner_id = s.owner and category in ('', 'topics')
      and (s.literal = '' or strpos(lower(t.name), s.literal) > 0 or to_tsvector('simple', t.name || ' ' || t.description) @@ s.query)
    union all
    select 'notes', n.id, n.title, left(public.note_text(n.content), 240), n.updated_at
    from public.notes n cross join search s where n.owner_id = s.owner and category in ('', 'notes')
      and (s.literal = '' or strpos(lower(n.title), s.literal) > 0 or to_tsvector('simple', n.title || ' ' || public.note_text(n.content)) @@ s.query)
    union all
    select 'quick', q.id, left(split_part(q.content, E'\n', 1), 100), left(q.content, 240), q.updated_at
    from public.quick_notes q cross join search s where q.owner_id = s.owner and category in ('', 'quick')
      and (s.literal = '' or to_tsvector('simple', q.content) @@ s.query)
    union all
    select 'problems', p.id, p.title, left(p.approach, 240), p.updated_at
    from public.problems p cross join search s where p.owner_id = s.owner and category in ('', 'problems')
      and (s.literal = '' or strpos(lower(p.title), s.literal) > 0 or to_tsvector('simple', p.title || ' ' || p.approach) @@ s.query)
    union all
    select 'patterns', p.id, p.name, left(p.explanation, 240), p.updated_at
    from public.patterns p cross join search s where p.owner_id = s.owner and category in ('', 'patterns')
      and (s.literal = '' or strpos(lower(p.name), s.literal) > 0 or to_tsvector('simple', p.name || ' ' || p.explanation || ' ' || p.clues) @@ s.query)
  )
  select m.kind, m.id, m.title, m.snippet, count(*) over ()
  from matches m cross join search s
  order by (s.literal <> '' and lower(m.title) = s.literal) desc,
    (s.literal <> '' and strpos(lower(m.title), s.literal) > 0) desc, m.updated_at desc, m.id
  limit least(greatest(take, 1), 100) offset greatest(skip, 0);
$$;
revoke all on function public.search_vault(text,text,integer,integer) from public, anon;
grant execute on function public.search_vault(text,text,integer,integer) to authenticated;

create function public.weekly_activity()
returns table (day date, solved bigint, captured bigint, revised bigint)
language sql stable set search_path = '' as $$
  with prefs as (
    select id, time_zone, (now() at time zone time_zone)::date as today
    from public.profiles where id = auth.uid()
  ), days as (
    select prefs.*, today - offset_days as day from prefs cross join generate_series(6,0,-1) as offset_days
  )
  select d.day,
    (select count(*) from public.problems p where p.owner_id = d.id and p.solved_date = d.day),
    (select count(*) from public.notes n where n.owner_id = d.id
      and n.created_at >= d.day::timestamp at time zone d.time_zone
      and n.created_at < (d.day + 1)::timestamp at time zone d.time_zone)
    + (select count(*) from public.quick_notes q where q.owner_id = d.id
      and q.created_at >= d.day::timestamp at time zone d.time_zone
      and q.created_at < (d.day + 1)::timestamp at time zone d.time_zone),
    (select count(*) from public.revisions r where r.owner_id = d.id and r.revised_on = d.day)
  from days d order by d.day;
$$;
revoke all on function public.weekly_activity() from public, anon;
grant execute on function public.weekly_activity() to authenticated;
