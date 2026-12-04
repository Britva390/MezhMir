-- ============================================================
-- Миграция v6: Разблокировка секций через многоэтапный CMD-взлом
-- и снижение уровня пеленгации S.T.A.G. за прохождение контр-операции
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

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

  if v_clean_sec not in ('docs', 'staff', 'patients', 'special', 'audio', 'photos', 'island', 'stashes') then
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

create or replace function public.reduce_stag_trace_on_hack(
  p_steps int default 1,
  p_reason text default 'Маскировка следов в CMD'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_username text;
  v_flag boolean;
  v_attempts int;
  v_tags text[];
  v_steps int := greatest(1, least(2, coalesce(p_steps, 1)));
  v_next int := 0;
  v_next_flag boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false);
  end if;

  select username, coalesce(hacker_flag, false), coalesce(hacker_attempts, 0), coalesce(tags, '{}')
  into v_username, v_flag, v_attempts, v_tags
  from public.profiles
  where id = v_uid;

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  v_next := greatest(0, v_attempts - v_steps);
  v_next_flag := v_next > 0;

  if not v_next_flag then
    v_tags := array_remove(v_tags, 'ВЗЛОМЩИК');
  end if;

  perform set_config('app.allow_hacker_flag', '1', true);

  update public.profiles
  set hacker_flag = v_next_flag,
      hacker_attempts = v_next,
      last_hacker_at = case when v_next_flag then now() else null end,
      tags = v_tags
  where id = v_uid;

  insert into public.unlock_events (
    user_id, username, event_type, target_key, entered_password, success
  ) values (
    v_uid,
    v_username,
    'unlock_section',
    'STAG_MASKING',
    left(coalesce(nullif(trim(p_reason), ''), 'Маскировка следов в CMD'), 120),
    true
  );

  return jsonb_build_object(
    'ok', true,
    'hacker_flag', v_next_flag,
    'hacker_attempts', v_next,
    'tags', v_tags
  );
end;
$$;
