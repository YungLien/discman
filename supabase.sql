-- Playmail MVP schema (run in Supabase SQL editor)

create extension if not exists "pgcrypto";

create table if not exists public.postcards (
  id uuid primary key default gen_random_uuid(),
  audio_url text not null,
  note text,
  skin text not null check (skin in ('pink','lavender','mint','blue','amber')),
  bg_color text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- Minimal RLS for MVP: allow anonymous insert/select by default.
-- IMPORTANT: This is permissive; tighten later.
alter table public.postcards enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'postcards' and policyname = 'postcards_select_public'
  ) then
    create policy postcards_select_public
      on public.postcards
      for select
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'postcards' and policyname = 'postcards_insert_public'
  ) then
    create policy postcards_insert_public
      on public.postcards
      for insert
      with check (true);
  end if;
end $$;

