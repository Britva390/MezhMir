-- ============================================================
-- Миграция v5: Личный блокнот КПК игрока, Радиоэфир острова
-- и динамические маркеры на карте Оленьего острова.
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 1. Личные заметки игрока в profiles (игрок может редактировать свои заметки)
alter table public.profiles
  add column if not exists player_notes text not null default '';

-- 2. Лента радиоэфира / сводок с острова
create table if not exists public.radio_feed (
  id bigint generated always as identity primary key,
  frequency text not null default '142.850 МГц',
  sender text not null,
  title text not null,
  body text not null,
  level text not null default 'info' check (level in ('info', 'warning', 'alert')),
  created_by text,
  created_at timestamptz not null default now()
);

alter table public.radio_feed enable row level security;

drop policy if exists "Anyone reads radio_feed" on public.radio_feed;
create policy "Anyone reads radio_feed"
  on public.radio_feed
  for select
  using (true);

drop policy if exists "Only admin manages radio_feed" on public.radio_feed;
create policy "Only admin manages radio_feed"
  on public.radio_feed
  for all
  using (public.is_admin())
  with check (public.is_admin());

-- 3. Динамические маркеры на карте Оленьего острова
create table if not exists public.map_markers (
  id bigint generated always as identity primary key,
  x numeric(5,2) not null check (x >= 0 and x <= 100),
  y numeric(5,2) not null check (y >= 0 and y <= 100),
  title text not null,
  note text,
  marker_type text not null default 'supply' check (marker_type in ('supply', 'danger', 'quarantine', 'radio')),
  created_by text,
  created_at timestamptz not null default now()
);

alter table public.map_markers enable row level security;

drop policy if exists "Anyone reads map_markers" on public.map_markers;
create policy "Anyone reads map_markers"
  on public.map_markers
  for select
  using (true);

drop policy if exists "Only admin manages map_markers" on public.map_markers;
create policy "Only admin manages map_markers"
  on public.map_markers
  for all
  using (public.is_admin())
  with check (public.is_admin());

NOTIFY pgrst, 'reload schema';
