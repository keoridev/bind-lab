-- BindLab: лидерборд по вкладкам (Печать, Блокнот, …).
-- Выше тот, кто прошёл больше уровней вкладки; при равенстве — кто потратил меньше времени.
-- Файл можно запускать повторно: всё создаётся через if not exists / drop … if exists.

create table if not exists public.leaderboard (
  user_id uuid not null references auth.users (id) on delete cascade,
  topic text not null check (topic in ('typing', 'notepad', 'windows', 'browser', 'mouse', 'touchpad', 'fixcode')),
  display_name text not null check (char_length(display_name) between 2 and 20),
  levels integer not null default 0 check (levels between 0 and 1000),
  time_ms bigint not null default 0 check (time_ms >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, topic)
);

create index if not exists leaderboard_topic_rank_idx
  on public.leaderboard (topic, levels desc, time_ms asc);

alter table public.leaderboard enable row level security;

-- Смотреть рейтинг могут все (и без входа); писать — только свои строки.
drop policy if exists "leaderboard_select_all" on public.leaderboard;
create policy "leaderboard_select_all"
  on public.leaderboard
  for select
  to anon, authenticated
  using (true);

drop policy if exists "leaderboard_insert_own" on public.leaderboard;
create policy "leaderboard_insert_own"
  on public.leaderboard
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "leaderboard_update_own" on public.leaderboard;
create policy "leaderboard_update_own"
  on public.leaderboard
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "leaderboard_delete_own" on public.leaderboard;
create policy "leaderboard_delete_own"
  on public.leaderboard
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select on public.leaderboard to anon, authenticated;
grant insert, update, delete on public.leaderboard to authenticated;
