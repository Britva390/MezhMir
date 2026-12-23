-- ============================================================
-- Миграция v25: Оптимизация под бесплатный тариф Supabase
-- (500 МБ БД / 500 МБ ОЗУ / 5 ГБ Egress):
-- 1) Индексы на unlock_events и pda_messages для снижения нагрузки на CPU/RAM
-- 2) Диагностика объёма БД: admin_get_db_footprint()
-- 3) Безопасная очистка старых логов и сообщений: admin_prune_old_logs()
-- ============================================================

create index if not exists idx_unlock_events_created_at_desc
  on public.unlock_events (created_at desc);

create index if not exists idx_unlock_events_user_success_created
  on public.unlock_events (user_id, success, created_at desc);

create index if not exists idx_unlock_events_target_key
  on public.unlock_events (target_key);

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'pda_messages'
  ) then
    execute 'create index if not exists idx_pda_messages_created_at_desc on public.pda_messages (created_at desc)';
  end if;
end $$;

create or replace function public.admin_get_db_footprint()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_db_bytes bigint := 0;
  v_profiles_count bigint := 0;
  v_events_count bigint := 0;
  v_messages_count bigint := 0;
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'Недостаточно прав');
  end if;

  select pg_database_size(current_database()) into v_db_bytes;
  select count(*) into v_profiles_count from public.profiles;
  select count(*) into v_events_count from public.unlock_events;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'pda_messages'
  ) then
    execute 'select count(*) from public.pda_messages' into v_messages_count;
  end if;

  return jsonb_build_object(
    'ok', true,
    'db_bytes', v_db_bytes,
    'db_mb', round((v_db_bytes::numeric / (1024 * 1024)), 2),
    'profiles_count', v_profiles_count,
    'events_count', v_events_count,
    'messages_count', v_messages_count
  );
end;
$$;

create or replace function public.admin_prune_old_logs(p_keep_days integer default 14)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(1, least(365, coalesce(p_keep_days, 14)));
  v_cutoff timestamptz := now() - make_interval(days => v_days);
  v_del_events integer := 0;
  v_del_msgs integer := 0;
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'Недостаточно прав');
  end if;

  delete from public.unlock_events
  where created_at < v_cutoff
    and event_type not in ('moderation')
    and target_key not like 'MILITARY_HACK:%';
  get diagnostics v_del_events = row_count;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'pda_messages'
  ) then
    execute 'delete from public.pda_messages where created_at < $1' using v_cutoff;
    get diagnostics v_del_msgs = row_count;
  end if;

  return jsonb_build_object(
    'ok', true,
    'deleted_events', v_del_events,
    'deleted_messages', v_del_msgs,
    'keep_days', v_days
  );
end;
$$;

grant execute on function public.admin_get_db_footprint() to authenticated;
grant execute on function public.admin_prune_old_logs(integer) to authenticated;
