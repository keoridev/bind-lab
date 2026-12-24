-- BindLab: классы и ученики. Ребёнок входит по коду класса и выбирает своё имя, почта не нужна.
-- Запускать после 20261224000000_race_admin.sql. Можно запускать повторно: данные не удаляются.
-- Проще всего взять готовый текст на странице /admin.

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  code text not null unique check (code ~ '^[0-9]{8}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 18),
  progress jsonb not null default '{}'::jsonb check (jsonb_typeof(progress) = 'object'),
  updated_at timestamptz, -- null: ещё не занимался
  created_at timestamptz not null default now()
);

-- В одном классе нет двух одинаковых имён: «Тимур А» и «Тимур Б»
create unique index if not exists students_class_name_idx
  on public.students (class_id, lower(btrim(name)));

alter table public.classes enable row level security;
alter table public.students enable row level security;

-- Напрямую с таблицами работает только учитель и только со своими классами
drop policy if exists "classes_owner" on public.classes;
create policy "classes_owner"
  on public.classes
  for all
  to authenticated
  using ((select auth.uid()) = owner_id and (select public.is_admin()))
  with check ((select auth.uid()) = owner_id and (select public.is_admin()));

drop policy if exists "students_owner" on public.students;
create policy "students_owner"
  on public.students
  for all
  to authenticated
  using (exists (select 1 from public.classes c where c.id = class_id))
  with check (exists (select 1 from public.classes c where c.id = class_id));

revoke all on public.classes, public.students from anon, authenticated;
grant select, insert, update, delete on public.classes, public.students to authenticated;

-- Список имён класса по коду. Неверный код — null.
create or replace function public.class_open(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', c.name,
    'students', coalesce(
      (select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by lower(s.name))
       from public.students s where s.class_id = c.id),
      '[]'::jsonb
    )
  )
  from public.classes c
  where c.code = p_code;
$$;

-- Прогресс одного ученика. Нужны и код класса, и id ученика.
create or replace function public.student_load(p_code text, p_student uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', s.name, 'progress', s.progress)
  from public.students s
  join public.classes c on c.id = s.class_id
  where c.code = p_code and s.id = p_student;
$$;

-- Сохраняет прогресс. Пройденное дома и в классе складывается, рекорд остаётся лучший.
-- p_reset — ученик сам сбросил прогресс. false — ученика в классе больше нет.
create or replace function public.student_save(
  p_code text,
  p_student uuid,
  p_progress jsonb,
  p_reset boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  old jsonb;
  merged jsonb;
  field text;
begin
  if jsonb_typeof(p_progress) is distinct from 'object' or length(p_progress::text) > 100000 then
    raise exception 'Неверный прогресс' using errcode = '22023';
  end if;

  select s.progress into old
  from public.students s
  join public.classes c on c.id = s.class_id
  where c.code = p_code and s.id = p_student
  for update of s;
  if not found then
    return false;
  end if;

  merged := p_progress;
  if not coalesce(p_reset, false) then
    foreach field in array array['completedLevelIds', 'activityDates'] loop
      merged := jsonb_set(merged, array[field], (
        select coalesce(jsonb_agg(distinct x.value), '[]'::jsonb)
        from (
          select value from jsonb_array_elements(
            case when jsonb_typeof(old -> field) = 'array' then old -> field else '[]'::jsonb end)
          union all
          select value from jsonb_array_elements(
            case when jsonb_typeof(p_progress -> field) = 'array' then p_progress -> field else '[]'::jsonb end)
        ) x
      ));
    end loop;
    merged := jsonb_set(merged, array['levelRecords'], (
      select coalesce(jsonb_object_agg(y.key, y.best), '{}'::jsonb)
      from (
        select x.key, min((x.value #>> '{}')::numeric) as best
        from (
          select * from jsonb_each(
            case when jsonb_typeof(old -> 'levelRecords') = 'object' then old -> 'levelRecords' else '{}'::jsonb end)
          union all
          select * from jsonb_each(
            case when jsonb_typeof(p_progress -> 'levelRecords') = 'object' then p_progress -> 'levelRecords' else '{}'::jsonb end)
        ) x
        where jsonb_typeof(x.value) = 'number'
        group by x.key
      ) y
    ));
  end if;

  update public.students set progress = merged, updated_at = now() where id = p_student;
  return true;
end;
$$;

revoke all on function public.class_open(text) from public;
revoke all on function public.student_load(text, uuid) from public;
revoke all on function public.student_save(text, uuid, jsonb, boolean) from public;
grant execute on function public.class_open(text) to anon, authenticated;
grant execute on function public.student_load(text, uuid) to anon, authenticated;
grant execute on function public.student_save(text, uuid, jsonb, boolean) to anon, authenticated;

-- Тёзки в гонках: теперь у результата есть id игрока, и имя можно исправить только в одной гонке.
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
      jsonb_build_object('id', r.player_id, 'name', btrim(r.player_name), 'ms', r.finished_ms)
      order by r.finished_ms nulls last, r.player_id
    )
  from public.race_results r
  where (select public.is_admin())
  group by r.host_id, r.race_id
  order by max(r.played_at) desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
$$;

create or replace function public.race_admin_rename_one(
  p_host uuid,
  p_race bigint,
  p_player text,
  p_to text
)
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
  where host_id = p_host and race_id = p_race and player_id = p_player;
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke all on function public.race_admin_rename_one(uuid, bigint, text, text) from public, anon;
grant execute on function public.race_admin_rename_one(uuid, bigint, text, text) to authenticated;

notify pgrst, 'reload schema';
