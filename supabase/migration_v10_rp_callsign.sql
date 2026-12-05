-- ============================================================
-- Миграция v10: Отдельный Steam-ник (steam_name) + выбор RP-позывного
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 1. Колонки для настоящего ника из Steam и статуса выбора RP-позывного
alter table public.profiles
  add column if not exists steam_name text,
  add column if not exists callsign_set boolean not null default false;

-- Старые аккаунты (не через Steam) считаем уже имеющими позывной
update public.profiles
set callsign_set = true
where steam_id is null
  and callsign_set = false;

-- 2. Обновляем триггер создания профиля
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
    'player',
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
        steam_avatar = coalesce(excluded.steam_avatar, public.profiles.steam_avatar);

  return new;
end;
$$;

-- 3. Защита защищённых полей (включая steam_id / steam_name и смену позывного только через RPC)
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

-- 4. Безопасная функция выбора / смены RP-позывного игроком
create or replace function public.set_my_rp_callsign(
  p_callsign text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := regexp_replace(trim(coalesce(p_callsign, '')), '\s+', ' ', 'g');
  v_is_banned boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Требуется авторизация.');
  end if;

  select coalesce(is_banned, false)
  into v_is_banned
  from public.profiles
  where id = v_uid;

  if v_is_banned then
    return jsonb_build_object('ok', false, 'error', 'Аккаунт заблокирован.');
  end if;

  if char_length(v_clean) < 2 then
    return jsonb_build_object('ok', false, 'error', 'Позывной должен содержать минимум 2 символа.');
  end if;

  if char_length(v_clean) > 32 then
    return jsonb_build_object('ok', false, 'error', 'Позывной не должен быть длиннее 32 символов.');
  end if;

  if exists (
    select 1
    from public.profiles
    where lower(username) = lower(v_clean)
      and id <> v_uid
  ) then
    return jsonb_build_object('ok', false, 'error', 'Этот позывной уже занят другим игроком.');
  end if;

  perform set_config('app.allow_callsign_update', '1', true);

  update public.profiles
  set username = v_clean,
      callsign_set = true
  where id = v_uid;

  insert into public.unlock_events (
    user_id, username, event_type, target_key, entered_password, success
  )
  values (
    v_uid,
    v_clean,
    'callsign',
    'PROFILE',
    v_clean,
    true
  );

  return jsonb_build_object(
    'ok', true,
    'username', v_clean,
    'callsign_set', true
  );
end;
$$;
