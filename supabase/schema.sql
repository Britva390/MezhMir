-- ============================================================
-- S.T.A.G. INDUSTRIES // АРМ-04 «Горизонт» (MezhMir | Virus RP)
-- SQL-схема базы данных игроков и журнала паролей для Supabase
-- ============================================================
-- Инструкция:
-- 1. Откройте ваш проект на https://supabase.com -> SQL Editor -> New query
-- 2. Вставьте весь этот файл целиком и нажмите Run
-- 3. В Authentication -> Providers -> Email выключите "Confirm email"
-- 4. Зарегистрируйте свой аккаунт на сайте, затем выполните команду:
--    UPDATE public.profiles SET role = 'admin' WHERE lower(username) = lower('ВАШ_ЛОГИН');
-- ============================================================

-- 1. Таблица профилей игроков и их сохранённых паролей/доступов
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  role text not null default 'player' check (role in ('player', 'admin')),
  unlocked_state jsonb not null default '{}'::jsonb,
  is_banned boolean not null default false,
  ban_reason text,
  banned_at timestamptz,
  last_ip text,
  last_device_id text,
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_idx
  on public.profiles (lower(username));

-- 2. Журнал всех регистраций, входов и введённых паролей
create table if not exists public.unlock_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  username text not null,
  event_type text not null,
  target_key text not null,
  entered_password text,
  success boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists unlock_events_created_at_idx
  on public.unlock_events (created_at desc);

create index if not exists unlock_events_user_id_idx
  on public.unlock_events (user_id, created_at desc);

-- 3. Безопасная проверка роли администратора без рекурсии RLS
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- 4. Автоматическое создание профиля при регистрации нового игрока
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, role, unlocked_state, created_at, last_login_at)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), 'Игрок-' || left(new.id::text, 6)),
    'player',
    '{}'::jsonb,
    now(),
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 5. Защита: обычный игрок не может сам себе выдать role = 'admin'
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.is_banned is distinct from old.is_banned
       or new.ban_reason is distinct from old.ban_reason
       or new.banned_at is distinct from old.banned_at
       or new.warnings is distinct from old.warnings then
      raise exception 'Недостаточно прав для изменения модерационных полей';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
  before update on public.profiles
  for each row execute procedure public.protect_profile_role();

-- 6. Включаем Row-Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.unlock_events enable row level security;

-- Политики для profiles
drop policy if exists "Players read own profile or admin reads all" on public.profiles;
create policy "Players read own profile or admin reads all"
  on public.profiles
  for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Players update own profile or admin updates all" on public.profiles;
create policy "Players update own profile or admin updates all"
  on public.profiles
  for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- Политики для unlock_events
drop policy if exists "Players insert own events" on public.unlock_events;
create policy "Players insert own events"
  on public.unlock_events
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Players read own events or admin reads all" on public.unlock_events;
create policy "Players read own events or admin reads all"
  on public.unlock_events
  for select
  using (auth.uid() = user_id or public.is_admin());

-- Проверка доступности логина до регистрации (опциональный публичный RPC без раскрытия данных)
create or replace function public.check_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.profiles where lower(username) = lower(trim(p_username))
  );
$$;

-- Таблицы банов по IP и по отпечатку устройства
create table if not exists public.banned_ips (
  ip text primary key,
  reason text,
  banned_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.banned_devices (
  device_id text primary key,
  reason text,
  banned_by text,
  created_at timestamptz not null default now()
);

alter table public.banned_ips enable row level security;
alter table public.banned_devices enable row level security;

drop policy if exists "Only admin manages banned_ips" on public.banned_ips;
create policy "Only admin manages banned_ips"
  on public.banned_ips
  for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Only admin manages banned_devices" on public.banned_devices;
create policy "Only admin manages banned_devices"
  on public.banned_devices
  for all
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.check_access_ban(
  p_ip text default null,
  p_device_id text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_reason text;
begin
  if p_ip is not null and length(trim(p_ip)) > 0 then
    select reason into v_reason
    from public.banned_ips
    where ip = trim(p_ip)
    limit 1;
    if found then
      return jsonb_build_object(
        'banned', true,
        'type', 'ip',
        'reason', coalesce(v_reason, 'Доступ с вашего IP-адреса заблокирован администратором.')
      );
    end if;
  end if;

  if p_device_id is not null and length(trim(p_device_id)) > 0 then
    select reason into v_reason
    from public.banned_devices
    where device_id = trim(p_device_id)
    limit 1;
    if found then
      return jsonb_build_object(
        'banned', true,
        'type', 'device',
        'reason', coalesce(v_reason, 'Доступ с этого устройства/браузера заблокирован администратором.')
      );
    end if;
  end if;

  return jsonb_build_object('banned', false);
end;
$$;
