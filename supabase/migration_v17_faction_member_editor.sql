-- ============================================================
-- Миграция v17: Админский редактор участников группировок
-- (позволяет изменять и добавлять бойцов в protected_sections -> island_factions
--  прямо из Админ-панели сайта без пересборки).
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

create or replace function public.admin_upsert_faction_member(
  p_faction_id text,
  p_member jsonb,
  p_faction_name text default null,
  p_faction_tag text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw jsonb;
  v_member_id text;
  v_member_pass text;
  v_existing_pass text;
  v_clean_member jsonb;
  v_updated jsonb;
  v_found_faction boolean := false;
begin
  if not public.is_admin() then
    return jsonb_build_object('error', 'Недостаточно прав (требуется роль администратора).');
  end if;

  if p_faction_id is null or length(trim(p_faction_id)) = 0 then
    return jsonb_build_object('error', 'Не указан ID группировки.');
  end if;

  v_member_id := nullif(trim(coalesce(p_member->>'id', '')), '');
  if v_member_id is null then
    return jsonb_build_object('error', 'Не указан ID участника.');
  end if;

  select payload into v_raw
  from public.protected_sections
  where section_key = 'island_factions';

  if v_raw is null or jsonb_typeof(v_raw) <> 'array' then
    return jsonb_build_object('error', 'Раздел island_factions не найден в protected_sections.');
  end if;

  select exists(
    select 1
    from jsonb_array_elements(v_raw) as fac
    where fac->>'id' = p_faction_id
  ) into v_found_faction;

  if not v_found_faction then
    return jsonb_build_object('error', 'Группировка с таким ID не найдена.');
  end if;

  select coalesce(mem->>'dossierPassword', '')
  into v_existing_pass
  from jsonb_array_elements(v_raw) as fac,
       jsonb_array_elements(coalesce(fac->'members', '[]'::jsonb)) as mem
  where fac->>'id' = p_faction_id
    and mem->>'id' = v_member_id
  limit 1;

  v_member_pass := trim(coalesce(p_member->>'dossierPassword', ''));
  if v_member_pass = '' then
    v_member_pass := coalesce(v_existing_pass, '');
  end if;

  v_clean_member := jsonb_build_object(
    'id', v_member_id,
    'callsign', coalesce(p_member->>'callsign', v_member_id),
    'photo', case
      when nullif(trim(coalesce(p_member->>'photo', '')), '') is null then 'null'::jsonb
      else to_jsonb(trim(p_member->>'photo'))
    end,
    'dossierPassword', v_member_pass,
    'fullName', coalesce(p_member->>'fullName', ''),
    'role', coalesce(p_member->>'role', ''),
    'status', coalesce(p_member->>'status', ''),
    'stats', coalesce(p_member->'stats', '[]'::jsonb),
    'equipment', coalesce(p_member->>'equipment', ''),
    'bio', coalesce(p_member->>'bio', ''),
    'notes', coalesce(p_member->>'notes', '')
  );

  select jsonb_agg(
    case
      when fac->>'id' <> p_faction_id then fac
      else (
        with base_fac as (
          select
            case
              when nullif(trim(coalesce(p_faction_name, '')), '') is not null
                then jsonb_set(fac, '{name}', to_jsonb(trim(p_faction_name)), true)
              else fac
            end as f1
        ),
        tagged_fac as (
          select
            case
              when nullif(trim(coalesce(p_faction_tag, '')), '') is not null
                then jsonb_set(f1, '{tag}', to_jsonb(trim(p_faction_tag)), true)
              else f1
            end as f2
          from base_fac
        ),
        existing_members as (
          select coalesce(
            (
              select jsonb_agg(
                case
                  when mem->>'id' = v_member_id then v_clean_member
                  else mem
                end
              )
              from jsonb_array_elements(coalesce(f2->'members', '[]'::jsonb)) as mem
            ),
            '[]'::jsonb
          ) as mems,
          exists(
            select 1
            from jsonb_array_elements(coalesce(f2->'members', '[]'::jsonb)) as mem
            where mem->>'id' = v_member_id
          ) as has_member,
          f2
          from tagged_fac
        )
        select jsonb_set(
          f2,
          '{members}',
          case
            when has_member then mems
            else mems || jsonb_build_array(v_clean_member)
          end,
          true
        )
        from existing_members
      )
    end
  )
  into v_updated
  from jsonb_array_elements(v_raw) as fac;

  update public.protected_sections
  set payload = v_updated,
      updated_at = now()
  where section_key = 'island_factions';

  if v_member_pass <> '' then
    insert into public.vault_passwords (scope, target_id, passwords)
    values ('member', v_member_id, array[v_member_pass])
    on conflict (scope, target_id) do update
      set passwords = excluded.passwords;
  end if;

  return jsonb_build_object('ok', true, 'memberId', v_member_id);
end;
$$;
