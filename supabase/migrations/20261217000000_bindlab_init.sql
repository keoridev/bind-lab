-- BindLab: таблицы профиля и прогресса с Row Level Security (RLS).
-- Выполните эту миграцию в Supabase SQL Editor или через `supabase db push`.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  palette text not null default 'mono-light',
  radius text not null default 'md',
  font text not null default 'sans',
  sound_enabled boolean not null default true,
  mascot_enabled boolean not null default true,
  exam_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  completed_level_ids text[] not null default '{}',
  max_combo integer not null default 0 check (max_combo >= 0),
  elapsed_ms bigint not null default 0 check (elapsed_ms >= 0),
  total_errors integer not null default 0 check (total_errors >= 0),
  typing_stats jsonb not null default '{"totalChars":0,"totalErrors":0,"totalTimeMs":0,"bestCpm":0}'::jsonb,
  speed_test_records jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Обязательно включаем RLS на всех таблицах в схеме public
alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;

-- Политики для profiles (TO authenticated + проверка владельца через (select auth.uid()))
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"  
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Политики для user_progress
create policy "user_progress_select_own"
  on public.user_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_progress_insert_own"
  on public.user_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_progress_update_own"
  on public.user_progress
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Явные права для роли authenticated (anon доступа не получает)
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.user_progress to authenticated;



Эрбол



Эрбол
Эрбол
Эрбол
Эрбол