-- ============================================================
-- Миграция v4: Автоматический розыск S.T.A.G. за неверные пароли,
-- подозрительно быстрое открытие файлов и серверный таймер спада (-25% каждые 24 часа / сутки).
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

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

-- Серверная синхронизация остывания пеленгации по таймеру (-25% каждые 24 часа / 86400 сек)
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

NOTIFY pgrst, 'reload schema';
