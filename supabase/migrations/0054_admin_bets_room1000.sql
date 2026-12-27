-- 0054: Mức cược lớn hơn (tới 9.000.000 tỷ) và mức cược chỉ admin dùng được; admin tự đổi mức cược trong trang Quản trị.
-- Rồng Hổ: người chơi 50M · 100M · 1B; admin có thêm 5B · 10B. Cấp phòng tới 1000: từ cấp 101 mỗi cấp thêm 10.000 tỷ điểm.
alter table mg.config alter column bets type bigint[];
alter table mg.config add column if not exists admin_bets bigint[] not null default '{}';
update mg.config set bets = '{50000000,100000000,1000000000}', admin_bets = '{5000000000,10000000000}' where game = 'rh';

create or replace function public.round_state(p_game text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); cfg mg.config; per int; now_s double precision := mg.now_s(); st bigint; res jsonb; mine jsonb; mypay bigint;
  pub jsonb; w public.wallets; r record; myjp jsonb;
begin
  select * into cfg from mg.config where game = p_game;
  if not found then raise exception 'NO_GAME'; end if;
  perform mg.jp_settle(p_game);
  per := cfg.bet_secs + cfg.show_secs;
  st := floor(now_s / per)::bigint * per;
  for r in select distinct start_s from mg.bets b where b.user_id = u and b.game = p_game and b.payout is null and b.start_s + cfg.bet_secs + 1 <= now_s limit 20 loop
    perform mg.resolve(p_game, r.start_s);
  end loop;
  if now_s >= st + cfg.bet_secs + 1 then res := mg.resolve(p_game, st); end if;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  select sum(payout) into mypay from mg.bets where user_id = u and game = p_game and start_s = st;
  w := mg.wallet_lock(u);
  select jsonb_build_object('window_s', p.window_s, 'xu', coalesce((select delta from public.wallet_ledger l where l.user_id = u and l.ref = 'jp:' || p_game || ':' || p.window_s), 0))
    into myjp from mg.jp_payouts p where p.game = p_game order by p.window_s desc limit 1;
  pub := case when p_game = 'dq' then jsonb_build_object('slots', cfg.payload -> 'slots', 'trays', cfg.payload -> 'trays', 'jackpot_share', cfg.payload -> 'jackpot_share')
              else jsonb_build_object('mul', cfg.payload -> 'mul', 'jackpot_share', cfg.payload -> 'jackpot_share') end;
  return jsonb_build_object(
    'now_ms', floor(now_s * 1000)::bigint, 'now_end_ms', floor(mg.now_s() * 1000)::bigint, 'start_s', st, 'bet_secs', cfg.bet_secs, 'show_secs', cfg.show_secs, 'enabled', cfg.enabled,
    'bets', to_jsonb(cfg.bets || case when mg.is_admin() then cfg.admin_bets else '{}'::bigint[] end), 'config', pub, 'jackpot', cfg.jackpot, 'mine', mine, 'result', res, 'my_payout', mypay, 'xu', w.xu, 'my_jp', myjp,
    'recent', (select coalesce(jsonb_agg(z.result order by z.start_s desc), '[]') from (select result, start_s from mg.rounds where game = p_game and start_s < st order by start_s desc limit 12) z),
    'winners', (select coalesce(jsonb_agg(jsonb_build_object('name', z.name, 'won', z.won) order by z.won desc), '[]') from (
        select max(name) as name, sum(payout - amount) as won from mg.bets where game = p_game
           and start_s = (select max(start_s) from mg.rounds where game = p_game and start_s < st) group by user_id having sum(payout - amount) > 0 order by 2 desc limit 5) z))
    || mg.live(p_game, st);
end $$;

create or replace function public.place_bets(p_game text, p_bets jsonb, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); cfg mg.config; per int; now_s double precision := mg.now_s(); st bigint; bal bigint; mine jsonb;
  nm text := left(coalesce(nullif(btrim(p_name), ''), 'Khách'), 24); added bigint; cnt int; first boolean; bad int;
begin
  select * into cfg from mg.config where game = p_game;
  if not found then raise exception 'NO_GAME'; end if;
  if not cfg.enabled then raise exception 'GAME_OFF'; end if;
  if jsonb_typeof(p_bets) <> 'array' or jsonb_array_length(p_bets) = 0 or jsonb_array_length(p_bets) > 500 then raise exception 'BAD_BET'; end if;
  per := cfg.bet_secs + cfg.show_secs;
  st := floor(now_s / per)::bigint * per;
  if now_s >= st + cfg.bet_secs + 1 then raise exception 'BETTING_CLOSED'; end if;
  perform pg_advisory_xact_lock(hashtext('mg:' || p_game || ':' || st));
  if exists (select 1 from mg.rounds where game = p_game and start_s = st) then raise exception 'BETTING_CLOSED'; end if;
  perform mg.wallet_lock(u);
  -- Các lượt chưa có (gửi lại cùng mã thì bỏ qua), kiểm tra mức cược và ô hợp lệ.
  create temp table if not exists _nb (id uuid, choice text, amount bigint) on commit drop;
  delete from _nb where true;  -- Supabase chặn DELETE không có WHERE
  insert into _nb select (e ->> 'id')::uuid, e ->> 'choice', (e ->> 'amount')::bigint from jsonb_array_elements(p_bets) e
    where not exists (select 1 from mg.bets b where b.id = (e ->> 'id')::uuid);
  if exists (select 1 from mg.bets b join _nb n on n.id = b.id where b.user_id <> u) then raise exception 'BAD_BET'; end if;
  select count(*) into bad from _nb where not (amount = any (cfg.bets) or (amount = any (cfg.admin_bets) and mg.is_admin()));
  if bad > 0 then raise exception 'BAD_AMOUNT'; end if;
  select count(*) into bad from _nb where not (case when p_game = 'dq' then exists (select 1 from jsonb_array_elements(cfg.payload -> 'slots') e where e ->> 'k' = _nb.choice and (e ->> 'mul')::numeric > 0)
               else (cfg.payload -> 'mul') ? _nb.choice end);
  if bad > 0 then raise exception 'BAD_CHOICE'; end if;
  select coalesce(sum(amount), 0), count(*) into added, cnt from _nb;
  if cnt > 0 then
    first := not exists (select 1 from mg.bets where user_id = u and game = p_game and start_s = st);
    perform mg.credit(u, -added, 'bet', 'bets:' || (select min(id::text) from _nb));
    insert into mg.bets (id, user_id, game, start_s, choice, amount, name) select id, u, p_game, st, choice, amount, nm from _nb;
    update public.wallets set wagered = wagered + added, spins = spins + (case when first then 1 else 0 end) where user_id = u;
  end if;
  select xu into bal from public.wallets where user_id = u;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  return jsonb_build_object('xu', bal, 'mine', mine, 'start_s', st);
end $$;
revoke all on function public.place_bets(text, jsonb, text) from public, anon;
grant execute on function public.place_bets(text, jsonb, text) to authenticated;

drop function if exists public.admin_set_config(text, boolean, integer[], integer, integer, jsonb, bigint);
create or replace function public.admin_set_config(p_game text, p_enabled boolean, p_bets bigint[], p_bet_secs integer, p_show_secs integer, p_payload jsonb, p_jackpot bigint, p_admin_bets bigint[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare total int; e jsonb; k text;
begin
  perform mg.need_admin();
  if p_bets is null or cardinality(p_bets) not between 1 and 8 or exists (select 1 from unnest(p_bets) v where v < 1 or v > 9000000000000000) then raise exception 'BAD_BETS'; end if;
  if cardinality(coalesce(p_admin_bets, '{}')) > 6 or exists (select 1 from unnest(coalesce(p_admin_bets, '{}')) v where v < 1 or v > 9000000000000000) then raise exception 'BAD_BETS'; end if;
  if p_bet_secs not between 3 and 120 or p_show_secs not between 3 and 60 then raise exception 'BAD_TIME'; end if;
  if p_jackpot < 0 then raise exception 'BAD_JACKPOT'; end if;
  if p_game = 'dq' then
    select sum((x ->> 'p')::int) into total from jsonb_array_elements(p_payload -> 'slots') x;
    if total is distinct from 10000 then raise exception 'PROB_NOT_100'; end if;
    for e in select * from jsonb_array_elements(p_payload -> 'slots') loop
      if (e ->> 'p')::int < 0 or (e ->> 'mul')::numeric < 0 or (e ->> 'mul')::numeric > 1000 or coalesce(e ->> 'name', '') = '' then raise exception 'BAD_SLOT'; end if;
    end loop;
    for e in select * from jsonb_array_elements(coalesce(p_payload -> 'trays', '[]')) loop
      if (e ->> 'mul')::numeric < 0 or (e ->> 'mul')::numeric > 1000 then raise exception 'BAD_SLOT'; end if;
    end loop;
  elsif p_game = 'tx' then
    foreach k in array array['t','x'] loop
      if (p_payload -> 'mul' ->> k) is null or (p_payload -> 'mul' ->> k)::numeric not between 0 and 1000 then raise exception 'BAD_SLOT'; end if;
    end loop;
  else
    foreach k in array array['r','h','d','sc','pr','aa','w1','w2','w3','w4','w5'] loop
      if (p_payload -> 'mul' ->> k) is null or (p_payload -> 'mul' ->> k)::numeric not between 0 and 1000 then raise exception 'BAD_SLOT'; end if;
    end loop;
  end if;
  if coalesce((p_payload ->> 'jackpot_share')::numeric, 0) not between 0 and 1 then raise exception 'BAD_JACKPOT'; end if;
  update mg.config set enabled = p_enabled, bets = p_bets, admin_bets = coalesce(p_admin_bets, '{}'), bet_secs = p_bet_secs, show_secs = p_show_secs, payload = p_payload, jackpot = p_jackpot, updated_at = now() where game = p_game;
  return public.admin_overview(p_game);
end $$;
revoke all on function public.admin_set_config(text, boolean, bigint[], integer, integer, jsonb, bigint, bigint[]) from public, anon;
grant execute on function public.admin_set_config(text, boolean, bigint[], integer, integer, jsonb, bigint, bigint[]) to authenticated;

create or replace function mg.room_lv(p bigint) returns int language sql immutable set search_path = '' as $$
  select case when coalesce(p, 0) < 2000000000 then 0
    when p < 452000000000 then 1 + ((p - 2000000000) / 50000000000)::int
    when p < 45452000000000 then 10 + ((p - 452000000000) / 500000000000)::int
    else least(1000, 100 + ((p - 45452000000000) / 10000000000000)::int) end
$$;
revoke all on all functions in schema mg from public, anon, authenticated;
