-- BindLab: уровни из админки («Блокнот» и «Почини код») и список админов.
-- Выполните в Supabase SQL Editor или через `supabase db push`.
-- Скрипт можно запускать повторно: политики пересоздаются, таблицы и данные не трогаются.
--
-- Как сделать себя админом (один раз, в SQL Editor):
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'ВАШ_EMAIL';

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.level_content (
  id text primary key check (char_length(id) between 1 and 64),
  topic text not null check (topic in ('notepad', 'fixcode')),
  position integer not null default 0,
  is_custom boolean not null default false,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid()
);

alter table public.admins enable row level security;
alter table public.level_content enable row level security;

-- Проверка «текущий пользователь — админ». security definer: читает admins в обход RLS,
-- search_path зафиксирован, чтобы функцию нельзя было подменить.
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

-- admins: пользователь видит только свою строку (так клиент узнаёт, админ ли он).
-- Добавлять и удалять админов можно только из SQL Editor (service role).
drop policy if exists "admins_select_own" on public.admins;
create policy "admins_select_own"
  on public.admins
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- level_content: читают все (уровни нужны и гостям), пишут только админы.
drop policy if exists "level_content_select_all" on public.level_content;
create policy "level_content_select_all"
  on public.level_content
  for select
  to anon, authenticated
  using (true);

drop policy if exists "level_content_insert_admin" on public.level_content;
create policy "level_content_insert_admin"
  on public.level_content
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "level_content_update_admin" on public.level_content;
create policy "level_content_update_admin"
  on public.level_content
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "level_content_delete_admin" on public.level_content;
create policy "level_content_delete_admin"
  on public.level_content
  for delete
  to authenticated
  using ((select public.is_admin()));

grant select on public.admins to authenticated;
grant select on public.level_content to anon, authenticated;
grant insert, update, delete on public.level_content to authenticated;
