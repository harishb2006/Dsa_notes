create function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 100),
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  default_language text not null default 'python' check (char_length(default_language) between 1 and 40),
  revision_intervals integer[] not null default array[1,3,7,14,30],
  time_zone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cardinality(revision_intervals) between 1 and 12 and array_ndims(revision_intervals) = 1
    and array_position(revision_intervals, null) is null and 1 <= all(revision_intervals) and 365 >= all(revision_intervals))
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
create policy own_profile on public.profiles to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create trigger update_profile before update on public.profiles for each row execute function public.set_updated_at();

create function public.create_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.create_profile() from public, anon, authenticated;
create trigger create_vault_profile after insert on auth.users for each row execute function public.create_profile();
insert into public.profiles(id) select id from auth.users on conflict do nothing;
