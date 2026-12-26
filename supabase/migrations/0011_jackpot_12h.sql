-- 0011: Top đặt cược 12 giờ và hũ Jackpot chia mỗi 12 giờ.
-- Mốc cố định theo giờ Việt Nam (UTC+7): 0h–12h và 12h–24h. Hết mốc, cả hũ được chia cho mọi người đã cược
-- trong mốc đó theo tỉ lệ tổng xu cược (không tính thắng thua). Phần lẻ do làm tròn xuống để lại trong hũ.
-- Bỏ cách trúng hũ theo ván (Pháo hoa ở Đu Quay, Thắng tuyệt đối ở Rồng Hổ).

create table if not exists mg.jp_payouts (
  game text not null, window_s bigint not null, pot bigint not null default 0, total bigint not null default 0,
  players int not null default 0, paid_at timestamptz not null default now(), primary key (game, window_s));
alter table mg.jp_payouts enable row level security;
create index if not exists bets_game_start on mg.bets (game, start_s);

/* Đầu mốc 12 giờ (giờ VN) chứa thời điểm t (giây epoch). */
create or replace function mg.win_start(t double precision) returns bigint language sql immutable set search_path = '' as $$
  select (floor((t + 25200) / 43200) * 43200 - 25200)::bigint
$$;

/* Chia hũ cho các mốc đã hết mà chưa chia. Gọi nhiều lần vẫn chỉ chia một lần mỗi mốc. */
create or replace function mg.jp_settle(p_game text) returns void language plpgsql set search_path = '' as $$
declare cur bigint := mg.win_start(mg.now_s()); ws bigint; tot bigint; pot bigint; paid bigint; n int; b record; sh bigint;
begin
  if not exists (select 1 from mg.bets x where x.game = p_game and x.start_s >= cur - 7 * 86400 and x.start_s < cur
                   and not exists (select 1 from mg.jp_payouts p where p.game = p_game and p.window_s = mg.win_start(x.start_s))) then return; end if;
  perform pg_advisory_xact_lock(hashtext('mgjp:' || p_game));
  for ws in select distinct mg.win_start(x.start_s) from mg.bets x where x.game = p_game and x.start_s >= cur - 7 * 86400 and x.start_s < cur
              and not exists (select 1 from mg.jp_payouts p where p.game = p_game and p.window_s = mg.win_start(x.start_s)) order by 1 loop
    select jackpot into pot from mg.config where game = p_game for update;
    select coalesce(sum(amount), 0) into tot from mg.bets where game = p_game and start_s >= ws and start_s < ws + 43200;
    paid := 0; n := 0;
    if tot > 0 and pot > 0 then
      for b in select user_id, sum(amount) as amt from mg.bets where game = p_game and start_s >= ws and start_s < ws + 43200 group by user_id loop
        sh := floor(pot::numeric * b.amt / tot);
        if sh > 0 then
          perform mg.credit(b.user_id, sh, 'jackpot', 'jp:' || p_game || ':' || ws);
          update public.wallets set won = won + sh where user_id = b.user_id;
          paid := paid + sh; n := n + 1;
        end if;
      end loop;
      update mg.config set jackpot = jackpot - paid where game = p_game;
    end if;
    insert into mg.jp_payouts (game, window_s, pot, total, players) values (p_game, ws, paid, tot, n);
  end loop;
end $$;

-- Các mốc trước khi có luật mới: đánh dấu là đã xong để không chia hồi tố. Mốc đang chạy sẽ được chia khi hết.
insert into mg.jp_payouts (game, window_s)
select distinct game, mg.win_start(start_s) from mg.bets where start_s < mg.win_start(mg.now_s()) on conflict do nothing;

update mg.config set payload = payload || '{"jackpot_share": 0}';

create or replace function mg.resolve(p_game text, p_start bigint) returns jsonb language plpgsql set search_path = '' as $$
declare cfg mg.config; res jsonb; rr mg.rounds; x double precision; acc int := 0; e jsonb; deck int[]; i int; j int; tmp int;
  rv bigint; hv bigint; rc int; hc int; wc int; win text; hole jsonb; wag bigint; pot_add bigint; jp bigint := 0; top uuid; b record;
  mul jsonb; pay bigint; wkeys text[]; jshare numeric;
begin
  select * into rr from mg.rounds where game = p_game and start_s = p_start;
  if found then return rr.result; end if;
  perform pg_advisory_xact_lock(hashtext('mg:' || p_game || ':' || p_start));
  select * into rr from mg.rounds where game = p_game and start_s = p_start;
  if found then return rr.result; end if;
  select * into cfg from mg.config where game = p_game for update;
  jshare := coalesce((cfg.payload ->> 'jackpot_share')::numeric, 0);

  if p_game = 'dq' then
    x := mg.rand() * 10000;
    for e in select * from jsonb_array_elements(cfg.payload -> 'slots') loop
      acc := acc + (e ->> 'p')::int;
      if x < acc then exit; end if;
    end loop;
    res := jsonb_build_object('k', e ->> 'k', 'mul', (e ->> 'mul')::numeric);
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

  -- Trả thưởng từng cược.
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

  -- Hũ Jackpot không trả theo ván nữa: cứ 12 giờ chia một lần (mg.jp_settle).
  update mg.config set jackpot = jackpot + pot_add - jp where game = p_game;

  -- Cộng tiền thắng (và phần Jackpot) vào ví từng người, mỗi người một dòng sổ.
  for b in select user_id, sum(payout) as won, sum(amount) as amt from mg.bets where game = p_game and start_s = p_start group by user_id loop
    pay := b.won;
    if jp > 0 and p_game = 'dq' and b.user_id = top then pay := pay + jp; end if;
    if jp > 0 and p_game = 'rh' then
      pay := pay + floor(jp * coalesce((select sum(amount) from mg.bets where game = p_game and start_s = p_start and choice = 'w5' and user_id = b.user_id), 0)::numeric
        / (select sum(amount) from mg.bets where game = p_game and start_s = p_start and choice = 'w5'));
    end if;
    if pay > 0 then perform mg.credit(b.user_id, pay, 'win', 'win:' || p_game || ':' || p_start); end if;
    update public.wallets set won = won + pay where user_id = b.user_id;
  end loop;

  res := res || jsonb_build_object('jackpot_paid', jp);
  insert into mg.rounds (game, start_s, result, wagered, paid, jackpot_paid)
  values (p_game, p_start, res, wag, coalesce((select sum(payout) from mg.bets where game = p_game and start_s = p_start), 0) + jp, jp);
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
    'road', (select coalesce(jsonb_agg(z.v order by z.start_s), '[]') from (
       select start_s, coalesce(result ->> 'win', result ->> 'k') as v from mg.rounds where game = p_game and start_s < st order by start_s desc limit 120) z))
$$;

create or replace function public.round_state(p_game text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); cfg mg.config; per int; now_s double precision := mg.now_s(); st bigint; res jsonb; mine jsonb; mypay bigint;
  pub jsonb; w public.wallets; r record; myjp jsonb;
begin
  select * into cfg from mg.config where game = p_game;
  if not found then raise exception 'NO_GAME'; end if;
  perform mg.jp_settle(p_game);
  per := cfg.bet_secs + cfg.show_secs;
  st := floor(now_s / per)::bigint * per;
  for r in select distinct start_s from mg.bets b where b.user_id = u and b.game = p_game and b.payout is null and b.start_s + cfg.bet_secs <= now_s limit 20 loop
    perform mg.resolve(p_game, r.start_s);
  end loop;
  if now_s >= st + cfg.bet_secs then res := mg.resolve(p_game, st); end if;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  select sum(payout) into mypay from mg.bets where user_id = u and game = p_game and start_s = st;
  w := mg.wallet_lock(u);
  select jsonb_build_object('window_s', p.window_s, 'xu', coalesce((select delta from public.wallet_ledger l where l.user_id = u and l.ref = 'jp:' || p_game || ':' || p.window_s), 0))
    into myjp from mg.jp_payouts p where p.game = p_game order by p.window_s desc limit 1;
  pub := case when p_game = 'dq' then jsonb_build_object('slots', cfg.payload -> 'slots', 'trays', cfg.payload -> 'trays', 'jackpot_share', cfg.payload -> 'jackpot_share')
              else jsonb_build_object('mul', cfg.payload -> 'mul', 'jackpot_share', cfg.payload -> 'jackpot_share') end;
  return jsonb_build_object(
    'now_ms', floor(now_s * 1000)::bigint, 'start_s', st, 'bet_secs', cfg.bet_secs, 'show_secs', cfg.show_secs, 'enabled', cfg.enabled,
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
