-- 0006: 30 giây đặt cược; đặt cược trả kết quả gọn cho nhanh; ván hiện tại kèm danh sách cược của mọi người và top hôm nay.

update mg.config set bet_secs = 30;
create index if not exists bets_game_time on mg.bets (game, created_at desc);

/* Đặt cược: chỉ trả số xu và cược của mình trong ván, không kèm cả trạng thái ván (cho nhanh khi bấm liên tục). */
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
    if tot + p_amount > 1000000 then raise exception 'ROUND_LIMIT'; end if;
    first := tot = 0;
    perform mg.credit(u, -p_amount, 'bet', 'bet:' || p_id);
    insert into mg.bets (id, user_id, game, start_s, choice, amount, name) values (p_id, u, p_game, st, p_choice, p_amount, left(coalesce(nullif(btrim(p_name), ''), 'Khách'), 24));
    update public.wallets set wagered = wagered + p_amount, spins = spins + (case when first then 1 else 0 end) where user_id = u;
  end if;
  select xu into bal from public.wallets where user_id = u;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  return jsonb_build_object('xu', bal, 'mine', mine, 'start_s', st);
end $$;

/* Ván hiện tại: thêm cược của mọi người trong ván (mới nhất trước), người đang đặt và top hôm nay theo số xu ăn. */
create or replace function mg.live(p_game text, st bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'feed', (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
       select name, choice, amount, payout, extract(epoch from created_at) as t from mg.bets where game = p_game and start_s = st order by created_at desc limit 30) z),
    'players', (select coalesce(jsonb_agg(z order by z.amount desc), '[]') from (
       select max(name) as name, sum(amount) as amount, sum(payout) as payout from mg.bets where game = p_game and start_s = st group by user_id order by 2 desc limit 30) z),
    'top', (select coalesce(jsonb_agg(z order by z.won desc), '[]') from (
       select max(name) as name, sum(coalesce(payout, 0) - amount) as won from mg.bets
        where game = p_game and created_at >= date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'
        group by user_id having sum(coalesce(payout, 0) - amount) > 0 order by 2 desc limit 10) z))
$$;

create or replace function public.round_state(p_game text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); cfg mg.config; per int; now_s double precision := mg.now_s(); st bigint; res jsonb; mine jsonb; mypay bigint;
  pub jsonb; w public.wallets; r record;
begin
  select * into cfg from mg.config where game = p_game;
  if not found then raise exception 'NO_GAME'; end if;
  per := cfg.bet_secs + cfg.show_secs;
  st := floor(now_s / per)::bigint * per;
  for r in select distinct start_s from mg.bets b where b.user_id = u and b.game = p_game and b.payout is null and b.start_s + cfg.bet_secs <= now_s limit 20 loop
    perform mg.resolve(p_game, r.start_s);
  end loop;
  if now_s >= st + cfg.bet_secs then res := mg.resolve(p_game, st); end if;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  select sum(payout) into mypay from mg.bets where user_id = u and game = p_game and start_s = st;
  w := mg.wallet_lock(u);
  pub := case when p_game = 'dq' then jsonb_build_object('slots', cfg.payload -> 'slots', 'trays', cfg.payload -> 'trays', 'jackpot_share', cfg.payload -> 'jackpot_share')
              else jsonb_build_object('mul', cfg.payload -> 'mul', 'jackpot_share', cfg.payload -> 'jackpot_share') end;
  return jsonb_build_object(
    'now_ms', floor(now_s * 1000)::bigint, 'start_s', st, 'bet_secs', cfg.bet_secs, 'show_secs', cfg.show_secs, 'enabled', cfg.enabled,
    'bets', to_jsonb(cfg.bets), 'config', pub, 'jackpot', cfg.jackpot, 'mine', mine, 'result', res, 'my_payout', mypay, 'xu', w.xu,
    'recent', (select coalesce(jsonb_agg(z.result order by z.start_s desc), '[]') from (select result, start_s from mg.rounds where game = p_game and start_s < st order by start_s desc limit 12) z),
    'winners', (select coalesce(jsonb_agg(jsonb_build_object('name', z.name, 'won', z.won) order by z.won desc), '[]') from (
        select max(name) as name, sum(payout - amount) as won from mg.bets where game = p_game
           and start_s = (select max(start_s) from mg.rounds where game = p_game and start_s < st) group by user_id having sum(payout - amount) > 0 order by 2 desc limit 5) z))
    || mg.live(p_game, st);
end $$;

revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.place_bet(text, uuid, text, integer, text), public.round_state(text) from public, anon;
grant execute on function public.place_bet(text, uuid, text, integer, text), public.round_state(text) to authenticated;
