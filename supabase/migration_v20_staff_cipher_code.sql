-- ============================================================
-- Миграция v20: Обновление ключа доступа к разделу «Персонал» (staff)
-- После прохождения 4-ступенчатого военного шифра игрок получает код 4653.
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

insert into public.vault_passwords (scope, target_id, passwords)
values ('section', 'staff', array['4653'])
on conflict (scope, target_id) do update
  set passwords = excluded.passwords;

NOTIFY pgrst, 'reload schema';
