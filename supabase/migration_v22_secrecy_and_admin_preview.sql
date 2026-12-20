-- ============================================================
-- Миграция v22:
-- 1) Полная секретность агентуры S.T.A.G. (никто из игроков не видит,
--    кто подписал контракт S.T.A.G.; статус виден только самому агенту и админу).
-- 2) Серверный RPC admin_get_player_lore_bundle(p_user_id uuid)
--    для режима предпросмотра сайта глазами конкретного игрока.
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 1. Скрываем флаг stag_agent от обычных игроков в списке получателей КПК
create or replace function public.list_pda_recipients()
returns table (
  id uuid,
  username text,
  role text,
  stag_agent boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    id,
    username,
    role,
    case when public.is_admin() then coalesce(stag_agent, false) else false end as stag_agent
  from public.profiles
  where coalesce(is_banned, false) = false
  order by username asc;
$$;

-- 2. Обновляем подписание контракта S.T.A.G.:
--    не записываем публичный тег 'АГЕНТ S.T.A.G.' в profiles.tags,
--    фиксируем только приватный stag_agent = true и stag_rank.
create or replace function public.respond_stag_offer(
  p_offer_id bigint,
  p_action text,
  p_signed_callsign text default '',
  p_signature_data text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_offer record;
begin
  if v_uid is null then
    return jsonb_build_object('error', 'Требуется авторизация.');
  end if;

  select * into v_offer from public.stag_offers where id = p_offer_id;
  if not found then
    return jsonb_build_object('error', 'Документ не найден.');
  end if;

  if v_offer.target_user_id <> v_uid then
    return jsonb_build_object('error', 'Этот договор выписан на другого сотрудника.');
  end if;

  if v_offer.status <> 'pending' then
    return jsonb_build_object('error', 'Статус документа уже зафиксирован.');
  end if;

  if p_action = 'decline' then
    update public.stag_offers
    set status = 'declined'
    where id = p_offer_id;
    return jsonb_build_object('ok', true, 'status', 'declined');
  end if;

  if p_action <> 'sign' then
    return jsonb_build_object('error', 'Неизвестное действие.');
  end if;

  if length(trim(coalesce(p_signed_callsign, ''))) < 2 then
    return jsonb_build_object('error', 'Укажите ваш позывной или ФИО на бланке.');
  end if;

  if length(trim(coalesce(p_signature_data, ''))) < 30 then
    return jsonb_build_object('error', 'Поставьте личную подпись пером на бланке.');
  end if;

  update public.stag_offers
  set status = 'signed',
      signed_callsign = trim(p_signed_callsign),
      signature_data = left(p_signature_data, 120000),
      signed_at = now()
  where id = p_offer_id;

  perform set_config('app.allow_hacker_flag', '1', true);

  update public.profiles
  set stag_agent = true,
      stag_rank = v_offer.position_title,
      tags = array_remove(coalesce(tags, '{}'), 'АГЕНТ S.T.A.G.')
  where id = v_uid;

  return jsonb_build_object('ok', true, 'status', 'signed');
end;
$$;

-- Очищаем публичный тег 'АГЕНТ S.T.A.G.' у существующих профилей, сохраняя stag_agent = true
do $$
begin
  perform set_config('app.allow_hacker_flag', '1', true);
  update public.profiles
  set stag_agent = true,
      tags = array_remove(coalesce(tags, '{}'), 'АГЕНТ S.T.A.G.')
  where coalesce(tags, '{}') @> array['АГЕНТ S.T.A.G.'];
end;
$$;

-- 3. Предпросмотр закрытого лора глазами конкретного игрока (только для админов)
create or replace function public.admin_get_player_lore_bundle(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := 'player';
  v_state jsonb := '{}'::jsonb;
  v_hidden_tabs text[] := '{}';
  v_is_target_admin boolean := false;
  v_reveal_spoilers boolean := false;
  v_result jsonb := '{}'::jsonb;
  v_raw jsonb;
  v_filtered jsonb;
begin
  if not public.is_admin() then
    raise exception 'Только для администратора';
  end if;

  select
    coalesce(role, 'player'),
    coalesce(unlocked_state, '{}'::jsonb)
  into v_role, v_state
  from public.profiles
  where id = p_user_id;

  if not found then
    return '{}'::jsonb;
  end if;

  v_is_target_admin := v_role in ('admin', 'superadmin');

  select coalesce(hidden_tabs, '{}')
  into v_hidden_tabs
  from public.site_settings
  where id = 1;

  v_reveal_spoilers := coalesce(v_hidden_tabs @> array['__reveal_spoilers__'], false);

  if v_is_target_admin or v_reveal_spoilers then
    select payload into v_raw from public.protected_sections where section_key = 'classification_infected';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{classificationInfected}', v_raw, true);
    end if;

    select payload into v_raw from public.protected_sections where section_key = 'quantum_radio';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{quantumRadio}', v_raw, true);
    end if;
  end if;

  if v_is_target_admin or coalesce((v_state->>'quantum')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'quantum';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{quantum}', v_raw, true);
    end if;
  end if;

  if v_is_target_admin or coalesce((v_state->>'docs')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'docs';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{docs}', v_raw, true);
    end if;
  end if;

  if v_is_target_admin or coalesce((v_state->>'registry')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'registry';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{registry}', v_raw, true);
    end if;
  end if;

  if v_is_target_admin or coalesce((v_state->>'special')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'special';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{special}', v_raw, true);
    end if;
  end if;

  if v_is_target_admin or coalesce((v_state->>'staff')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'staff';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{staff}', v_raw, true);
    end if;
  end if;

  if v_is_target_admin or coalesce((v_state->>'patients')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'patients';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{patients}', v_raw, true);
    end if;
  end if;

  if v_is_target_admin or coalesce((v_state->>'audio')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'audio';
    if v_raw is not null then
      v_result := jsonb_set(v_result, '{audio}', v_raw, true);
    end if;
  end if;

  if v_is_target_admin or coalesce((v_state->>'photos')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'photos';
    if v_raw is not null then
      if v_is_target_admin or v_reveal_spoilers then
        v_filtered := v_raw;
      else
        select coalesce(jsonb_agg(item), '[]'::jsonb)
        into v_filtered
        from jsonb_array_elements(v_raw) as item
        where item->>'id' in ('ph-bunker-door', 'ph-silos-aerial', 'ph-island-lighthouse');
      end if;
      v_result := jsonb_set(v_result, '{photos}', v_filtered, true);
    end if;
  end if;

  if v_is_target_admin or coalesce((v_state->>'island')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'island_points';
    if v_raw is not null then
      if v_is_target_admin or v_reveal_spoilers then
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
      if v_is_target_admin then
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

  if v_is_target_admin or coalesce((v_state->>'stashes')::boolean, false) then
    select payload into v_raw from public.protected_sections where section_key = 'stashes';
    if v_raw is not null then
      if v_is_target_admin then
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

grant execute on function public.admin_get_player_lore_bundle(uuid) to authenticated;

NOTIFY pgrst, 'reload schema';
