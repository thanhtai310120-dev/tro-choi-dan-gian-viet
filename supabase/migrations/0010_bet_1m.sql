-- 0010: mức cược tối đa 1.000.000 xu mỗi lần (trước là 100.000); mỗi ván Đu Quay / Rồng Hổ đặt tối đa 10.000.000 xu;
-- nới giới hạn ghi thắng thua của các trò Tết cho hợp với mức cược mới.
create or replace function public.wallet_settle(p_key text, p_delta bigint) returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); w public.wallets; d bigint; gained bigint;
begin
  if p_key is null or length(p_key) not between 1 and 80 then raise exception 'BAD_KEY'; end if;
  if abs(p_delta) > 50000000 then raise exception 'SETTLE_LIMIT'; end if;
  w := mg.wallet_lock(u);
  d := greatest(p_delta, -w.xu);
  if d > 0 then
    select coalesce(sum(delta), 0) into gained from public.wallet_ledger
     where user_id = u and reason = 'game' and delta > 0 and created_at > now() - interval '1 hour';
    if gained + d > 200000000 then raise exception 'SETTLE_LIMIT'; end if;
  end if;
  return mg.credit(u, d, 'game', 'game:' || p_key);
end $$;

create or replace function public.admin_set_config(p_game text, p_enabled boolean, p_bets integer[], p_bet_secs integer, p_show_secs integer, p_payload jsonb, p_jackpot bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare total int; e jsonb; k text;
begin
  perform mg.need_admin();
  if p_bets is null or cardinality(p_bets) not between 1 and 6 or exists (select 1 from unnest(p_bets) v where v < 1 or v > 1000000) then raise exception 'BAD_BETS'; end if;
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
  else
    foreach k in array array['r','h','d','sc','pr','aa','w1','w2','w3','w4','w5'] loop
      if (p_payload -> 'mul' ->> k) is null or (p_payload -> 'mul' ->> k)::numeric not between 0 and 1000 then raise exception 'BAD_SLOT'; end if;
    end loop;
  end if;
  if coalesce((p_payload ->> 'jackpot_share')::numeric, 0) not between 0 and 1 then raise exception 'BAD_JACKPOT'; end if;
  update mg.config set enabled = p_enabled, bets = p_bets, bet_secs = p_bet_secs, show_secs = p_show_secs, payload = p_payload, jackpot = p_jackpot, updated_at = now() where game = p_game;
  return public.admin_overview(p_game);
end $$;

create or replace function public.place_bet(p_game text, p_id uuid, p_choice text, p_amount integer, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); cfg mg.config; per int; now_s double precision := mg.now_s(); st bigint; ok boolean; bal bigint; tot bigint; first boolean; mine jsonb;
begin
  select * into cfg from mg.config where game = p_game;
  if not found then raise exception 'NO_GAME'; end if;
  if not cfg.enabled then raise exception 'GAME_OFF'; end if;
  per := cfg.bet_secs + cfg.show_secs;
  st := floor(now_s / per)::bigint * per;
  if exists (select 1 from mg.bets where id = p_id) then
    if (select user_id from mg.bets where id = p_id) <> u then raise exception 'BAD_BET'; end if;
  else
    if not (p_amount = any (cfg.bets)) then raise exception 'BAD_AMOUNT'; end if;
    ok := case when p_game = 'dq' then exists (select 1 from jsonb_array_elements(cfg.payload -> 'slots') e where e ->> 'k' = p_choice and (e ->> 'mul')::numeric > 0)
                                     or exists (select 1 from jsonb_array_elements(cfg.payload -> 'trays') e where e ->> 'k' = p_choice)
               else (cfg.payload -> 'mul') ? p_choice end;
    if not ok then raise exception 'BAD_CHOICE'; end if;
    if now_s >= st + cfg.bet_secs then raise exception 'BETTING_CLOSED'; end if;
    perform pg_advisory_xact_lock(hashtext('mg:' || p_game || ':' || st));
    if exists (select 1 from mg.rounds where game = p_game and start_s = st) then raise exception 'BETTING_CLOSED'; end if;
    perform mg.wallet_lock(u);
    select coalesce(sum(amount), 0) into tot from mg.bets where user_id = u and game = p_game and start_s = st;
    if tot + p_amount > 10000000 then raise exception 'ROUND_LIMIT'; end if;
    first := tot = 0;
    perform mg.credit(u, -p_amount, 'bet', 'bet:' || p_id);
    insert into mg.bets (id, user_id, game, start_s, choice, amount, name) values (p_id, u, p_game, st, p_choice, p_amount, left(coalesce(nullif(btrim(p_name), ''), 'Khách'), 24));
    update public.wallets set wagered = wagered + p_amount, spins = spins + (case when first then 1 else 0 end) where user_id = u;
  end if;
  select xu into bal from public.wallets where user_id = u;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  return jsonb_build_object('xu', bal, 'mine', mine, 'start_s', st);
end $$;
