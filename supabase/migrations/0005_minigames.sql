-- 0005: ví xu trên máy chủ, hai trò chơi ván chung (Đu Quay, Rồng Hổ) và trang quản trị.
-- Mọi kết quả do máy chủ bốc sau khi hết giờ đặt cược; giao diện chỉ diễn hoạt cảnh theo kết quả đó.

/* Sao lưu trước khi đổi. */
create schema if not exists backup;
do $$ begin
  if to_regclass('backup.profiles_0005') is null then create table backup.profiles_0005 as select * from public.profiles; end if;
end $$;
revoke all on schema backup from public, anon, authenticated;

create schema if not exists mg;
revoke all on schema mg from public, anon, authenticated;

/* ───────── Ví xu ───────── */
create table if not exists public.wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  xu bigint not null default 1000 check (xu >= 0),
  spins integer not null default 0,
  wagered bigint not null default 0,
  won bigint not null default 0,
  lixi_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.wallets enable row level security;
revoke all on public.wallets from anon, authenticated;
insert into public.wallets (user_id, xu) select id, xu from public.profiles on conflict (user_id) do nothing;

create table if not exists public.wallet_ledger (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  delta bigint not null,
  balance bigint not null,
  reason text not null,
  ref text not null,
  created_at timestamptz not null default now(),
  unique (user_id, ref)
);
create index if not exists wallet_ledger_user on public.wallet_ledger (user_id, created_at desc);
alter table public.wallet_ledger enable row level security;
revoke all on public.wallet_ledger from anon, authenticated;

/* Lấy ví (tạo nếu chưa có) và khoá dòng đó tới hết giao dịch. */
create or replace function mg.wallet_lock(u uuid) returns public.wallets language plpgsql set search_path = '' as $$
declare w public.wallets;
begin
  insert into public.wallets (user_id) values (u) on conflict (user_id) do nothing;
  select * into w from public.wallets where user_id = u for update;
  return w;
end $$;

/* Cộng hoặc trừ xu, ghi sổ. Mỗi ref chỉ ghi một lần: gọi lại cùng ref thì không cộng trừ nữa. */
create or replace function mg.credit(u uuid, d bigint, why text, r text) returns bigint language plpgsql set search_path = '' as $$
declare w public.wallets; nb bigint; n int;
begin
  w := mg.wallet_lock(u);
  if exists (select 1 from public.wallet_ledger where user_id = u and ref = r) then return w.xu; end if;
  nb := w.xu + d;
  if nb < 0 then raise exception 'NO_XU'; end if;
  update public.wallets set xu = nb, updated_at = now() where user_id = u;
  insert into public.wallet_ledger (user_id, delta, balance, reason, ref) values (u, d, nb, why, r);
  return nb;
end $$;

create or replace function mg.uid() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  return auth.uid();
end $$;

create or replace function public.wallet_get() returns jsonb language plpgsql security definer set search_path = '' as $$
declare w public.wallets;
begin
  w := mg.wallet_lock(mg.uid());
  return jsonb_build_object('xu', w.xu, 'spins', w.spins, 'wagered', w.wagered, 'won', w.won);
end $$;

/* Thắng thua của các trò chạy trên máy người chơi (lô tô, trò Tết). Máy chủ không kiểm được ván đó nên giới hạn mức cộng. */
create or replace function public.wallet_settle(p_key text, p_delta bigint) returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); w public.wallets; d bigint; gained bigint;
begin
  if p_key is null or length(p_key) not between 1 and 80 then raise exception 'BAD_KEY'; end if;
  if abs(p_delta) > 3000000 then raise exception 'SETTLE_LIMIT'; end if;
  w := mg.wallet_lock(u);
  d := greatest(p_delta, -w.xu);
  if d > 0 then
    select coalesce(sum(delta), 0) into gained from public.wallet_ledger
     where user_id = u and reason = 'game' and delta > 0 and created_at > now() - interval '1 hour';
    if gained + d > 5000000 then raise exception 'SETTLE_LIMIT'; end if;
  end if;
  return mg.credit(u, d, 'game', 'game:' || p_key);
end $$;

/* Hết xu thì được lì xì lại 1.000, mỗi 10 phút một lần. */
create or replace function public.wallet_lixi() returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); w public.wallets;
begin
  w := mg.wallet_lock(u);
  if w.xu >= 100 then return w.xu; end if;
  if w.lixi_at is not null and w.lixi_at > now() - interval '10 minutes' then raise exception 'LIXI_WAIT'; end if;
  update public.wallets set lixi_at = now() where user_id = u;
  return mg.credit(u, 1000 - w.xu, 'lixi', 'lixi:' || extract(epoch from now())::bigint);
end $$;

/* Bản cũ của web gọi set_xu để tự đặt số xu: nay chỉ trả lại số xu thật. */
create or replace function public.set_xu(p_xu bigint) returns bigint language plpgsql security definer set search_path = '' as $$
begin return (public.wallet_get() ->> 'xu')::bigint; end $$;

/* ───────── Ván chung ───────── */
create table if not exists mg.config (
  game text primary key check (game in ('dq', 'rh')),
  enabled boolean not null default true,
  bets integer[] not null,
  bet_secs integer not null check (bet_secs between 3 and 120),
  show_secs integer not null check (show_secs between 3 and 60),
  payload jsonb not null,
  jackpot bigint not null default 0 check (jackpot >= 0),
  jackpot_rate numeric not null default 0.01 check (jackpot_rate between 0 and 0.1),
  updated_at timestamptz not null default now()
);
create table if not exists mg.rounds (
  game text not null, start_s bigint not null, result jsonb not null, wagered bigint not null default 0, paid bigint not null default 0,
  jackpot_paid bigint not null default 0, resolved_at timestamptz not null default now(), primary key (game, start_s)
);
create table if not exists mg.bets (
  id uuid primary key, user_id uuid not null references auth.users (id) on delete cascade, game text not null, start_s bigint not null,
  choice text not null, amount bigint not null check (amount > 0), payout bigint, name text not null default '', created_at timestamptz not null default now()
);
create index if not exists bets_round on mg.bets (game, start_s);
create index if not exists bets_user on mg.bets (user_id, created_at desc);
create table if not exists mg.admins (username text primary key);
insert into mg.admins values ('tài') on conflict do nothing;

insert into mg.config (game, bets, bet_secs, show_secs, payload) values
 ('dq', '{100,500,1000,5000}', 15, 9, '{
   "slots": [
     {"k":"bc","name":"Bánh chưng","mul":5,"p":1900},{"k":"dh","name":"Dưa hấu","mul":5,"p":1900},
     {"k":"mg","name":"Mứt gừng","mul":5,"p":1900},{"k":"hd","name":"Hạt dưa","mul":5,"p":1900},
     {"k":"gl","name":"Giò lụa","mul":10,"p":950},{"k":"tk","name":"Thịt kho","mul":15,"p":630},
     {"k":"ga","name":"Gà luộc","mul":25,"p":380},{"k":"ca","name":"Cá chép","mul":45,"p":210},
     {"k":"ph","name":"Pháo hoa","mul":0,"p":230}],
   "trays": [
     {"k":"ngot","name":"Mâm ngọt","mul":1.25,"keys":["bc","dh","mg","hd"]},
     {"k":"man","name":"Mâm mặn","mul":4.4,"keys":["gl","tk","ga","ca"]}],
   "jackpot_share": 0.5}'),
 ('rh', '{50,100,500,1000}', 15, 10, '{
   "mul": {"r":2,"h":2,"d":22,"sc":1.66,"pr":8.3,"aa":100,"w1":2.2,"w2":3,"w3":4.6,"w4":20,"w5":250},
   "jackpot_share": 0.1}')
on conflict (game) do nothing;

/* Số ngẫu nhiên trong [0, 1) lấy từ bộ sinh ngẫu nhiên mạnh của Postgres (gen_random_uuid). */
create or replace function mg.rand() returns double precision language sql volatile set search_path = '' as $$
  select ('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))::bit(48)::bigint / 281474976710656.0
$$;

/* Chấm điểm 7 lá (Xì tố). Lá = hạng * 4 + chất, hạng 0 là 2 … 12 là A. Trả hạng bộ * 2^20 + các lá phân định. */
create or replace function mg.straight_top(m integer) returns integer language plpgsql immutable set search_path = '' as $$
declare h int;
begin
  for h in reverse 12..4 loop
    if (m >> (h - 4)) & 31 = 31 then return h; end if;
  end loop;
  if m & 15 = 15 and (m >> 12) & 1 = 1 then return 3; end if;
  return -1;
end $$;

create or replace function mg.eval7(c integer[]) returns bigint language plpgsql immutable set search_path = '' as $$
declare cnt int[] := array_fill(0, array[13]); sc int[] := array_fill(0, array[4]); sm int[] := array_fill(0, array[4]);
  m int := 0; x int; r int; s int; f int := -1; t int; quads int := -1; trips int[] := '{}'; pairs int[] := '{}'; singles int[] := '{}';
  k int[] := '{}'; i int;
begin
  foreach x in array c loop
    r := x / 4; s := x % 4;
    cnt[r + 1] := cnt[r + 1] + 1; sc[s + 1] := sc[s + 1] + 1; sm[s + 1] := sm[s + 1] | (1 << r); m := m | (1 << r);
  end loop;
  for s in 0..3 loop if sc[s + 1] >= 5 then f := s; end if; end loop;
  if f >= 0 then
    t := mg.straight_top(sm[f + 1]);
    if t >= 0 then return (8::bigint << 20) | t; end if;
  end if;
  for r in reverse 12..0 loop
    if cnt[r + 1] = 4 then quads := r;
    elsif cnt[r + 1] = 3 then trips := trips || r;
    elsif cnt[r + 1] = 2 then pairs := pairs || r;
    elsif cnt[r + 1] = 1 then singles := singles || r; end if;
  end loop;
  if quads >= 0 then
    for r in reverse 12..0 loop if r <> quads and cnt[r + 1] > 0 then return (7::bigint << 20) | (quads << 4) | r; end if; end loop;
  end if;
  if cardinality(trips) >= 1 and (cardinality(trips) >= 2 or cardinality(pairs) >= 1) then
    return (6::bigint << 20) | (trips[1] << 4) | (case when cardinality(trips) >= 2 and (cardinality(pairs) = 0 or trips[2] > pairs[1]) then trips[2] else pairs[1] end);
  end if;
  if f >= 0 then
    for r in reverse 12..0 loop if (sm[f + 1] >> r) & 1 = 1 and cardinality(k) < 5 then k := k || r; end if; end loop;
    return (5::bigint << 20) | (k[1] << 16) | (k[2] << 12) | (k[3] << 8) | (k[4] << 4) | k[5];
  end if;
  t := mg.straight_top(m);
  if t >= 0 then return (4::bigint << 20) | t; end if;
  if cardinality(trips) = 1 then
    return (3::bigint << 20) | (trips[1] << 8) | (singles[1] << 4) | singles[2];
  end if;
  if cardinality(pairs) >= 2 then
    -- kicker: lá lớn nhất còn lại, kể cả đôi thứ ba
    x := coalesce(singles[1], -1);
    if cardinality(pairs) >= 3 and pairs[3] > x then x := pairs[3]; end if;
    return (2::bigint << 20) | (pairs[1] << 8) | (pairs[2] << 4) | x;
  end if;
  if cardinality(pairs) = 1 then
    return (1::bigint << 20) | (pairs[1] << 12) | (singles[1] << 8) | (singles[2] << 4) | singles[3];
  end if;
  return (singles[1]::bigint << 16) | (singles[2] << 12) | (singles[3] << 8) | (singles[4] << 4) | singles[5];
end $$;

/* Bốc kết quả cho một ván đã hết giờ đặt cược, trả thưởng, cộng hũ Jackpot. Gọi nhiều lần vẫn chỉ bốc một lần. */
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

  -- Hũ Jackpot.
  if p_game = 'dq' and res ->> 'k' = 'ph' then
    select user_id into top from mg.bets where game = p_game and start_s = p_start group by user_id order by sum(amount) desc, min(created_at) limit 1;
    if top is not null then jp := floor((cfg.jackpot + pot_add) * jshare); end if;
  elsif p_game = 'rh' and 'w5' = any (wkeys) and exists (select 1 from mg.bets where game = p_game and start_s = p_start and choice = 'w5') then
    jp := floor((cfg.jackpot + pot_add) * jshare);
  end if;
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

create or replace function mg.now_s() returns double precision language sql stable as $$ select extract(epoch from clock_timestamp()) $$;

/* Trạng thái ván hiện tại cho người chơi: giờ máy chủ, cấu hình công khai, cược của mình, kết quả gần đây. */
create or replace function public.round_state(p_game text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); cfg mg.config; per int; now_s double precision := mg.now_s(); st bigint; res jsonb; prev bigint; mine jsonb; mypay bigint;
  pub jsonb; w public.wallets; r record;
begin
  select * into cfg from mg.config where game = p_game;
  if not found then raise exception 'NO_GAME'; end if;
  per := cfg.bet_secs + cfg.show_secs;
  st := floor(now_s / per)::bigint * per;
  -- Ván trước của mình chưa trả thưởng (vì lúc đó không ai mở trò) thì trả ngay.
  for r in select distinct start_s from mg.bets b where b.user_id = u and b.game = p_game and b.payout is null and b.start_s + cfg.bet_secs <= now_s limit 20 loop
    perform mg.resolve(p_game, r.start_s);
  end loop;
  if now_s >= st + cfg.bet_secs then res := mg.resolve(p_game, st); end if;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  select sum(payout) into mypay from mg.bets where user_id = u and game = p_game and start_s = st;
  select * into w from public.wallets where user_id = u;
  pub := case when p_game = 'dq' then jsonb_build_object('slots', cfg.payload -> 'slots', 'trays', cfg.payload -> 'trays', 'jackpot_share', cfg.payload -> 'jackpot_share')
              else jsonb_build_object('mul', cfg.payload -> 'mul', 'jackpot_share', cfg.payload -> 'jackpot_share') end;
  return jsonb_build_object(
    'now_ms', floor(now_s * 1000)::bigint, 'start_s', st, 'bet_secs', cfg.bet_secs, 'show_secs', cfg.show_secs, 'enabled', cfg.enabled,
    'bets', to_jsonb(cfg.bets), 'config', pub, 'jackpot', cfg.jackpot, 'mine', mine, 'result', res, 'my_payout', mypay,
    'xu', coalesce(w.xu, 1000),
    'recent', (select coalesce(jsonb_agg(z.result order by z.start_s desc), '[]') from (select result, start_s from mg.rounds where game = p_game and start_s < st order by start_s desc limit 12) z),
    'winners', (select coalesce(jsonb_agg(jsonb_build_object('name', z.name, 'won', z.won) order by z.won desc), '[]') from (
        select max(name) as name, sum(payout - amount) as won from mg.bets where game = p_game
           and start_s = (select max(start_s) from mg.rounds where game = p_game and start_s < st) group by user_id having sum(payout - amount) > 0 order by 2 desc limit 5) z));
end $$;

/* Đặt cược. p_id do máy người chơi tạo cho mỗi lần bấm: gửi lại cùng mã thì không trừ xu lần hai. */
create or replace function public.place_bet(p_game text, p_id uuid, p_choice text, p_amount integer, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); cfg mg.config; per int; now_s double precision := mg.now_s(); st bigint; ok boolean; bal bigint; tot bigint; first boolean;
begin
  select * into cfg from mg.config where game = p_game;
  if not found then raise exception 'NO_GAME'; end if;
  if not cfg.enabled then raise exception 'GAME_OFF'; end if;
  if exists (select 1 from mg.bets where id = p_id) then
    if (select user_id from mg.bets where id = p_id) <> u then raise exception 'BAD_BET'; end if;
    return public.round_state(p_game);
  end if;
  if not (p_amount = any (cfg.bets)) then raise exception 'BAD_AMOUNT'; end if;
  ok := case when p_game = 'dq' then exists (select 1 from jsonb_array_elements(cfg.payload -> 'slots') e where e ->> 'k' = p_choice and (e ->> 'mul')::numeric > 0)
                                   or exists (select 1 from jsonb_array_elements(cfg.payload -> 'trays') e where e ->> 'k' = p_choice)
             else (cfg.payload -> 'mul') ? p_choice end;
  if not ok then raise exception 'BAD_CHOICE'; end if;
  per := cfg.bet_secs + cfg.show_secs;
  st := floor(now_s / per)::bigint * per;
  if now_s >= st + cfg.bet_secs then raise exception 'BETTING_CLOSED'; end if;
  -- Cùng khoá với lúc bốc kết quả: ván đã bốc thì không nhận thêm cược.
  perform pg_advisory_xact_lock(hashtext('mg:' || p_game || ':' || st));
  if exists (select 1 from mg.rounds where game = p_game and start_s = st) then raise exception 'BETTING_CLOSED'; end if;
  perform mg.wallet_lock(u);
  select coalesce(sum(amount), 0) into tot from mg.bets where user_id = u and game = p_game and start_s = st;
  if tot + p_amount > 1000000 then raise exception 'ROUND_LIMIT'; end if;
  first := tot = 0;
  bal := mg.credit(u, -p_amount, 'bet', 'bet:' || p_id);
  insert into mg.bets (id, user_id, game, start_s, choice, amount, name) values (p_id, u, p_game, st, p_choice, p_amount, left(coalesce(nullif(btrim(p_name), ''), 'Khách'), 24));
  update public.wallets set wagered = wagered + p_amount, spins = spins + (case when first then 1 else 0 end) where user_id = u;
  return public.round_state(p_game);
end $$;

create or replace function public.round_history(p_game text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid();
begin
  return jsonb_build_object(
    'mine', (select coalesce(jsonb_agg(z order by z.start_s desc), '[]') from (
       select b.start_s, sum(b.amount) as amount, coalesce(sum(b.payout), 0) as payout, string_agg(distinct b.choice, ',') as choices, max(r.result::text)::jsonb as result
         from mg.bets b left join mg.rounds r on r.game = b.game and r.start_s = b.start_s
        where b.user_id = u and b.game = p_game group by b.start_s order by b.start_s desc limit 30) z),
    'top', (select coalesce(jsonb_agg(z order by z.won desc), '[]') from (
       select max(name) as name, sum(coalesce(payout, 0) - amount) as won from mg.bets
        where game = p_game and created_at >= date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'
        group by user_id order by 2 desc limit 10) z));
end $$;

/* ───────── Quản trị ───────── */
create or replace function mg.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join mg.admins a on a.username = p.username where p.id = auth.uid())
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$ select mg.is_admin() $$;
create or replace function mg.need_admin() returns void language plpgsql stable set search_path = '' as $$
begin if not mg.is_admin() then raise exception 'NOT_ADMIN'; end if; end $$;

create or replace function public.admin_overview(p_game text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare today timestamptz := date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
begin
  perform mg.need_admin();
  return jsonb_build_object(
    'config', (select to_jsonb(c) from mg.config c where game = p_game),
    'rounds', (select count(*) from mg.rounds where game = p_game),
    'bets', (select count(*) from mg.bets where game = p_game),
    'wagered', (select coalesce(sum(amount), 0) from mg.bets where game = p_game),
    'paid', (select coalesce(sum(paid), 0) from mg.rounds where game = p_game),
    'players', (select count(distinct user_id) from mg.bets where game = p_game),
    'today_bets', (select count(*) from mg.bets where game = p_game and created_at >= today),
    'today_wagered', (select coalesce(sum(amount), 0) from mg.bets where game = p_game and created_at >= today),
    'freq', (select coalesce(jsonb_object_agg(k, n), '{}') from (
       select k.v as k, count(*) as n from mg.rounds r,
         lateral jsonb_array_elements_text(case when p_game = 'dq' then jsonb_build_array(r.result -> 'k') else r.result -> 'keys' end) k(v)
        where r.game = p_game group by 1) z));
end $$;

create or replace function public.admin_transactions(p_game text, p_limit integer) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform mg.need_admin();
  return (select coalesce(jsonb_agg(z order by z.created_at desc), '[]') from (
    select b.id, b.created_at, b.start_s, b.name, b.user_id, p.username, b.choice, b.amount, b.payout
      from mg.bets b left join public.profiles p on p.id = b.user_id where b.game = p_game order by b.created_at desc limit least(greatest(p_limit, 1), 20000)) z);
end $$;

create or replace function public.admin_players(p_game text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform mg.need_admin();
  return (select coalesce(jsonb_agg(z order by z.wagered desc), '[]') from (
    select b.user_id, max(b.name) as name, max(p.username) as username, count(distinct b.start_s) as rounds, sum(b.amount) as wagered,
           coalesce(sum(b.payout), 0) as paid, max(w.xu) as xu
      from mg.bets b left join public.profiles p on p.id = b.user_id left join public.wallets w on w.user_id = b.user_id
     where b.game = p_game group by b.user_id order by 5 desc limit 200) z);
end $$;

create or replace function public.admin_set_config(p_game text, p_enabled boolean, p_bets integer[], p_bet_secs integer, p_show_secs integer, p_payload jsonb, p_jackpot bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare total int; e jsonb; k text;
begin
  perform mg.need_admin();
  if p_bets is null or cardinality(p_bets) not between 1 and 6 or exists (select 1 from unnest(p_bets) v where v < 1 or v > 100000) then raise exception 'BAD_BETS'; end if;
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

revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.wallet_get(), public.wallet_settle(text, bigint), public.wallet_lixi(), public.round_state(text), public.place_bet(text, uuid, text, integer, text),
  public.round_history(text), public.is_admin(), public.admin_overview(text), public.admin_transactions(text, integer), public.admin_players(text),
  public.admin_set_config(text, boolean, integer[], integer, integer, jsonb, bigint) from public, anon;
grant execute on function public.wallet_get(), public.wallet_settle(text, bigint), public.wallet_lixi(), public.round_state(text), public.place_bet(text, uuid, text, integer, text),
  public.round_history(text), public.is_admin(), public.admin_overview(text), public.admin_transactions(text, integer), public.admin_players(text),
  public.admin_set_config(text, boolean, integer[], integer, integer, jsonb, bigint) to authenticated;
