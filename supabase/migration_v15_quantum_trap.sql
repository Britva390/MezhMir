-- ============================================================
-- Миграция v15: Ивент-ловушка для раздела «Квантовые опыты»
-- 1) Флаг quantum_trap_enabled в site_settings (по умолчанию true)
-- 2) Серверная проверка пароля БЕЗ преждевременной разблокировки
--    (verify_section_password_only) — раздел открывается только
--    после прохождения мини-игр взлома (unlock_section_via_hack).
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

alter table public.site_settings
  add column if not exists quantum_trap_enabled boolean not null default true;

insert into public.vault_passwords (scope, target_id, passwords) values
  ('section', 'quantum', array['4153'])
on conflict (scope, target_id) do update
  set passwords = excluded.passwords;

create or replace function public.verify_section_password_only(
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
  v_fails int := 0;
  v_clean_pass text := upper(trim(coalesce(p_password, '')));
  v_ok boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Требуется авторизация.');
  end if;

  select username, coalesce(is_banned, false)
  into v_username, v_is_banned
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

  select exists (
    select 1
    from public.vault_passwords vp
    where vp.scope = p_scope
      and vp.target_id = p_target_id
      and exists (
        select 1 from unnest(vp.passwords) as pw
        where upper(trim(pw)) = v_clean_pass
      )
  ) into v_ok;

  insert into public.unlock_events (
    user_id, username, event_type, target_key, entered_password, success
  ) values (
    v_uid,
    v_username,
    case when v_ok then 'unlock_section' else 'failed_password' end,
    p_target_id || ':TRAP_STAGE1',
    left(coalesce(nullif(trim(p_password), ''), '(пусто)'), 120),
    v_ok
  );

  if not v_ok then
    return jsonb_build_object('ok', false, 'error', 'Неверный пароль.');
  end if;

  -- Важно: unlocked_state НЕ меняем! Раздел откроется только после прохождения взлома.
  return jsonb_build_object('ok', true, 'trap_triggered', true);
end;
$$;

-- На всякий случай гарантируем, что unlock_section_via_hack принимает 'quantum', 'registry' и 'terminal'
create or replace function public.unlock_section_via_hack(
  p_section_id text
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
  v_clean_sec text := lower(trim(coalesce(p_section_id, '')));
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Требуется авторизация.');
  end if;

  if v_clean_sec not in (
    'terminal',
    'docs',
    'staff',
    'patients',
    'special',
    'audio',
    'photos',
    'island',
    'stashes',
    'registry',
    'quantum'
  ) then
    return jsonb_build_object('ok', false, 'error', 'Недопустимый идентификатор сектора.');
  end if;

  select username, coalesce(is_banned, false), coalesce(unlocked_state, '{}'::jsonb)
  into v_username, v_is_banned, v_state
  from public.profiles
  where id = v_uid;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Профиль не найден.');
  end if;

  if v_is_banned then
    return jsonb_build_object('ok', false, 'error', 'Аккаунт заблокирован.');
  end if;

  perform set_config('app.allow_unlock_update', '1', true);

  v_state := jsonb_set(v_state, array[v_clean_sec], 'true'::jsonb, true);
  if v_clean_sec = 'docs' then
    v_state := jsonb_set(v_state, array['docsVia'], '"cmd"'::jsonb, true);
  end if;

  update public.profiles
  set unlocked_state = v_state
  where id = v_uid;

  insert into public.unlock_events (
    user_id, username, event_type, target_key, entered_password, success
  ) values (
    v_uid,
    v_username,
    'unlock_section',
    v_clean_sec,
    'CMD_HACK_CASCADE',
    true
  );

  return jsonb_build_object(
    'ok', true,
    'unlocked_id', v_clean_sec,
    'unlocked_state', v_state
  );
end;
$$;
