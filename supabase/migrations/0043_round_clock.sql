-- 0043: Đồng hồ ván ổn định: trả thêm giờ máy chủ lúc trả lời (now_end_ms) để máy người chơi tính lệch giờ chính xác;
-- máy chủ nhận cược trễ thêm 1 giây (bù độ trễ mạng) và chỉ chốt ván sau thời điểm đó.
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
    'bets', to_jsonb(cfg.bets), 'config', pub, 'jackpot', cfg.jackpot, 'mine', mine, 'result', res, 'my_payout', mypay, 'xu', w.xu, 'my_jp', myjp,
    'recent', (select coalesce(jsonb_agg(z.result order by z.start_s desc), '[]') from (select result, start_s from mg.rounds where game = p_game and start_s < st order by start_s desc limit 12) z),
    'winners', (select coalesce(jsonb_agg(jsonb_build_object('name', z.name, 'won', z.won) order by z.won desc), '[]') from (
        select max(name) as name, sum(payout - amount) as won from mg.bets where game = p_game
           and start_s = (select max(start_s) from mg.rounds where game = p_game and start_s < st) group by user_id having sum(payout - amount) > 0 order by 2 desc limit 5) z))
    || mg.live(p_game, st);
end $$;

revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.round_state(text) from public, anon;
grant execute on function public.round_state(text) to authenticated;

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
               else (cfg.payload -> 'mul') ? p_choice end;
    if not ok then raise exception 'BAD_CHOICE'; end if;
    if now_s >= st + cfg.bet_secs + 1 then raise exception 'BETTING_CLOSED'; end if;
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
