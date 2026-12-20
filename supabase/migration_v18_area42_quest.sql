-- ============================================================
-- Миграция v18: Серверный квест разведки «Сектор 42» (USS Invictus → Маяк R)
-- Создаёт безопасный RPC get_area42_intel(), который возвращает закрытый
-- отчёт разведки ТОЛЬКО администраторам или игрокам, расшифровавшим
-- составной шифр (unlocked_state->>'area42' = true).
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

create or replace function public.get_area42_intel()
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
  v_payload jsonb := null;
begin
  if v_uid is null then
    return null;
  end if;

  select
    coalesce(role, 'player'),
    coalesce(is_banned, false),
    coalesce(unlocked_state, '{}'::jsonb)
  into v_role, v_banned, v_state
  from public.profiles
  where id = v_uid;

  if not found or v_banned then
    return null;
  end if;

  if v_role in ('admin', 'superadmin')
     or coalesce((v_state->>'area42')::boolean, false) then
    select payload into v_payload
    from public.protected_sections
    where section_key = 'area42_intel';
    return v_payload;
  end if;

  return null;
end;
$$;

NOTIFY pgrst, 'reload schema';
