-- BindLab: кнопки админки для «Гонки печати» (список игроков и гонок, исправить имя, удалить).
-- Запускать после 20261223000000_race_top.sql. Можно запускать повторно: данные не удаляются.
-- Проще всего взять готовый текст на странице /admin: там все файлы вместе и ваш аккаунт уже вписан.
--
-- Каждая функция сама проверяет, что её вызвал учитель (админ).

-- Все игроки за последние дни с очками. Очки считаются так же, как в race_top.
create or replace function public.race_admin_players(p_days integer default 7)
returns table (player_name text, points integer, wins integer, races integer, last_played timestamptz)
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
    where (select public.is_admin())
      and r.played_at > now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 31))
      and r.played_at < now() + interval '1 day'
  )
  select
    (array_agg(p.shown_name order by p.played_at desc))[1],
    coalesce(sum(case p.pos when 1 then 3 when 2 then 2 when 3 then 1 else 0 end)
      filter (where p.finished_ms is not null and p.racers >= 2), 0)::integer as points,
    (count(*) filter (where p.pos = 1 and p.finished_ms is not null and p.racers >= 2))::integer as wins,
    count(*)::integer,
    max(p.played_at)
  from placed p
  group by p.name_key
  order by points desc, wins desc, p.name_key;
$$;

-- Последние гонки вместе с результатами.
create or replace function public.race_admin_races(p_limit integer default 20)
returns table (host_id uuid, race_id bigint, played_at timestamptz, results jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.host_id,
    r.race_id,
    max(r.played_at) as played_at,
    jsonb_agg(
      jsonb_build_object('name', btrim(r.player_name), 'ms', r.finished_ms)
      order by r.finished_ms nulls last, r.player_id
    )
  from public.race_results r
  where (select public.is_admin())
  group by r.host_id, r.race_id
  order by max(r.played_at) desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
$$;

-- Исправить имя во всех гонках. Если новое имя уже есть, очки сложатся.
create or replace function public.race_admin_rename(p_from text, p_to text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if not public.is_admin() then
    raise exception 'Только для учителя' using errcode = '42501';
  end if;
  update public.race_results
  set player_name = btrim(p_to)
  where lower(btrim(player_name)) = lower(btrim(p_from));
  get diagnostics changed = row_count;
  return changed;
end;
$$;

-- Убрать игрока: удаляет его результаты во всех гонках.
create or replace function public.race_admin_delete_player(p_name text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if not public.is_admin() then
    raise exception 'Только для учителя' using errcode = '42501';
  end if;
  delete from public.race_results where lower(btrim(player_name)) = lower(btrim(p_name));
  get diagnostics changed = row_count;
  return changed;
end;
$$;

-- Удалить одну гонку целиком.
create or replace function public.race_admin_delete_race(p_host uuid, p_race bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if not public.is_admin() then
    raise exception 'Только для учителя' using errcode = '42501';
  end if;
  delete from public.race_results where host_id = p_host and race_id = p_race;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function public.race_admin_players(integer) from public, anon;
revoke all on function public.race_admin_races(integer) from public, anon;
revoke all on function public.race_admin_rename(text, text) from public, anon;
revoke all on function public.race_admin_delete_player(text) from public, anon;
revoke all on function public.race_admin_delete_race(uuid, bigint) from public, anon;
grant execute on function public.race_admin_players(integer) to authenticated;
grant execute on function public.race_admin_races(integer) to authenticated;
grant execute on function public.race_admin_rename(text, text) to authenticated;
grant execute on function public.race_admin_delete_player(text) to authenticated;
grant execute on function public.race_admin_delete_race(uuid, bigint) to authenticated;

-- Чтобы сайт сразу увидел новые функции
notify pgrst, 'reload schema';
