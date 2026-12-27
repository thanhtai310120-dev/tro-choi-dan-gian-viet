-- 0046: Đặt nhiều cược trong một lần gọi (một giao dịch, khoá ví một lần). Trước đây mỗi lần bấm hoặc mỗi chip của
-- "Đặt như ván trước" là một lần gọi riêng, nhiều lần cùng lúc phải xếp hàng chờ khoá ví nên bị quá thời gian.
create or replace function public.place_bets(p_game text, p_bets jsonb, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); cfg mg.config; per int; now_s double precision := mg.now_s(); st bigint; bal bigint; tot bigint; mine jsonb;
  it jsonb; bid uuid; ch text; amt bigint; ok boolean; nm text := left(coalesce(nullif(btrim(p_name), ''), 'Khách'), 24); added bigint := 0; first boolean;
begin
  select * into cfg from mg.config where game = p_game;
  if not found then raise exception 'NO_GAME'; end if;
  if not cfg.enabled then raise exception 'GAME_OFF'; end if;
  if jsonb_typeof(p_bets) <> 'array' or jsonb_array_length(p_bets) = 0 or jsonb_array_length(p_bets) > 200 then raise exception 'BAD_BET'; end if;
  per := cfg.bet_secs + cfg.show_secs;
  st := floor(now_s / per)::bigint * per;
  if now_s >= st + cfg.bet_secs + 1 then raise exception 'BETTING_CLOSED'; end if;
  perform pg_advisory_xact_lock(hashtext('mg:' || p_game || ':' || st));
  if exists (select 1 from mg.rounds where game = p_game and start_s = st) then raise exception 'BETTING_CLOSED'; end if;
  perform mg.wallet_lock(u);
  select coalesce(sum(amount), 0) into tot from mg.bets where user_id = u and game = p_game and start_s = st;
  first := tot = 0;
  for it in select * from jsonb_array_elements(p_bets) loop
    bid := (it ->> 'id')::uuid; ch := it ->> 'choice'; amt := (it ->> 'amount')::bigint;
    if exists (select 1 from mg.bets where id = bid) then
      if (select user_id from mg.bets where id = bid) <> u then raise exception 'BAD_BET'; end if;
      continue;
    end if;
    if not (amt = any (cfg.bets)) then raise exception 'BAD_AMOUNT'; end if;
    ok := case when p_game = 'dq' then exists (select 1 from jsonb_array_elements(cfg.payload -> 'slots') e where e ->> 'k' = ch and (e ->> 'mul')::numeric > 0)
               else (cfg.payload -> 'mul') ? ch end;
    if not ok then raise exception 'BAD_CHOICE'; end if;
    perform mg.credit(u, -amt, 'bet', 'bet:' || bid);
    insert into mg.bets (id, user_id, game, start_s, choice, amount, name) values (bid, u, p_game, st, ch, amt, nm);
    added := added + amt;
  end loop;
  if added > 0 then
    update public.wallets set wagered = wagered + added, spins = spins + (case when first then 1 else 0 end) where user_id = u;
  end if;
  select xu into bal from public.wallets where user_id = u;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  return jsonb_build_object('xu', bal, 'mine', mine, 'start_s', st);
end $$;
revoke all on function public.place_bets(text, jsonb, text) from public, anon;
grant execute on function public.place_bets(text, jsonb, text) to authenticated;
