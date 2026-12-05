-- ============================================================
-- Миграция безопасности: Серверная проверка паролей, защита
-- profiles.unlocked_state от подделки через консоль браузера (F12)
-- и защита от перебора паролей (Anti-Bruteforce).
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 1. Закрытая таблица паролей (обычные игроки читать её НЕ могут)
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

-- Заполняем актуальные пароли (Админ может менять их прямо в таблице)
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

-- 2. Запрещаем обычному игроку напрямую подделывать unlocked_state (а также role, баны и выговоры)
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

-- 3. Серверная функция проверки пароля, анти-брутфорса и сохранения доступа в аккаунт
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

  -- Анти-брутфорс: максимум 8 ошибок за 60 секунд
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

  -- Запись события на сервере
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

  -- Обновляем unlocked_state только внутри этой доверенной серверной функции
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

-- Диагностика для Админа: проверка, установлена ли серверная защита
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

NOTIFY pgrst, 'reload schema';
