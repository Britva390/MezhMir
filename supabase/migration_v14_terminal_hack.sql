-- ============================================================
-- Миграция v14: поддержка CMD-взлома главного входа ('terminal')
-- (а также 'registry' и 'quantum') в unlock_section_via_hack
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
