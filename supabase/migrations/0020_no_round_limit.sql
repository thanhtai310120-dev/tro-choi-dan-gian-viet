-- 0020: bỏ giới hạn tổng cược mỗi ván (trước là 10.000.000 xu/người/ván). Chỉ còn giới hạn bởi số xu trong ví.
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
    first := tot = 0;
    perform mg.credit(u, -p_amount, 'bet', 'bet:' || p_id);
    insert into mg.bets (id, user_id, game, start_s, choice, amount, name) values (p_id, u, p_game, st, p_choice, p_amount, left(coalesce(nullif(btrim(p_name), ''), 'Khách'), 24));
    update public.wallets set wagered = wagered + p_amount, spins = spins + (case when first then 1 else 0 end) where user_id = u;
  end if;
  select xu into bal from public.wallets where user_id = u;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  return jsonb_build_object('xu', bal, 'mine', mine, 'start_s', st);
end $$;
