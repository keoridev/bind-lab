-- Таблица результатов групп BindLab. Выполните в Supabase → SQL Editor.
create table if not exists public.group_results (
  group_code    text        not null,
  student_name  text        not null,
  module        text        not null,
  score         integer     not null default 0,   -- пройдено уровней в модуле
  accuracy      integer     not null default 100, -- точность модуля, %
  mistakes_json jsonb       not null default '[]'::jsonb,
  updated_at    timestamptz not null default now(),
  primary key (group_code, student_name, module)
);

alter table public.group_results enable row level security;

-- Регистрации нет: публичный ключ может писать и читать. Данные — только имена и очки;
-- если нужна защита, ограничьте доступ на чтение (например, через RPC с секретом ментора).
create policy "anon read"   on public.group_results for select using (true);
create policy "anon insert" on public.group_results for insert with check (true);
create policy "anon update" on public.group_results for update using (true) with check (true);
