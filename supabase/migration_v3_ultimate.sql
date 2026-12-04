-- ============================================================
-- Миграция v3: Расширенная админ-панель, смена логина/пароля игрока,
-- временные баны, одноразовые ключи, скрытие вкладок,
-- лычка «ВЗЛОМЩИК» (CMD) и таблица лидеров / достижений.
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

-- 1. Новые поля в profiles
alter table public.profiles
  add column if not exists ban_until timestamptz,
  add column if not exists admin_note text,
  add column if not exists personal_message text,
  add column if not exists tags text[] not null default '{}',
  add column if not exists hacker_flag boolean not null default false,
  add column if not exists hacker_attempts int not null default 0,
  add column if not exists last_hacker_at timestamptz;

-- 2. Скрытие вкладок в site_settings (убедимся, что таблица существует)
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

alter table public.site_settings
  add column if not exists hidden_tabs text[] not null default '{}';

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

-- 3. Одноразовые ключи доступа (сгорают после N активаций)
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

-- 4. Обновлённая защита полей профиля от подмены из браузера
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
       or new.personal_message is distinct from old.personal_message then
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

-- 5. Обновлённый verify_and_unlock с поддержкой одноразовых ключей и временных банов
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
  v_ban_until timestamptz;
  v_state jsonb;
  v_fails int := 0;
  v_clean_pass text := upper(trim(coalesce(p_password, '')));
  v_matched_id text := null;
  v_ok boolean := false;
  v_used_otk boolean := false;
  v_event_type text := 'unlock_section';
  v_bucket text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Требуется авторизация.');
  end if;

  select username, is_banned, ban_until, coalesce(unlocked_state, '{}'::jsonb)
  into v_username, v_is_banned, v_ban_until, v_state
  from public.profiles
  where id = v_uid;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Профиль не найден.');
  end if;

  if v_is_banned and (v_ban_until is null or v_ban_until > now()) then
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

    if v_matched_id is null then
      select target_id into v_matched_id
      from public.one_time_keys
      where scope = 'stash'
        and upper(trim(code)) = v_clean_pass
        and uses_count < max_uses
        and (expires_at is null or expires_at > now())
      limit 1;
      if v_matched_id is not null then
        v_used_otk := true;
      end if;
    end if;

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

    if v_matched_id is null then
      select target_id into v_matched_id
      from public.one_time_keys
      where scope = p_scope
        and target_id = p_target_id
        and upper(trim(code)) = v_clean_pass
        and uses_count < max_uses
        and (expires_at is null or expires_at > now())
      limit 1;
      if v_matched_id is not null then
        v_used_otk := true;
      end if;
    end if;

    v_ok := (v_matched_id is not null);
    v_event_type := case
      when p_scope = 'faction' then 'unlock_faction'
      when p_scope = 'member' then 'unlock_member'
      when p_scope = 'stash' then 'unlock_stash'
      else 'unlock_section'
    end;
  end if;

  if v_ok and v_used_otk then
    update public.one_time_keys
    set uses_count = uses_count + 1
    where upper(trim(code)) = v_clean_pass;
  end if;

  insert into public.unlock_events (
    user_id, username, event_type, target_key, entered_password, success
  ) values (
    v_uid,
    v_username,
    case when v_ok then v_event_type else 'failed_password' end,
    coalesce(v_matched_id, p_target_id),
    left(
      coalesce(nullif(trim(p_password), ''), '(пусто)') ||
      case when v_used_otk then ' [ОТК]' else '' end,
      120
    ),
    v_ok
  );

  if not v_ok then
    return jsonb_build_object('ok', false, 'error', 'Неверный пароль.');
  end if;

  perform set_config('app.allow_unlock_update', '1', true);

  if p_scope in ('section', 'docs_cmd') then
    v_state := jsonb_set(v_state, array[v_matched_id], 'true'::jsonb, true);
    if v_matched_id = 'docs' then
      v_state := jsonb_set(
        v_state,
        '{docsVia}',
        to_jsonb(case when p_scope = 'docs_cmd' then 'cmd' else 'password' end),
        true
      );
    end if;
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
    'unlocked_state', v_state,
    'used_one_time_key', v_used_otk
  );
end;
$$;

-- 6. Регистрация неудачной попытки взлома через CMD -> вешает лычку «ВЗЛОМЩИК»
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
begin
  if v_uid is null then
    return jsonb_build_object('ok', false);
  end if;

  select username, coalesce(tags, '{}') into v_username, v_tags
  from public.profiles
  where id = v_uid;

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  if not ('ВЗЛОМЩИК' = any(v_tags)) then
    v_tags := array_append(v_tags, 'ВЗЛОМЩИК');
  end if;

  perform set_config('app.allow_hacker_flag', '1', true);

  update public.profiles
  set hacker_flag = true,
      hacker_attempts = coalesce(hacker_attempts, 0) + 1,
      last_hacker_at = now(),
      tags = v_tags
  where id = v_uid;

  insert into public.unlock_events (
    user_id, username, event_type, target_key, entered_password, success
  ) values (
    v_uid,
    v_username,
    'failed_password',
    'CMD_HACK_FAIL',
    left(coalesce(nullif(trim(p_reason), ''), 'Провал взлома CMD'), 120),
    false
  );

  return jsonb_build_object('ok', true, 'hacker_flag', true);
end;
$$;

-- 7. Админ: смена логина игрока (обновляет и profiles.username, и auth.users.email)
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

-- 8. Админ: установка нового пароля аккаунта игроку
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

-- 9. Админ: полное удаление аккаунта игрока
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

-- 10. Админ: заметки, личный РП-приказ, теги и снятие/выдача флага взломщика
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

-- 11. Админ: бан (бессрочный или на N часов)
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

-- 12. Безопасная публичная таблица лидеров (без IP, устройств и почт)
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

NOTIFY pgrst, 'reload schema';
