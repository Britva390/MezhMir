-- ============================================================
-- Миграция v9: Поддержка регистрации и входа через Steam (SteamID64 + аватар)
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 1. Колонки Steam в профилях игроков
alter table public.profiles
  add column if not exists steam_id text,
  add column if not exists steam_avatar text;

create unique index if not exists profiles_steam_id_idx
  on public.profiles (steam_id)
  where steam_id is not null;

-- 2. Обновляем триггер создания профиля, чтобы он сразу сохранял steam_id и steam_avatar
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

-- 3. Не позволяем игроку вручную менять свой steam_id через консоль браузера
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
      raise exception 'Недостаточно прав для изменения защищённых полей профиля';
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
