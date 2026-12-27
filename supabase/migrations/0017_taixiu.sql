-- 0017: Tài Xỉu. Ba hột tung trên máy chủ sau khi hết giờ đặt cược: tổng 11–17 Tài, 4–10 Xỉu, trả gấp 2;
-- ba hột giống nhau (bão) thì cả hai cửa đều thua. Cùng hũ Jackpot chia mỗi 12 giờ và Top đặt cược như Rồng Hổ.

alter table mg.config drop constraint if exists config_game_check;
alter table mg.config add constraint config_game_check check (game in ('dq', 'rh', 'tx'));
insert into mg.config (game, bets, bet_secs, show_secs, payload)
values ('tx', '{1000,5000,10000,50000,100000,500000}', 30, 10, '{"mul": {"t": 2, "x": 2}, "jackpot_share": 0}')
on conflict (game) do nothing;

create or replace function mg.resolve(p_game text, p_start bigint) returns jsonb language plpgsql set search_path = '' as $$
declare cfg mg.config; res jsonb; rr mg.rounds; x double precision; acc int := 0; e jsonb; deck int[]; i int; j int; tmp int;
  rv bigint; hv bigint; rc int; hc int; wc int; win text; hole jsonb; wag bigint; pot_add bigint; b record;
  pay bigint; wkeys text[]; d1 int; d2 int; d3 int; tot int;
begin
  select * into rr from mg.rounds where game = p_game and start_s = p_start;
  if found then return rr.result; end if;
  perform pg_advisory_xact_lock(hashtext('mg:' || p_game || ':' || p_start));
  select * into rr from mg.rounds where game = p_game and start_s = p_start;
  if found then return rr.result; end if;
  select * into cfg from mg.config where game = p_game for update;

  if p_game = 'dq' then
    x := mg.rand() * 10000;
    for e in select * from jsonb_array_elements(cfg.payload -> 'slots') loop
      acc := acc + (e ->> 'p')::int;
      if x < acc then exit; end if;
    end loop;
    res := jsonb_build_object('k', e ->> 'k', 'mul', (e ->> 'mul')::numeric);
  elsif p_game = 'tx' then
    -- Ba hột: tổng 11–17 là Tài, 4–10 là Xỉu; ba hột giống nhau (bão) thì cả Tài lẫn Xỉu đều thua.
    d1 := 1 + floor(mg.rand() * 6)::int; d2 := 1 + floor(mg.rand() * 6)::int; d3 := 1 + floor(mg.rand() * 6)::int;
    tot := d1 + d2 + d3;
    win := case when d1 = d2 and d2 = d3 then 'b' when tot >= 11 then 't' else 'x' end;
    wkeys := case when win = 'b' then array[]::text[] else array[win] end;
    res := jsonb_build_object('d', jsonb_build_array(d1, d2, d3), 'sum', tot, 'win', win, 'keys', to_jsonb(wkeys));
  else
    deck := array(select g from generate_series(0, 51) g);
    for i in 1..9 loop
      j := i + floor(mg.rand() * (53 - i))::int;
      tmp := deck[i]; deck[i] := deck[j]; deck[j] := tmp;
    end loop;
    rv := mg.eval7(array[deck[1], deck[2], deck[5], deck[6], deck[7], deck[8], deck[9]]);
    hv := mg.eval7(array[deck[3], deck[4], deck[5], deck[6], deck[7], deck[8], deck[9]]);
    rc := (rv >> 20)::int; hc := (hv >> 20)::int; wc := greatest(rc, hc);
    win := case when rv > hv then 'r' when hv > rv then 'h' else 'd' end;
    hole := jsonb_build_object(
      'sc', (deck[1] % 4 = deck[2] % 4 or abs(deck[1] / 4 - deck[2] / 4) in (1, 12) or deck[3] % 4 = deck[4] % 4 or abs(deck[3] / 4 - deck[4] / 4) in (1, 12)),
      'pr', (deck[1] / 4 = deck[2] / 4 or deck[3] / 4 = deck[4] / 4),
      'aa', ((deck[1] / 4 = 12 and deck[2] / 4 = 12) or (deck[3] / 4 = 12 and deck[4] / 4 = 12)));
    wkeys := array[win];
    if (hole ->> 'sc')::boolean then wkeys := wkeys || 'sc'::text; end if;
    if (hole ->> 'pr')::boolean then wkeys := wkeys || 'pr'::text; end if;
    if (hole ->> 'aa')::boolean then wkeys := wkeys || 'aa'::text; end if;
    wkeys := wkeys || (case when wc <= 1 then 'w1' when wc = 2 then 'w2' when wc <= 5 then 'w3' when wc = 6 then 'w4' else 'w5' end)::text;
    res := jsonb_build_object('r', to_jsonb(deck[1:2]), 'h', to_jsonb(deck[3:4]), 'b', to_jsonb(deck[5:9]),
      'rc', rc, 'hc', hc, 'win', win, 'hole', hole, 'keys', to_jsonb(wkeys));
  end if;

  select coalesce(sum(amount), 0) into wag from mg.bets where game = p_game and start_s = p_start;
  pot_add := floor(wag * cfg.jackpot_rate);
  for b in select * from mg.bets where game = p_game and start_s = p_start for update loop
    pay := 0;
    if p_game = 'dq' then
      if b.choice = res ->> 'k' then pay := floor(b.amount * (res ->> 'mul')::numeric);
      else
        for e in select * from jsonb_array_elements(cfg.payload -> 'trays') loop
          if e ->> 'k' = b.choice and (e -> 'keys') ? (res ->> 'k') then pay := floor(b.amount * (e ->> 'mul')::numeric); end if;
        end loop;
      end if;
    else
      if b.choice = any (wkeys) then pay := floor(b.amount * (cfg.payload -> 'mul' ->> b.choice)::numeric); end if;
    end if;
    update mg.bets set payout = pay where id = b.id;
  end loop;
  update mg.config set jackpot = jackpot + pot_add where game = p_game;
  for b in select user_id, sum(payout) as won from mg.bets where game = p_game and start_s = p_start group by user_id loop
    pay := b.won;
    if pay > 0 then perform mg.credit(b.user_id, pay, 'win', 'win:' || p_game || ':' || p_start); end if;
    update public.wallets set won = won + pay where user_id = b.user_id;
  end loop;

  res := res || jsonb_build_object('jackpot_paid', 0);
  insert into mg.rounds (game, start_s, result, wagered, paid, jackpot_paid)
  values (p_game, p_start, res, wag, coalesce((select sum(payout) from mg.bets where game = p_game and start_s = p_start), 0), 0);
  return res;
end $$;

create or replace function mg.live(p_game text, st bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'feed', (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
       select name, choice, amount, payout, extract(epoch from created_at) as t from mg.bets where game = p_game and start_s = st order by created_at desc limit 30) z),
    'players', (select coalesce(jsonb_agg(z order by z.amount desc), '[]') from (
       select max(name) as name, sum(amount) as amount, sum(payout) as payout from mg.bets where game = p_game and start_s = st group by user_id order by 2 desc limit 30) z),
    'top', (select coalesce(jsonb_agg(z order by z.won desc), '[]') from (
       select (array_agg(name order by created_at desc))[1] as name, sum(payout) as won from mg.bets
        where game = p_game and payout > 0 group by user_id order by 2 desc limit 20) z),
    'win_s', mg.win_start(st), 'win_e', mg.win_start(st) + 43200,
    'win_total', (select coalesce(sum(amount), 0) from mg.bets where game = p_game and start_s >= mg.win_start(st) and start_s < mg.win_start(st) + 43200),
    'bettors', (select coalesce(jsonb_agg(z order by z.amount desc), '[]') from (
       select user_id as uid, (array_agg(name order by created_at desc))[1] as name, sum(amount) as amount from mg.bets
        where game = p_game and start_s >= mg.win_start(st) and start_s < mg.win_start(st) + 43200 group by user_id order by 3 desc limit 50) z),
    'last_jp', (select to_jsonb(p) - 'game' from mg.jp_payouts p where p.game = p_game order by p.window_s desc limit 1),
    'pool', (select coalesce(jsonb_object_agg(z.choice, jsonb_build_object('xu', z.xu, 'n', z.n)), '{}') from (
       select choice, sum(amount) as xu, count(distinct user_id) as n from mg.bets where game = p_game and start_s = st group by choice) z),
    'road', (select coalesce(jsonb_agg(z.v order by z.start_s), '[]') from (
       select start_s, case when p_game = 'tx' then (result ->> 'win') || (result ->> 'sum') else coalesce(result ->> 'win', result ->> 'k') end as v from mg.rounds where game = p_game and start_s < st order by start_s desc limit 120) z))
$$;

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
  update mg.config set enabled = p_enabled, bets = p_bets, bet_secs = p_bet_secs, show_secs = p_show_secs, payload = p_payload, jackpot = p_jackpot, updated_at = now() where game = p_game;
  return public.admin_overview(p_game);
end $$;

revoke all on all functions in schema mg from public, anon, authenticated;
