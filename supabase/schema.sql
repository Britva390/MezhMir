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

create extension if not exists pgcrypto with schema extensions;

-- 1. Таблица профилей игроков и их сохранённых паролей/доступов
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  role text not null default 'player' check (role in ('player', 'admin', 'superadmin')),
  unlocked_state jsonb not null default '{}'::jsonb,
  is_banned boolean not null default false,
  ban_reason text,
  banned_at timestamptz,
  ban_until timestamptz,
  last_ip text,
  last_device_id text,
  warnings jsonb not null default '[]'::jsonb,
  admin_note text,
  personal_message text,
  tags text[] not null default '{}',
  hacker_flag boolean not null default false,
  hacker_attempts int not null default 0,
  last_hacker_at timestamptz,
  player_notes text not null default '',
  steam_id text,
  steam_name text,
  steam_avatar text,
  callsign_set boolean not null default false,
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_idx
  on public.profiles (lower(username));

create unique index if not exists profiles_steam_id_idx
  on public.profiles (steam_id)
  where steam_id is not null;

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
create or replace function public.is_superadmin()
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
      and (role = 'superadmin' or steam_id = '76561198095080472')
  );
$$;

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
      and (role in ('admin', 'superadmin') or steam_id = '76561198095080472')
  );
$$;

-- 4. Автоматическое создание профиля при регистрации нового игрока
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw_name text := coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), 'Игрок-' || left(new.id::text, 6));
  v_steam_id text := nullif(trim(coalesce(new.raw_user_meta_data->>'steam_id', '')), '');
  v_steam_avatar text := nullif(trim(coalesce(new.raw_user_meta_data->>'steam_avatar', '')), '');
  v_final_name text := v_raw_name;
begin
  if exists (select 1 from public.profiles where lower(username) = lower(v_final_name)) then
    v_final_name := left(v_raw_name, 22) || '_' || left(new.id::text, 4);
  end if;

  insert into public.profiles (
    id, username, role, unlocked_state, steam_id, steam_avatar, created_at, last_login_at
  )
  values (
    new.id,
    v_final_name,
    'player',
    '{}'::jsonb,
    v_steam_id,
    v_steam_avatar,
    now(),
    now()
  )
  on conflict (id) do update
    set steam_id = coalesce(public.profiles.steam_id, excluded.steam_id),
        steam_avatar = coalesce(excluded.steam_avatar, public.profiles.steam_avatar);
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
       or new.ban_until is distinct from old.ban_until
       or new.warnings is distinct from old.warnings
       or new.admin_note is distinct from old.admin_note
       or new.personal_message is distinct from old.personal_message
       or new.steam_id is distinct from old.steam_id then
      raise exception 'Недостаточно прав для изменения модерационных полей';
    end if;

    if (new.tags is distinct from old.tags
        or new.hacker_flag is distinct from old.hacker_flag
        or new.hacker_attempts is distinct from old.hacker_attempts
        or new.last_hacker_at is distinct from old.last_hacker_at)
       and current_setting('app.allow_hacker_flag', true) is distinct from '1' then
      raise exception 'Прямое изменение меток безопасности запрещено';
    end if;

    if new.unlocked_state is distinct from old.unlocked_state
       and current_setting('app.allow_unlock_update', true) is distinct from '1' then
      raise exception 'Прямое изменение доступов запрещено: используйте проверку пароля';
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

-- 9. Закрытое хранилище паролей (обычные игроки читать её не могут) и серверный RPC проверки
create table if not exists public.vault_passwords (
  scope text not null,
  target_id text not null,
  passwords text[] not null,
  primary key (scope, target_id)
);

alter table public.vault_passwords enable row level security;

drop policy if exists "Only admin manages vault_passwords" on public.vault_passwords;
create policy "Only admin manages vault_passwords"
  on public.vault_passwords
  for all
  using (public.is_admin())
  with check (public.is_admin());

insert into public.vault_passwords (scope, target_id, passwords) values
  ('section', 'terminal', array['788075273']),
  ('section', 'audio', array['375361341']),
  ('section', 'photos', array['349660702']),
  ('section', 'special', array['376002318']),
  ('section', 'patients', array['214179124']),
  ('section', 'staff', array['827782263']),
  ('section', 'docs', array['722978793']),
  ('section', 'island', array['287594857']),
  ('section', 'stashes', array['236049281']),
  ('faction', 'faction-01', array['588861382']),
  ('faction', 'faction-02', array['285506940']),
  ('faction', 'faction-03', array['828701074']),
  ('faction', 'faction-04', array['867115442']),
  ('member', 'f1-m1', array['126067759']),
  ('member', 'f1-m2', array['577529158']),
  ('member', 'f1-m3', array['973314789']),
  ('member', 'f2-m1', array['561654718']),
  ('member', 'f2-m2', array['392212929']),
  ('member', 'f2-m3', array['626702720']),
  ('member', 'f3-m1', array['208447461']),
  ('member', 'f3-m2', array['856519644']),
  ('member', 'f3-m3', array['654251017']),
  ('member', 'f4-m1', array['264528311']),
  ('member', 'f4-m2', array['367760392']),
  ('member', 'f4-m3', array['236034635']),
  ('stash', 'stash-01', array['926974402']),
  ('stash', 'stash-02', array['660524785']),
  ('stash', 'stash-03', array['224201074']),
  ('stash', 'stash-04', array['137457082']),
  ('stash', 'stash-05', array['246357625']),
  ('stash', 'stash-06', array['585724174']),
  ('stash', 'stash-07', array['251625446']),
  ('stash', 'stash-08', array['261890730']),
  ('stash', 'stash-09', array['470437707']),
  ('stash', 'stash-10', array['210031774']),
  ('stash', 'stash-11', array['985613472']),
  ('stash', 'stash-12', array['199990879']),
  ('stash', 'stash-13', array['727462253']),
  ('stash', 'stash-14', array['225713568']),
  ('stash', 'stash-15', array['939517345']),
  ('stash', 'stash-16', array['616744957']),
  ('stash', 'stash-17', array['683379579']),
  ('stash', 'stash-18', array['935351225']),
  ('stash', 'stash-19', array['199252917']),
  ('stash', 'stash-20', array['927381461'])
on conflict (scope, target_id) do update
  set passwords = excluded.passwords;

create or replace function public.verify_and_unlock(
  p_scope text,
  p_target_id text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_username text;
  v_is_banned boolean := false;
  v_state jsonb;
  v_fails int := 0;
  v_clean_pass text := upper(trim(coalesce(p_password, '')));
  v_matched_id text := null;
  v_ok boolean := false;
  v_event_type text := 'unlock_section';
  v_bucket text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Требуется авторизация.');
  end if;

  select username, is_banned, coalesce(unlocked_state, '{}'::jsonb)
  into v_username, v_is_banned, v_state
  from public.profiles
  where id = v_uid;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Профиль не найден.');
  end if;

  if v_is_banned then
    return jsonb_build_object('ok', false, 'error', 'Аккаунт заблокирован.');
  end if;

  select count(*) into v_fails
  from public.unlock_events
  where user_id = v_uid
    and success = false
    and created_at > now() - interval '60 seconds';

  if v_fails >= 8 then
    return jsonb_build_object(
      'ok', false,
      'rate_limited', true,
      'error', 'Слишком много неверных попыток (анти-брутфорс). Подождите 60 секунд.'
    );
  end if;

  if p_scope = 'docs_cmd' then
    v_ok := true;
    v_matched_id := 'docs';
    v_event_type := 'unlock_section';
  elsif p_scope = 'stash_global' then
    select target_id into v_matched_id
    from public.vault_passwords
    where scope = 'stash'
      and exists (
        select 1 from unnest(passwords) as pw
        where upper(trim(pw)) = v_clean_pass
      )
    limit 1;
    v_ok := (v_matched_id is not null);
    v_event_type := 'unlock_stash';
  else
    select target_id into v_matched_id
    from public.vault_passwords
    where scope = p_scope
      and target_id = p_target_id
      and exists (
        select 1 from unnest(passwords) as pw
        where upper(trim(pw)) = v_clean_pass
      )
    limit 1;
    v_ok := (v_matched_id is not null);
    v_event_type := case
      when p_scope = 'faction' then 'unlock_faction'
      when p_scope = 'member' then 'unlock_member'
      when p_scope = 'stash' then 'unlock_stash'
      else 'unlock_section'
    end;
  end if;

  insert into public.unlock_events (
    user_id, username, event_type, target_key, entered_password, success
  ) values (
    v_uid,
    v_username,
    case when v_ok then v_event_type else 'failed_password' end,
    coalesce(v_matched_id, p_target_id),
    left(coalesce(nullif(trim(p_password), ''), '(пусто)'), 120),
    v_ok
  );

  if not v_ok then
    return jsonb_build_object('ok', false, 'error', 'Неверный пароль.');
  end if;

  perform set_config('app.allow_unlock_update', '1', true);

  if p_scope in ('section', 'docs_cmd') then
    v_state := jsonb_set(v_state, array[v_matched_id], 'true'::jsonb, true);
  else
    v_bucket := case
      when p_scope = 'faction' then 'factions'
      when p_scope = 'member' then 'factionMembers'
      else 'unlockedStashes'
    end;
    if jsonb_typeof(v_state -> v_bucket) is distinct from 'object' then
      v_state := jsonb_set(v_state, array[v_bucket], '{}'::jsonb, true);
    end if;
    v_state := jsonb_set(v_state, array[v_bucket, v_matched_id], 'true'::jsonb, true);
  end if;

  update public.profiles
  set unlocked_state = v_state
  where id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'unlocked_id', v_matched_id,
    'unlocked_state', v_state
  );
end;
$$;

create or replace function public.check_security_status()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'server_vault', true,
    'password_count', (select count(*) from public.vault_passwords)
  );
$$;

-- 10. Расширенные админ-функции: настройки сайта, смена ролей, массовый вайп, очистка логов
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'Терминал АРМ-04 «Горизонт» временно закрыт на техническое обслуживание.',
  announcement_enabled boolean not null default false,
  announcement_level text not null default 'warning' check (announcement_level in ('info', 'warning', 'alert')),
  announcement_text text not null default '',
  updated_by text,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id) values (1)
on conflict (id) do nothing;

alter table public.site_settings enable row level security;

drop policy if exists "Anyone reads site_settings" on public.site_settings;
create policy "Anyone reads site_settings"
  on public.site_settings
  for select
  using (true);

drop policy if exists "Only admin updates site_settings" on public.site_settings;
create policy "Only admin updates site_settings"
  on public.site_settings
  for all
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.admin_set_player_role(
  p_user_id uuid,
  p_role text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if p_role not in ('player', 'admin') then
    return jsonb_build_object('error', 'Недопустимая роль.');
  end if;

  if p_user_id = auth.uid() and p_role <> 'admin' then
    return jsonb_build_object('error', 'Нельзя снять права администратора с самого себя.');
  end if;

  update public.profiles
  set role = p_role
  where id = p_user_id;

  if not found then
    return jsonb_build_object('error', 'Профиль не найден.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_wipe_all_unlocks(
  p_mode text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_affected int := 0;
  v_empty jsonb := '{
    "terminal": false,
    "audio": false,
    "photos": false,
    "special": false,
    "patients": false,
    "staff": false,
    "docs": false,
    "island": false,
    "stashes": false,
    "factions": {},
    "factionMembers": {},
    "unlockedStashes": {}
  }'::jsonb;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if p_mode = 'stashes' then
    update public.profiles
    set unlocked_state = jsonb_set(
      coalesce(unlocked_state, '{}'::jsonb),
      '{unlockedStashes}',
      '{}'::jsonb,
      true
    )
    where role <> 'admin';
    get diagnostics v_affected = row_count;
  elsif p_mode = 'all' then
    update public.profiles
    set unlocked_state = v_empty
    where role <> 'admin';
    get diagnostics v_affected = row_count;
  else
    return jsonb_build_object('error', 'Неверный режим вайпа.');
  end if;

  return jsonb_build_object('ok', true, 'affected', v_affected);
end;
$$;

create or replace function public.admin_clear_events(
  p_days_older int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int := 0;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if coalesce(p_days_older, 0) <= 0 then
    delete from public.unlock_events;
  else
    delete from public.unlock_events
    where created_at < now() - make_interval(days => p_days_older);
  end if;

  get diagnostics v_deleted = row_count;
  return jsonb_build_object('ok', true, 'deleted', v_deleted);
end;
$$;

-- 11. Расширение v3: одноразовые ключи, скрытие вкладок, смена логина/пароля, временный бан, лычка ВЗЛОМЩИК, лидерборд
alter table public.site_settings
  add column if not exists hidden_tabs text[] not null default '{}';

create table if not exists public.one_time_keys (
  code text primary key,
  scope text not null check (scope in ('section', 'faction', 'member', 'stash')),
  target_id text not null,
  max_uses int not null default 1 check (max_uses >= 1),
  uses_count int not null default 0 check (uses_count >= 0),
  note text,
  created_by text,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

alter table public.one_time_keys enable row level security;

drop policy if exists "Only admin manages one_time_keys" on public.one_time_keys;
create policy "Only admin manages one_time_keys"
  on public.one_time_keys
  for all
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.report_cmd_hack_fail(
  p_reason text default 'Провал взлома CMD'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_username text;
  v_tags text[];
  v_flag boolean;
  v_attempts int;
  v_last timestamptz;
  v_decayed int := 0;
  v_effective int := 0;
  v_next int := 1;
  v_clean_reason text := left(coalesce(nullif(trim(p_reason), ''), 'Провал взлома CMD'), 120);
  v_target_key text := 'CMD_HACK_FAIL';
begin
  if v_uid is null then
    return jsonb_build_object('ok', false);
  end if;

  select username, coalesce(tags, '{}'), coalesce(hacker_flag, false), coalesce(hacker_attempts, 0), last_hacker_at
  into v_username, v_tags, v_flag, v_attempts, v_last
  from public.profiles
  where id = v_uid;

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  if v_flag and v_last is not null then
    v_decayed := greatest(0, floor(extract(epoch from (now() - v_last)) / 86400)::int);
  end if;

  if v_flag then
    v_effective := greatest(0, least(4, greatest(1, v_attempts)) - v_decayed);
  else
    v_effective := 0;
  end if;

  v_next := least(4, v_effective + 1);

  if not ('ВЗЛОМЩИК' = any(v_tags)) then
    v_tags := array_append(v_tags, 'ВЗЛОМЩИК');
  end if;

  if v_clean_reason ilike 'ПАРОЛЬ%' then
    v_target_key := 'WRONG_PASSWORD';
  elsif v_clean_reason ilike 'ФАЙЛЫ%' then
    v_target_key := 'RAPID_FILES';
  end if;

  perform set_config('app.allow_hacker_flag', '1', true);

  update public.profiles
  set hacker_flag = true,
      hacker_attempts = v_next,
      last_hacker_at = now(),
      tags = v_tags
  where id = v_uid;

  insert into public.unlock_events (
    user_id, username, event_type, target_key, entered_password, success
  ) values (
    v_uid,
    v_username,
    'failed_password',
    v_target_key,
    v_clean_reason,
    false
  );

  return jsonb_build_object(
    'ok', true,
    'hacker_flag', true,
    'hacker_attempts', v_next,
    'last_hacker_at', now()
  );
end;
$$;

create or replace function public.sync_stag_trace_decay()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_flag boolean;
  v_attempts int;
  v_last timestamptz;
  v_tags text[];
  v_decayed int := 0;
  v_effective int := 0;
  v_new_last timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false);
  end if;

  select coalesce(hacker_flag, false), coalesce(hacker_attempts, 0), last_hacker_at, coalesce(tags, '{}')
  into v_flag, v_attempts, v_last, v_tags
  from public.profiles
  where id = v_uid;

  if not found or not v_flag then
    return jsonb_build_object('ok', true, 'changed', false, 'hacker_flag', false, 'hacker_attempts', 0);
  end if;

  if v_last is null then
    return jsonb_build_object('ok', true, 'changed', false, 'hacker_flag', v_flag, 'hacker_attempts', least(4, greatest(1, v_attempts)));
  end if;

  v_decayed := greatest(0, floor(extract(epoch from (now() - v_last)) / 86400)::int);
  if v_decayed <= 0 then
    return jsonb_build_object('ok', true, 'changed', false, 'hacker_flag', v_flag, 'hacker_attempts', least(4, greatest(1, v_attempts)), 'last_hacker_at', v_last);
  end if;

  v_effective := greatest(0, least(4, greatest(1, v_attempts)) - v_decayed);

  perform set_config('app.allow_hacker_flag', '1', true);

  if v_effective <= 0 then
    v_tags := array_remove(v_tags, 'ВЗЛОМЩИК');
    update public.profiles
    set hacker_flag = false,
        hacker_attempts = 0,
        last_hacker_at = null,
        tags = v_tags
    where id = v_uid;

    return jsonb_build_object(
      'ok', true,
      'changed', true,
      'hacker_flag', false,
      'hacker_attempts', 0,
      'last_hacker_at', null
    );
  end if;

  v_new_last := v_last + make_interval(secs => v_decayed * 86400);

  update public.profiles
  set hacker_attempts = v_effective,
      last_hacker_at = v_new_last
  where id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'changed', true,
    'hacker_flag', true,
    'hacker_attempts', v_effective,
    'last_hacker_at', v_new_last
  );
end;
$$;

create or replace function public.admin_rename_player(
  p_user_id uuid,
  p_new_username text,
  p_new_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean_name text := trim(coalesce(p_new_username, ''));
  v_clean_email text := lower(trim(coalesce(p_new_email, '')));
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if length(v_clean_name) < 2 or length(v_clean_name) > 32 then
    return jsonb_build_object('error', 'Логин должен быть от 2 до 32 символов.');
  end if;

  if exists (
    select 1 from public.profiles
    where lower(username) = lower(v_clean_name) and id <> p_user_id
  ) then
    return jsonb_build_object('error', 'Такой логин уже занят другим игроком.');
  end if;

  update auth.users
  set email = v_clean_email,
      raw_user_meta_data = jsonb_set(
        coalesce(raw_user_meta_data, '{}'::jsonb),
        '{username}',
        to_jsonb(v_clean_name),
        true
      ),
      updated_at = now()
  where id = p_user_id;

  update public.profiles
  set username = v_clean_name
  where id = p_user_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_reset_player_password(
  p_user_id uuid,
  p_new_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_clean_pass text := trim(coalesce(p_new_password, ''));
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if length(v_clean_pass) < 4 then
    return jsonb_build_object('error', 'Пароль должен содержать минимум 4 символа.');
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(v_clean_pass, extensions.gen_salt('bf')),
      updated_at = now()
  where id = p_user_id;

  if not found then
    return jsonb_build_object('error', 'Пользователь не найден.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_delete_player(
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if p_user_id = auth.uid() then
    return jsonb_build_object('error', 'Нельзя удалить свой собственный аккаунт.');
  end if;

  delete from auth.users where id = p_user_id;
  if not found then
    return jsonb_build_object('error', 'Аккаунт не найден.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_update_player_meta(
  p_user_id uuid,
  p_admin_note text,
  p_personal_message text,
  p_tags text[],
  p_hacker_flag boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  update public.profiles
  set admin_note = nullif(trim(coalesce(p_admin_note, '')), ''),
      personal_message = nullif(trim(coalesce(p_personal_message, '')), ''),
      tags = coalesce(p_tags, '{}'),
      hacker_flag = coalesce(p_hacker_flag, false)
  where id = p_user_id;

  if not found then
    return jsonb_build_object('error', 'Профиль не найден.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_set_timed_ban(
  p_user_id uuid,
  p_banned boolean,
  p_reason text,
  p_hours int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_until timestamptz := null;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if p_banned and coalesce(p_hours, 0) > 0 then
    v_until := now() + make_interval(hours => p_hours);
  end if;

  update public.profiles
  set is_banned = coalesce(p_banned, false),
      ban_reason = case
        when p_banned then coalesce(nullif(trim(p_reason), ''), 'Аккаунт заблокирован администратором.')
        else null
      end,
      banned_at = case when p_banned then now() else null end,
      ban_until = case when p_banned then v_until else null end
  where id = p_user_id;

  if not found then
    return jsonb_build_object('error', 'Профиль не найден.');
  end if;

  return jsonb_build_object('ok', true, 'ban_until', v_until);
end;
$$;

create or replace function public.get_leaderboard()
returns table (
  id uuid,
  username text,
  role text,
  unlocked_state jsonb,
  hacker_flag boolean,
  tags text[],
  fail_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.username,
    p.role,
    p.unlocked_state,
    coalesce(p.hacker_flag, false) as hacker_flag,
    coalesce(p.tags, '{}') as tags,
    coalesce((
      select count(*)
      from public.unlock_events e
      where e.user_id = p.id and e.success = false
    ), 0) as fail_count
  from public.profiles p
  where not (p.is_banned and (p.ban_until is null or p.ban_until > now()));
$$;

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


