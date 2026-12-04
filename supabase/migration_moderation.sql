-- ============================================================
-- Миграция: Выговоры игрокам, Бан аккаунта, Бан по IP и Устройству
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 1. Новые поля в таблице profiles
alter table public.profiles
  add column if not exists is_banned boolean not null default false,
  add column if not exists ban_reason text,
  add column if not exists banned_at timestamptz,
  add column if not exists last_ip text,
  add column if not exists last_device_id text,
  add column if not exists warnings jsonb not null default '[]'::jsonb;

-- 2. Таблицы банов по IP и по отпечатку устройства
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

-- 3. Защита: обычный игрок не может менять role, is_banned, ban_reason, banned_at, warnings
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

-- 4. Безопасная проверка бана по IP / Устройству (доступна до входа без раскрытия всей таблицы банов)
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
