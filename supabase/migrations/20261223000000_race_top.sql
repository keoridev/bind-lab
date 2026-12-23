-- BindLab: общий топ «Гонки печати».
-- Как запустить: Supabase → SQL Editor → New query → вставить весь файл → Run.
-- Файл можно запускать повторно: данные не удаляются.
--
-- Результаты записывает только учитель (админ). Сделать себя учителем (один раз):
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'ВАШ_EMAIL'
--   on conflict do nothing;
--
-- Убрать имя из топа:
--   delete from public.race_results where lower(player_name) = lower('Имя');

-- Список учителей и проверка прав. Уже есть, если запускали файл level_content; тогда ничего не изменится.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "admins_select_own" on public.admins;
create policy "admins_select_own"
  on public.admins
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
grant select on public.admins to authenticated;

-- Одна строка — результат одного игрока в одной гонке.
create table if not exists public.race_results (
  host_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  race_id bigint not null,
  player_id text not null check (char_length(player_id) between 1 and 40),
  player_name text not null check (char_length(btrim(player_name)) between 1 and 24),
  finished_ms integer check (finished_ms between 1 and 3600000), -- null: не закончил
  wpm integer not null default 0 check (wpm between 0 and 1000),
  accuracy integer not null default 0 check (accuracy between 0 and 100),
  played_at timestamptz not null default now(),
  primary key (host_id, race_id, player_id)
);

create index if not exists race_results_played_at_idx on public.race_results (played_at desc);

alter table public.race_results enable row level security;

-- Саму таблицу видит и меняет только учитель, и только свои гонки.
drop policy if exists "race_results_select_own" on public.race_results;
create policy "race_results_select_own"
  on public.race_results
  for select
  to authenticated
  using ((select auth.uid()) = host_id);

drop policy if exists "race_results_insert_admin" on public.race_results;
create policy "race_results_insert_admin"
  on public.race_results
  for insert
  to authenticated
  with check ((select auth.uid()) = host_id and (select public.is_admin()));

drop policy if exists "race_results_update_admin" on public.race_results;
create policy "race_results_update_admin"
  on public.race_results
  for update
  to authenticated
  using ((select auth.uid()) = host_id and (select public.is_admin()))
  with check ((select auth.uid()) = host_id and (select public.is_admin()));

revoke all on public.race_results from anon, authenticated;
grant select, insert, update on public.race_results to authenticated;

-- Топ-3 за последние дни и место одного игрока по имени.
-- Очки: 1-е место — 3, 2-е — 2, 3-е — 1. Гонка в одиночку очков не даёт.
-- security definer: гости получают только этот итог, а не всю таблицу.
create or replace function public.race_top(p_name text default '', p_days integer default 7)
returns table (place integer, player_name text, points integer, wins integer)
language sql
stable
security definer
set search_path = ''
as $$
  with placed as (
    select
      lower(btrim(r.player_name)) as name_key,
      btrim(r.player_name) as shown_name,
      r.finished_ms,
      r.played_at,
      row_number() over (
        partition by r.host_id, r.race_id order by r.finished_ms nulls last, r.player_id
      ) as pos,
      count(*) over (partition by r.host_id, r.race_id) as racers
    from public.race_results r
    where r.played_at > now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 31))
      and r.played_at < now() + interval '1 day'
  ),
  scored as (
    select
      p.name_key,
      (array_agg(p.shown_name order by p.played_at desc))[1] as shown_name,
      sum(case p.pos when 1 then 3 when 2 then 2 when 3 then 1 else 0 end)::integer as points,
      (count(*) filter (where p.pos = 1))::integer as wins
    from placed p
    where p.finished_ms is not null and p.racers >= 2
    group by p.name_key
  ),
  ranked as (
    select
      (row_number() over (order by s.points desc, s.wins desc, s.name_key))::integer as place,
      s.*
    from scored s
    where s.points > 0
  )
  select k.place, k.shown_name, k.points, k.wins
  from ranked k
  where k.place <= 3 or k.name_key = lower(btrim(coalesce(p_name, '')))
  order by k.place;
$$;
revoke all on function public.race_top(text, integer) from public;
grant execute on function public.race_top(text, integer) to anon, authenticated;
