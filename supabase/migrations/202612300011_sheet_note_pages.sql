create table public.sheet_note_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  problem_id uuid,
  pattern_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  document jsonb not null check ((document->>'type' = 'doc' and jsonb_typeof(document->'content') = 'array') is true and pg_column_size(document) <= 524288),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(problem_id, pattern_id) = 1),
  foreign key (owner_id, problem_id) references public.problems(owner_id, id) on delete cascade,
  foreign key (owner_id, pattern_id) references public.patterns(owner_id, id) on delete cascade
);

alter table public.sheet_note_pages enable row level security;
revoke all on public.sheet_note_pages from public, anon, authenticated;
grant select, insert, update, delete on public.sheet_note_pages to authenticated;
create policy own_sheet_note_pages on public.sheet_note_pages to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create index sheet_note_pages_by_problem on public.sheet_note_pages (owner_id, problem_id, created_at, id) where problem_id is not null;
create index sheet_note_pages_by_pattern on public.sheet_note_pages (owner_id, pattern_id, created_at, id) where pattern_id is not null;
create trigger update_sheet_note_page before update on public.sheet_note_pages for each row execute function public.set_updated_at();

create function public.legacy_sheet_note_page(plain text, structured jsonb, code text, reminders text)
returns jsonb language sql set search_path = '' as $$
  select jsonb_build_object('type', 'doc', 'content',
    coalesce(structured->'content', (
      select jsonb_agg(case when line = '' then '{"type":"paragraph"}'::jsonb
        else jsonb_build_object('type', 'paragraph', 'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', line))) end
        order by position)
      from unnest(string_to_array(plain, E'\n')) with ordinality as lines(line, position)
    ), '[]'::jsonb)
    || case when btrim(code) <> '' then jsonb_build_array(
      jsonb_build_object('type', 'codeBlock', 'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', code)))
    ) else '[]'::jsonb end
    || case when btrim(reminders) <> '' then jsonb_build_array(
      '{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Things to remember"}]}'::jsonb
    ) || (
      select jsonb_agg(case when line = '' then '{"type":"paragraph"}'::jsonb
        else jsonb_build_object('type', 'paragraph', 'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', line))) end
        order by position)
      from unnest(string_to_array(reminders, E'\n')) with ordinality as lines(line, position)
    ) else '[]'::jsonb end
  );
$$;

insert into public.sheet_note_pages (owner_id, problem_id, title, document)
select owner_id, id, 'Problem notes', public.legacy_sheet_note_page(personal_notes, sheet_note_doc, code, mistakes)
from public.problems
where practice_number is not null and (
  sheet_note_doc is not null or btrim(personal_notes) <> '' or btrim(code) <> '' or btrim(mistakes) <> ''
);

insert into public.sheet_note_pages (owner_id, pattern_id, title, document)
select owner_id, id, 'Revision notes', public.legacy_sheet_note_page(revision_notes, sheet_note_doc, revision_code, struggle_points)
from public.patterns
where practice_group is not null and (
  sheet_note_doc is not null or btrim(revision_notes) <> '' or btrim(revision_code) <> '' or btrim(struggle_points) <> ''
);

drop function public.legacy_sheet_note_page(text,jsonb,text,text);
