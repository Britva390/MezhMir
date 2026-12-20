-- ============================================================
-- Миграция v19: Тактический КПК МежМира
-- 1) map_zones — динамические зоны угрозы/тумана/рейдов на карте
-- 2) pda_messages — КПК-мессенджер (волна 104.2 + личные/анонимные сообщения)
-- 3) pda_contracts — контракты Лагеря [LV] и S.T.A.G. + полевые отчёты
-- 4) stag_offers — персональные договоры вербовки в S.T.A.G. с подписью
-- 5) profiles.investigation_board — сохранение «Доски расследований» игрока
-- Вставьте в Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- 0. Колонка для сохранения «Доски расследований» и флага агента S.T.A.G.
alter table public.profiles
  add column if not exists investigation_board jsonb not null default '{}'::jsonb;

alter table public.profiles
  add column if not exists stag_agent boolean not null default false;

alter table public.profiles
  add column if not exists stag_rank text not null default '';

-- 1. Динамические зоны угрозы на карте острова
create table if not exists public.map_zones (
  id bigint generated always as identity primary key,
  x numeric(5,2) not null check (x >= 0 and x <= 100),
  y numeric(5,2) not null check (y >= 0 and y <= 100),
  radius_pct numeric(5,2) not null default 8 check (radius_pct >= 2 and radius_pct <= 35),
  zone_type text not null default 'anomaly' check (zone_type in ('anomaly', 'raid', 'bio', 'safe')),
  title text not null,
  note text not null default '',
  expires_at timestamptz,
  created_by text,
  created_at timestamptz not null default now()
);

alter table public.map_zones enable row level security;

drop policy if exists "Anyone reads map_zones" on public.map_zones;
create policy "Anyone reads map_zones"
  on public.map_zones
  for select
  using (true);

drop policy if exists "Only admin manages map_zones" on public.map_zones;
create policy "Only admin manages map_zones"
  on public.map_zones
  for all
  using (public.is_admin())
  with check (public.is_admin());

-- 2. КПК-мессенджер (Волна 104.2 + Личные / Анонимные сообщения)
create table if not exists public.pda_messages (
  id bigint generated always as identity primary key,
  channel text not null default 'global' check (channel in ('global', 'dm')),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_name text not null,
  sender_badge text not null default '',
  recipient_id uuid references public.profiles(id) on delete cascade,
  recipient_name text,
  is_anonymous boolean not null default false,
  is_sos boolean not null default false,
  grid_sector text not null default '',
  body text not null check (length(trim(body)) > 0 and length(body) <= 1200),
  created_at timestamptz not null default now()
);

alter table public.pda_messages enable row level security;

drop policy if exists "Players read global and own DMs" on public.pda_messages;
create policy "Players read global and own DMs"
  on public.pda_messages
  for select
  using (
    auth.uid() is not null and (
      channel = 'global'
      or sender_id = auth.uid()
      or recipient_id = auth.uid()
      or public.is_admin()
    )
  );

drop policy if exists "Players send pda messages" on public.pda_messages;
create policy "Players send pda messages"
  on public.pda_messages
  for insert
  with check (
    auth.uid() is not null
    and sender_id = auth.uid()
    and not exists (
      select 1 from public.profiles
      where id = auth.uid() and coalesce(is_banned, false) = true
    )
  );

drop policy if exists "Admin or sender deletes pda messages" on public.pda_messages;
create policy "Admin or sender deletes pda messages"
  on public.pda_messages
  for delete
  using (public.is_admin() or sender_id = auth.uid());

-- Безопасный список позывных получателей для ЛС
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
  select id, username, role, coalesce(stag_agent, false) as stag_agent
  from public.profiles
  where coalesce(is_banned, false) = false
  order by username asc;
$$;

-- 3. Биржа контрактов (Лагерь [LV] и S.T.A.G.)
create table if not exists public.pda_contracts (
  id bigint generated always as identity primary key,
  issuer text not null default 'S.T.A.G.',
  title text not null,
  description text not null,
  sector text not null default 'Олений остров',
  reward text not null default 'Поощрение / допуск',
  status text not null default 'open' check (status in ('open', 'in_progress', 'submitted', 'completed')),
  assigned_user_id uuid references public.profiles(id) on delete set null,
  assigned_username text,
  report_text text not null default '',
  admin_comment text not null default '',
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.pda_contracts enable row level security;

drop policy if exists "Authenticated read pda_contracts" on public.pda_contracts;
create policy "Authenticated read pda_contracts"
  on public.pda_contracts
  for select
  using (auth.uid() is not null);

drop policy if exists "Only admin creates or deletes pda_contracts" on public.pda_contracts;
create policy "Only admin creates or deletes pda_contracts"
  on public.pda_contracts
  for insert
  with check (public.is_admin());

drop policy if exists "Only admin deletes pda_contracts" on public.pda_contracts;
create policy "Only admin deletes pda_contracts"
  on public.pda_contracts
  for delete
  using (public.is_admin());

drop policy if exists "Admin or assignee updates pda_contracts" on public.pda_contracts;
create policy "Admin or assignee updates pda_contracts"
  on public.pda_contracts
  for update
  using (
    public.is_admin()
    or (auth.uid() is not null and (status = 'open' or assigned_user_id = auth.uid()))
  )
  with check (
    public.is_admin()
    or (auth.uid() is not null and assigned_user_id = auth.uid() and status in ('in_progress', 'submitted'))
  );

-- 4. Персональные контракты на вербовку в корпорацию S.T.A.G. (подписание росписью)
create table if not exists public.stag_offers (
  id bigint generated always as identity primary key,
  target_user_id uuid not null references public.profiles(id) on delete cascade,
  target_username text not null,
  position_title text not null,
  clearance_level text not null default 'УРОВЕНЬ II // ПОЛЕВОЙ КОНТУР',
  terms_text text not null,
  special_clause text not null default '',
  status text not null default 'pending' check (status in ('pending', 'signed', 'declined')),
  signed_callsign text,
  signature_data text,
  signed_at timestamptz,
  issued_by text,
  created_at timestamptz not null default now()
);

alter table public.stag_offers enable row level security;

drop policy if exists "Player reads own stag_offers or admin reads all" on public.stag_offers;
create policy "Player reads own stag_offers or admin reads all"
  on public.stag_offers
  for select
  using (auth.uid() is not null and (target_user_id = auth.uid() or public.is_admin()));

drop policy if exists "Only admin manages stag_offers" on public.stag_offers;
create policy "Only admin manages stag_offers"
  on public.stag_offers
  for all
  using (public.is_admin())
  with check (public.is_admin());

-- Безопасный RPC подписания или отклонения договора S.T.A.G. игроком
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
  v_tags text[];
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

  select coalesce(tags, '{}') into v_tags from public.profiles where id = v_uid;
  if not (v_tags @> array['АГЕНТ S.T.A.G.']) then
    v_tags := array_append(v_tags, 'АГЕНТ S.T.A.G.');
  end if;

  perform set_config('app.allow_hacker_flag', '1', true);

  update public.profiles
  set stag_agent = true,
      stag_rank = v_offer.position_title,
      tags = v_tags
  where id = v_uid;

  return jsonb_build_object('ok', true, 'status', 'signed');
end;
$$;

-- Безопасный RPC сохранения Доски расследований игрока
create or replace function public.save_my_investigation_board(
  p_board jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return jsonb_build_object('error', 'Требуется авторизация.');
  end if;

  update public.profiles
  set investigation_board = coalesce(p_board, '{}'::jsonb)
  where id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.get_my_investigation_board()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(investigation_board, '{}'::jsonb)
  from public.profiles
  where id = auth.uid();
$$;

NOTIFY pgrst, 'reload schema';
