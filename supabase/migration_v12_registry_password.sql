-- ============================================================
-- Миграция v12: пароль для раздела «Сводный реестр» (section:registry)
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

insert into public.vault_passwords (scope, target_id, passwords) values
  ('section', 'registry', array['491836502'])
on conflict (scope, target_id) do update
  set passwords = excluded.passwords;
