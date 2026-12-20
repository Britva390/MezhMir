-- ============================================================
-- Миграция v23: Пароль Фотоархива (789245) и стартовый код мини-игры (6969)
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

insert into public.vault_passwords (scope, target_id, passwords)
values
  ('section', 'photos', array['789245']),
  ('section', 'staff_hack_gate', array['6969'])
on conflict (scope, target_id) do update
  set passwords = excluded.passwords;

NOTIFY pgrst, 'reload schema';
