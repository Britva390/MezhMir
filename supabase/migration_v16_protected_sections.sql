-- ============================================================
-- Миграция v16: Серверное хранилище закрытых лор-данных (protected_sections)
-- Защищает сайт от извлечения закрытых текстов через F12 -> Sources:
-- секретные данные НЕ попадают в JS-код сайта и выдаются сервером
-- ТОЛЬКО для тех разделов, которые игрок реально открыл в профиле!
--
-- Шаг 1: Выполните этот файл в Supabase -> SQL Editor -> Run
-- Шаг 2: Выполните PRIVATE_SEED_PROTECTED_LORE.sql в Supabase -> SQL Editor -> Run
-- ============================================================

create table if not exists public.protected_sections (
  section_key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.protected_sections enable row level security;

-- Полный запрет на прямое чтение/запись таблицы через REST API браузера.
-- Доступ возможен ТОЛЬКО внутри security definer RPC get_unlocked_lore_bundle().
revoke all on table public.protected_sections from anon, authenticated;

create or replace function public.get_unlocked_lore_bundle()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := 'player';
  v_banned boolean := false;
  v_state jsonb := '{}'::jsonb;
  v_hidden_tabs text[] := '{}';
  v_is_admin boolean := false;
  v_reveal_spoilers boolean := false;
  v_result jsonb := '{}'::jsonb;
  v_raw jsonb;
  v_filtered jsonb;
begin
  if v_uid is null then
    return '{}'::jsonb;
  end if;

  select
    coalesce(role, 'player'),
    coalesce(is_banned, false),
    coalesce(unlocked_state, '{}'::jsonb)
  into v_role, v_banned, v_state
  from public.profiles
  where id = v_uid;

  if not found or v_banned then
    return '{}'::jsonb;
  end if;

  v_is_admin := v_role in ('admin', 'superadmin');

  select coalesce(hidden_tabs, '{}')
  into v_hidden_tabs
  from public.site_settings
  where id = 1;

  v_reveal_spoilers := coalesce(v_hidden_tabs @> array['__reveal_spoilers__'], false);

  -- 1) Классификация заражённых (высшие классы + QNT-SMOKE)
  if v_is_admin or v_reveal_spoilers then
    select payload into v_raw from public.protected_sections where section_key = 'classification_infected';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{classificationInfected}', v_raw, true);
    end if;
  end if;

  -- 2) Квантовые опыты (Архив 04 + EXP-Q01..Q06)
  if v_is_admin or coalesce((v_state->>'quantum')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'quantum';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{quantum}', v_raw, true);
    end if;
  end if;

  -- 3) Перехваты радиосигналов (чёрные ящики Deer Isle)
  if v_is_admin or v_reveal_spoilers then
    select payload into v_raw from public.protected_sections where section_key = 'quantum_radio';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{quantumRadio}', v_raw, true);
    end if;
  end if;

  -- 4) Секретные документы
  if v_is_admin or coalesce((v_state->>'docs')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'docs';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{docs}', v_raw, true);
    end if;
  end if;

  -- 5) Сводный реестр дампа
  if v_is_admin or coalesce((v_state->>'registry')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'registry';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{registry}', v_raw, true);
    end if;
  end if;

  -- 6) Особые объекты (1332, 1338, 6235, БайБак)
  if v_is_admin or coalesce((v_state->>'special')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'special';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{special}', v_raw, true);
    end if;
  end if;

  -- 7) Аудиозаписи и стенограммы
  if v_is_admin or coalesce((v_state->>'audio')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'audio';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{audio}', v_raw, true);
    end if;
  end if;

  -- 8) Персонал (учёные и охрана; с учётом режима скрытия спойлеров)
  if v_is_admin or coalesce((v_state->>'staff')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'staff';
    if v_raw is not null then
      if v_is_admin or v_reveal_spoilers then
        v_filtered := v_raw;
      else
        select coalesce(jsonb_agg(elem), '[]'::jsonb)
        into v_filtered
        from jsonb_array_elements(v_raw) as elem
        where elem->>'id' = 'staff-d01';
      end if;
      v_result := jsonb_set(v_result, '{staff}', v_filtered, true);
    end if;
  end if;

  -- 9) Пациенты и подопытные (с учётом режима скрытия спойлеров)
  if v_is_admin or coalesce((v_state->>'patients')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'patients';
    if v_raw is not null then
      if v_is_admin or v_reveal_spoilers then
        v_filtered := v_raw;
      else
        select coalesce(jsonb_agg(elem), '[]'::jsonb)
        into v_filtered
        from jsonb_array_elements(v_raw) as elem
        where elem->>'id' in ('person-0847', 'person-0912', 'person-0945', 'person-1004');
      end if;
      v_result := jsonb_set(v_result, '{patients}', v_filtered, true);
    end if;
  end if;

  -- 10) Фотоархив (с учётом режима скрытия спойлеров)
  if v_is_admin or coalesce((v_state->>'photos')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'photos';
    if v_raw is not null then
      if v_is_admin or v_reveal_spoilers then
        v_filtered := v_raw;
      else
        select coalesce(jsonb_agg(elem), '[]'::jsonb)
        into v_filtered
        from jsonb_array_elements(v_raw) as elem
        where elem->>'id' in (
          'photo-1332-cell',
          'photo-1338',
          'photo-6235',
          'photo-0912-cell',
          'photo-0945-cell',
          'photo-1004-cell',
          'photo-ruins-corridor',
          'photo-06',
          'photo-05'
        );
      end if;
      v_result := jsonb_set(v_result, '{photos}', v_filtered, true);
    end if;
  end if;

  -- 11) Точки на карте Deer Isle + Группировки (с поуровневой очисткой закрытых бойцов)
  if v_is_admin or coalesce((v_state->>'island')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'island_points';
    if v_raw is not null then
      if v_is_admin or v_reveal_spoilers then
        v_filtered := v_raw;
      else
        select coalesce(jsonb_agg(elem), '[]'::jsonb)
        into v_filtered
        from jsonb_array_elements(v_raw) as elem
        where elem->>'id' in ('poi-survivor-camp', 'poi-bunker-ruins', 'poi-coastal-pier');
      end if;
      v_result := jsonb_set(v_result, '{islandPoints}', v_filtered, true);
    end if;

    select payload into v_raw from public.protected_sections where section_key = 'island_factions';
    if v_raw is not null then
      if v_is_admin then
        v_filtered := v_raw;
      else
        select coalesce(
          jsonb_agg(
            case
              when coalesce((v_state->'factions'->>(fac->>'id'))::boolean, false) then
                jsonb_set(
                  fac,
                  '{members}',
                  coalesce(
                    (
                      select jsonb_agg(
                        case
                          when coalesce((v_state->'factionMembers'->>(mem->>'id'))::boolean, false) then mem
                          else jsonb_build_object(
                            'id', mem->>'id',
                            'callsign', mem->>'callsign',
                            'photo', mem->'photo',
                            'dossierPassword', '',
                            'fullName', '[ЗАШИФРОВАНО]',
                            'role', '[ЗАШИФРОВАНО]',
                            'status', '[ЗАШИФРОВАНО]',
                            'stats', '[]'::jsonb,
                            'equipment', '[ТРЕБУЕТСЯ ЛИЧНЫЙ КЛЮЧ]',
                            'bio', '[ТРЕБУЕТСЯ ЛИЧНЫЙ КЛЮЧ]',
                            'notes', '[ТРЕБУЕТСЯ ЛИЧНЫЙ КЛЮЧ]'
                          )
                        end
                      )
                      from jsonb_array_elements(coalesce(fac->'members', '[]'::jsonb)) as mem
                    ),
                    '[]'::jsonb
                  ),
                  true
                )
              else
                jsonb_set(fac, '{members}', '[]'::jsonb, true)
            end
          ),
          '[]'::jsonb
        )
        into v_filtered
        from jsonb_array_elements(v_raw) as fac;
      end if;
      v_result := jsonb_set(v_result, '{islandFactions}', v_filtered, true);
    end if;
  end if;

  -- 12) Тайники выживших (с очисткой координат и заметок закрытых схронов)
  if v_is_admin or coalesce((v_state->>'stashes')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'stashes';
    if v_raw is not null then
      if v_is_admin then
        v_filtered := v_raw;
      else
        select coalesce(
          jsonb_agg(
            case
              when coalesce((v_state->'unlockedStashes'->>(st->>'id'))::boolean, false) then st
              else jsonb_build_object(
                'id', st->>'id',
                'code', st->>'code',
                'title', st->>'title',
                'sectorHint', st->>'sectorHint',
                'password', '',
                'xPct', 50,
                'yPct', 50,
                'gridCoord', '??',
                'exactCoords', '[ТРЕБУЕТСЯ КЛЮЧ СХРОНА]',
                'photo', null,
                'ownerNote', '[ТРЕБУЕТСЯ КЛЮЧ СХРОНА]',
                'contentsPlaceholder', '[ТРЕБУЕТСЯ КЛЮЧ СХРОНА]'
              )
            end
          ),
          '[]'::jsonb
        )
        into v_filtered
        from jsonb_array_elements(v_raw) as st;
      end if;
      v_result := jsonb_set(v_result, '{stashes}', v_filtered, true);
    end if;
  end if;

  return v_result;
end;
$$;
