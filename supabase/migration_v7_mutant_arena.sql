-- ============================================================
-- Миграция v7: Таблица рекордов 2D-игры «Волны мутантов»
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

create table if not exists public.mutant_game_scores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  best_score bigint not null default 0,
  best_wave int not null default 0,
  best_kills int not null default 0,
  best_level int not null default 1,
  games_played int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.mutant_game_scores enable row level security;

drop policy if exists "Anyone reads mutant_game_scores" on public.mutant_game_scores;
create policy "Anyone reads mutant_game_scores"
  on public.mutant_game_scores
  for select
  using (true);

create or replace function public.submit_mutant_game_score(
  p_score bigint,
  p_wave int,
  p_kills int,
  p_level int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_username text;
  v_role text;
  v_score bigint := greatest(0, least(999999999, coalesce(p_score, 0)));
  v_wave int := greatest(1, least(9999, coalesce(p_wave, 1)));
  v_kills int := greatest(0, least(9999999, coalesce(p_kills, 0)));
  v_level int := greatest(1, least(999, coalesce(p_level, 1)));
  v_row public.mutant_game_scores%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Требуется авторизация.');
  end if;

  select username, role into v_username, v_role
  from public.profiles
  where id = v_uid;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Профиль не найден.');
  end if;

  insert into public.mutant_game_scores (
    user_id, username, best_score, best_wave, best_kills, best_level, games_played, updated_at
  ) values (
    v_uid, v_username, v_score, v_wave, v_kills, v_level, 1, now()
  )
  on conflict (user_id) do update
  set username = excluded.username,
      best_score = greatest(mutant_game_scores.best_score, excluded.best_score),
      best_wave = greatest(mutant_game_scores.best_wave, excluded.best_wave),
      best_kills = greatest(mutant_game_scores.best_kills, excluded.best_kills),
      best_level = greatest(mutant_game_scores.best_level, excluded.best_level),
      games_played = mutant_game_scores.games_played + 1,
      updated_at = now()
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'best_score', v_row.best_score,
    'best_wave', v_row.best_wave,
    'best_kills', v_row.best_kills,
    'best_level', v_row.best_level,
    'games_played', v_row.games_played
  );
end;
$$;

create or replace function public.get_mutant_leaderboard()
returns table (
  user_id uuid,
  username text,
  role text,
  best_score bigint,
  best_wave int,
  best_kills int,
  best_level int,
  games_played int,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    m.user_id,
    m.username,
    coalesce(p.role, 'player') as role,
    m.best_score,
    m.best_wave,
    m.best_kills,
    m.best_level,
    m.games_played,
    m.updated_at
  from public.mutant_game_scores m
  left join public.profiles p on p.id = m.user_id
  where coalesce(p.is_banned, false) = false
  order by m.best_score desc, m.best_wave desc, m.best_kills desc
  limit 100;
$$;

NOTIFY pgrst, 'reload schema';
