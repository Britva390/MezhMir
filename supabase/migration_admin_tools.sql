-- ============================================================
-- Миграция расширенных админ-функций:
-- 1) Глобальные настройки сайта (режим техработ + объявление/тревога)
-- 2) Выдача/снятие роли администратора с сайта
-- 3) Массовый вайп прогресса и очистка журнала паролей
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 1. Таблица настроек сайта (читают все, меняет только Админ)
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

-- 2. Смена роли игрока (admin / player) прямо из Админ-панели
create or replace function public.admin_set_player_role(
  p_user_id uuid,
  p_role text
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

  if p_role not in ('player', 'admin') then
    return jsonb_build_object('error', 'Недопустимая роль.');
  end if;

  if p_user_id = auth.uid() and p_role <> 'admin' then
    return jsonb_build_object('error', 'Нельзя снять права администратора с самого себя.');
  end if;

  update public.profiles
  set role = p_role
  where id = p_user_id;

  if not found then
    return jsonb_build_object('error', 'Профиль не найден.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- 3. Массовый вайп прогресса всех обычных игроков ('stashes' или 'all')
create or replace function public.admin_wipe_all_unlocks(
  p_mode text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_affected int := 0;
  v_empty jsonb := '{
    "terminal": false,
    "audio": false,
    "photos": false,
    "special": false,
    "patients": false,
    "staff": false,
    "docs": false,
    "island": false,
    "stashes": false,
    "factions": {},
    "factionMembers": {},
    "unlockedStashes": {}
  }'::jsonb;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if p_mode = 'stashes' then
    update public.profiles
    set unlocked_state = jsonb_set(
      coalesce(unlocked_state, '{}'::jsonb),
      '{unlockedStashes}',
      '{}'::jsonb,
      true
    )
    where role <> 'admin';
    get diagnostics v_affected = row_count;
  elsif p_mode = 'all' then
    update public.profiles
    set unlocked_state = v_empty
    where role <> 'admin';
    get diagnostics v_affected = row_count;
  else
    return jsonb_build_object('error', 'Неверный режим вайпа.');
  end if;

  return jsonb_build_object('ok', true, 'affected', v_affected);
end;
$$;

-- 4. Очистка журнала паролей (p_days_older = 0 удаляет всё, >0 удаляет старше N дней)
create or replace function public.admin_clear_events(
  p_days_older int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int := 0;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав.');
  end if;

  if coalesce(p_days_older, 0) <= 0 then
    delete from public.unlock_events;
  else
    delete from public.unlock_events
    where created_at < now() - make_interval(days => p_days_older);
  end if;

  get diagnostics v_deleted = row_count;
  return jsonb_build_object('ok', true, 'deleted', v_deleted);
end;
$$;

NOTIFY pgrst, 'reload schema';
