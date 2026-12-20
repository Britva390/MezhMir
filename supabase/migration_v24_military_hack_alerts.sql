-- ============================================================
-- Миграция v24: Оповещение администраторов о прохождении
-- 6-ступенчатого Военного взлома (журнал + авто-ЛС в КПК).
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

create or replace function public.report_military_hack_completed(
  p_section_id text,
  p_duration_sec integer default 0,
  p_errors integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_username text := 'Игрок';
  v_clean_sec text := lower(trim(coalesce(p_section_id, 'photos')));
  v_sec_label text;
  v_mins integer := greatest(0, coalesce(p_duration_sec, 0)) / 60;
  v_secs integer := greatest(0, coalesce(p_duration_sec, 0)) % 60;
  v_time_str text;
  v_summary text;
  v_admin record;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Требуется авторизация.');
  end if;

  select username into v_username from public.profiles where id = v_uid;
  v_username := coalesce(v_username, 'Выживший');

  v_sec_label := case v_clean_sec
    when 'photos' then 'Фотоархив'
    when 'staff' then 'Персонал'
    else v_clean_sec
  end;

  v_time_str := lpad(v_mins::text, 2, '0') || ':' || lpad(v_secs::text, 2, '0');
  v_summary := '6/6 · время ' || v_time_str || ' · ошибок: ' || greatest(0, coalesce(p_errors, 0));

  -- 1. Фиксируем в журнале событий (для живого баннера и вкладки «События»)
  insert into public.unlock_events (
    user_id, username, event_type, target_key, entered_password, success
  ) values (
    v_uid,
    v_username,
    'unlock_section',
    'MILITARY_HACK:' || v_clean_sec,
    v_summary,
    true
  );

  -- 2. Отправляем личное КПК-уведомление каждому администратору
  for v_admin in
    select id, username
    from public.profiles
    where role in ('admin', 'superadmin')
      and id <> v_uid
  loop
    insert into public.pda_messages (
      channel,
      sender_id,
      sender_name,
      sender_badge,
      recipient_id,
      recipient_name,
      is_anonymous,
      is_sos,
      grid_sector,
      body
    ) values (
      'dm',
      v_uid,
      'СИСТЕМА S.T.A.G. // ОПОВЕЩЕНИЕ',
      'ВОЕННЫЙ ВЗЛОМ',
      v_admin.id,
      v_admin.username,
      false,
      true,
      '',
      'Игрок «' || v_username || '» прошёл 6-ступенчатый Военный взлом раздела «' || v_sec_label || '» (' || v_summary || '). Раздел разблокирован!'
    );
  end loop;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.report_military_hack_completed(text, integer, integer) to authenticated;

NOTIFY pgrst, 'reload schema';
