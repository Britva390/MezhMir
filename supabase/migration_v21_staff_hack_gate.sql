-- ============================================================
-- Миграция v21: Стартовый код Военного взлома (6969) и ключ «Персонала» (4653)
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 1. Пароль самого раздела «Персонал» (выдаётся после 6 этапов взлома)
insert into public.vault_passwords (scope, target_id, passwords)
values
  ('section', 'staff', array['4653']),
  ('section', 'staff_hack_gate', array['6969'])
on conflict (scope, target_id) do update
  set passwords = excluded.passwords;

-- 2. Независимая проверка стартового кода запуска Военного взлома (не открывает сам раздел!)
create or replace function public.verify_staff_hack_gate_code(
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allowed text[];
  v_clean text := trim(coalesce(p_password, ''));
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'Требуется авторизация.');
  end if;

  select passwords into v_allowed
  from public.vault_passwords
  where scope = 'section' and target_id = 'staff_hack_gate'
  limit 1;

  if v_allowed is null then
    return jsonb_build_object('ok', false, 'error', 'Код запуска взлома не настроен на сервере.');
  end if;

  if v_clean = any(v_allowed) then
    return jsonb_build_object('ok', true);
  end if;

  return jsonb_build_object('ok', false, 'error', 'Неверный код запуска военного дешифратора.');
end;
$$;

NOTIFY pgrst, 'reload schema';
