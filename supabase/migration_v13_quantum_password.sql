-- ============================================================
-- Миграция v13: пароль для раздела «Квантовые опыты» (section:quantum)
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

insert into public.vault_passwords (scope, target_id, passwords) values
  ('section', 'quantum', array['648291305'])
on conflict (scope, target_id) do update
  set passwords = excluded.passwords;
