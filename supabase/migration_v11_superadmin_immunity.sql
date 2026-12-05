-- ============================================================
-- Миграция v11: Суперадмин (Владелец) + абсолютный иммунитет
-- SteamID64: 76561198095080472 (https://steamcommunity.com/id/Britva_Boris/)
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 1. Расширяем допустимые роли на 'superadmin'
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check check (role in ('player', 'admin', 'superadmin'));

-- 2. Выдаём Суперадмина аккаунту владельца (если уже заходил через Steam)
update public.profiles
set role = 'superadmin',
    is_banned = false,
    ban_reason = null,
    banned_at = null,
    ban_until = null,
    warnings = '[]'::jsonb,
    hacker_flag = false,
    hacker_attempts = 0,
    last_hacker_at = null
where steam_id = '76561198095080472';

-- 3. Хелперы проверки Суперадмина и Админа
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

-- 4. Обновляем handle_new_user(): при первом входе владельца через Steam сразу ставится role = 'superadmin'
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw_name text := coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), 'Игрок-' || left(new.id::text, 6));
  v_steam_id text := nullif(trim(coalesce(new.raw_user_meta_data->>'steam_id', '')), '');
  v_steam_name text := nullif(trim(coalesce(new.raw_user_meta_data->>'steam_name', '')), '');
  v_steam_avatar text := nullif(trim(coalesce(new.raw_user_meta_data->>'steam_avatar', '')), '');
  v_final_name text := v_raw_name;
  v_initial_role text := case when v_steam_id = '76561198095080472' then 'superadmin' else 'player' end;
begin
  if exists (select 1 from public.profiles where lower(username) = lower(v_final_name)) then
    v_final_name := left(v_raw_name, 22) || '_' || left(new.id::text, 4);
  end if;

  insert into public.profiles (
    id, username, role, unlocked_state, steam_id, steam_name, steam_avatar, callsign_set, created_at, last_login_at
  )
  values (
    new.id,
    v_final_name,
    v_initial_role,
    '{}'::jsonb,
    v_steam_id,
    v_steam_name,
    v_steam_avatar,
    (v_steam_id is null),
    now(),
    now()
  )
  on conflict (id) do update
    set steam_id = coalesce(public.profiles.steam_id, excluded.steam_id),
        steam_name = coalesce(excluded.steam_name, public.profiles.steam_name),
        steam_avatar = coalesce(excluded.steam_avatar, public.profiles.steam_avatar),
        role = case
          when coalesce(public.profiles.steam_id, excluded.steam_id) = '76561198095080472' then 'superadmin'
          else public.profiles.role
        end;

  return new;
end;
$$;

-- 5. Абсолютный иммунитет Суперадмина в триггере protect_profile_role()
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_is_superadmin boolean := (
    old.role = 'superadmin' or old.steam_id = '76561198095080472'
  );
  v_caller_is_superadmin boolean := public.is_superadmin();
begin
  -- Защита Суперадмина: никто (даже другой админ) не может менять его профиль
  if auth.uid() is not null and v_target_is_superadmin then
    if not v_caller_is_superadmin or auth.uid() <> old.id then
      raise exception 'Иммунитет Суперадмина: изменение этого профиля запрещено';
    end if;

    -- Даже сам Суперадмин не может случайно разжаловать себя или повесить на себя бан/выговор
    if new.role <> 'superadmin' then
      raise exception 'Иммунитет Суперадмина: невозможно снять статус Суперадмина';
    end if;
    if coalesce(new.is_banned, false) = true then
      raise exception 'Иммунитет Суперадмина: невозможно заблокировать Суперадмина';
    end if;
  end if;

  -- Нельзя присвоить роль superadmin кому-либо другому
  if auth.uid() is not null and new.role = 'superadmin'
     and coalesce(new.steam_id, '') <> '76561198095080472' then
    raise exception 'Роль Суперадмина закреплена исключительно за владельцем';
  end if;

  -- Обычные админы не могут выдавать/снимать роль admin другим пользователям
  if auth.uid() is not null and new.role is distinct from old.role and not v_caller_is_superadmin then
    raise exception 'Только Суперадмин может назначать и снимать администраторов';
  end if;

  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.is_banned is distinct from old.is_banned
       or new.ban_reason is distinct from old.ban_reason
       or new.banned_at is distinct from old.banned_at
       or new.ban_until is distinct from old.ban_until
       or new.warnings is distinct from old.warnings
       or new.admin_note is distinct from old.admin_note
       or new.personal_message is distinct from old.personal_message
       or new.steam_id is distinct from old.steam_id
       or new.steam_name is distinct from old.steam_name then
      raise exception 'Недостаточно прав для изменения защищённых полей профиля';
    end if;

    if (new.username is distinct from old.username
        or new.callsign_set is distinct from old.callsign_set)
       and current_setting('app.allow_callsign_update', true) is distinct from '1' then
      raise exception 'Смена позывного разрешена только через штатную форму';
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

-- 6. Запрет физического удаления профиля Суперадмина
create or replace function public.prevent_superadmin_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role = 'superadmin' or old.steam_id = '76561198095080472' then
    raise exception 'Иммунитет Суперадмина: удаление профиля владельца запрещено';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_prevent_superadmin_delete on public.profiles;
create trigger trg_prevent_superadmin_delete
  before delete on public.profiles
  for each row execute procedure public.prevent_superadmin_delete();

-- 7. Запрет блокировки IP и устройства Суперадмина
create or replace function public.prevent_superadmin_ip_ban()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.profiles
    where (role = 'superadmin' or steam_id = '76561198095080472')
      and last_ip is not null
      and last_ip = new.ip
  ) then
    raise exception 'Иммунитет Суперадмина: этот IP-адрес принадлежит владельцу';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_superadmin_ip_ban on public.banned_ips;
create trigger trg_prevent_superadmin_ip_ban
  before insert or update on public.banned_ips
  for each row execute procedure public.prevent_superadmin_ip_ban();

create or replace function public.prevent_superadmin_device_ban()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.profiles
    where (role = 'superadmin' or steam_id = '76561198095080472')
      and last_device_id is not null
      and last_device_id = new.device_id
  ) then
    raise exception 'Иммунитет Суперадмина: это устройство принадлежит владельцу';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_superadmin_device_ban on public.banned_devices;
create trigger trg_prevent_superadmin_device_ban
  before insert or update on public.banned_devices
  for each row execute procedure public.prevent_superadmin_device_ban();

-- 8. check_access_ban: Суперадмин всегда проходит проверку доступа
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
  if public.is_superadmin() then
    return jsonb_build_object('banned', false);
  end if;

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
        'reason', coalesce(v_reason, 'Это устройство заблокировано администратором.')
      );
    end if;
  end if;

  return jsonb_build_object('banned', false);
end;
$$;

-- 9. Обновляем админские RPC для учёта прав Суперадмина и иммунитета
create or replace function public.admin_set_player_role(
  p_user_id uuid,
  p_role text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_super boolean := false;
begin
  if not public.is_superadmin() then
    return jsonb_build_object('error', 'Только Суперадмин может назначать и снимать администраторов.');
  end if;

  if p_role not in ('player', 'admin') then
    return jsonb_build_object('error', 'Недопустимая роль.');
  end if;

  select (role = 'superadmin' or steam_id = '76561198095080472')
  into v_target_super
  from public.profiles
  where id = p_user_id;

  if not found then
    return jsonb_build_object('error', 'Профиль не найден.');
  end if;

  if v_target_super then
    return jsonb_build_object('error', 'Иммунитет Суперадмина: нельзя изменить роль владельца.');
  end if;

  update public.profiles
  set role = p_role
  where id = p_user_id;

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
    where role not in ('admin', 'superadmin')
      and coalesce(steam_id, '') <> '76561198095080472';
    get diagnostics v_affected = row_count;
  elsif p_mode = 'all' then
    update public.profiles
    set unlocked_state = v_empty
    where role not in ('admin', 'superadmin')
      and coalesce(steam_id, '') <> '76561198095080472';
    get diagnostics v_affected = row_count;
  else
    return jsonb_build_object('error', 'Неверный режим вайпа.');
  end if;

  return jsonb_build_object('ok', true, 'affected', v_affected);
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
  v_target_super boolean := false;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  select (role = 'superadmin' or steam_id = '76561198095080472')
  into v_target_super
  from public.profiles
  where id = p_user_id;

  if v_target_super and not public.is_superadmin() then
    return jsonb_build_object('error', 'Иммунитет Суперадмина: нельзя переименовать владельца.');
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
  v_target_super boolean := false;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  select (role = 'superadmin' or steam_id = '76561198095080472')
  into v_target_super
  from public.profiles
  where id = p_user_id;

  if v_target_super and not public.is_superadmin() then
    return jsonb_build_object('error', 'Иммунитет Суперадмина: нельзя менять пароль владельца.');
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
declare
  v_target_super boolean := false;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if p_user_id = auth.uid() then
    return jsonb_build_object('error', 'Нельзя удалить свой собственный аккаунт.');
  end if;

  select (role = 'superadmin' or steam_id = '76561198095080472')
  into v_target_super
  from public.profiles
  where id = p_user_id;

  if v_target_super then
    return jsonb_build_object('error', 'Иммунитет Суперадмина: удаление профиля владельца запрещено.');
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
declare
  v_target_super boolean := false;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  select (role = 'superadmin' or steam_id = '76561198095080472')
  into v_target_super
  from public.profiles
  where id = p_user_id;

  if v_target_super and not public.is_superadmin() then
    return jsonb_build_object('error', 'Иммунитет Суперадмина: нельзя редактировать профиль владельца.');
  end if;

  update public.profiles
  set admin_note = nullif(trim(coalesce(p_admin_note, '')), ''),
      personal_message = nullif(trim(coalesce(p_personal_message, '')), ''),
      tags = coalesce(p_tags, '{}'),
      hacker_flag = case when v_target_super then false else coalesce(p_hacker_flag, false) end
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
  v_target_super boolean := false;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  select (role = 'superadmin' or steam_id = '76561198095080472')
  into v_target_super
  from public.profiles
  where id = p_user_id;

  if v_target_super then
    return jsonb_build_object('error', 'Иммунитет Суперадмина: нельзя заблокировать владельца.');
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
