create table public.sheet_screenshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  problem_id uuid,
  pattern_id uuid,
  object_name text not null check (object_name ~ '^sheet-[0-9a-f-]{36}\.(png|jpg|webp|gif)$'),
  label text not null check (char_length(label) between 1 and 200),
  created_at timestamptz not null default now(),
  check (num_nonnulls(problem_id, pattern_id) = 1),
  foreign key (owner_id, problem_id) references public.problems(owner_id, id) on delete cascade,
  foreign key (owner_id, pattern_id) references public.patterns(owner_id, id) on delete cascade,
  unique (owner_id, object_name)
);

alter table public.sheet_screenshots enable row level security;
revoke all on public.sheet_screenshots from anon, authenticated;
grant select, insert, delete on public.sheet_screenshots to authenticated;
create policy own_sheet_screenshots on public.sheet_screenshots to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create index screenshots_by_problem on public.sheet_screenshots(owner_id, problem_id, created_at) where problem_id is not null;
create index screenshots_by_pattern on public.sheet_screenshots(owner_id, pattern_id, created_at) where pattern_id is not null;

create policy delete_sheet_images on storage.objects for delete to authenticated
using (
  bucket_id = 'note-images'
  and name ~ '^[0-9a-f-]{36}/sheet-[0-9a-f-]{36}\.(png|jpg|webp|gif)$'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
