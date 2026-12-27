-- 0053: Giảm tải máy chủ (hết lỗi statement timeout khi đông cược):
-- 1) Bảng Top đặt cược 12 giờ, Top thắng, tổng 12 giờ, lần chia hũ gần nhất: tính sẵn mỗi 10 giây (lịch mg.tick), mọi người dùng chung,
--    thay vì mỗi máy tính lại từ đầu mỗi 1–3 giây trên hàng trăm nghìn lượt cược.
-- 2) Đặt nhiều cược một lần: trừ xu một lần cho cả nhóm và ghi các lượt cược bằng một câu lệnh.
create table if not exists mg.live_cache (game text primary key, data jsonb not null, at timestamptz not null default now());
alter table mg.live_cache enable row level security;

create or replace function mg.live_slow(p_game text, st bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'top', (select coalesce(jsonb_agg(z order by z.won desc), '[]') from (
       select (array_agg(name order by created_at desc))[1] as name, sum(payout) as won from mg.bets
        where game = p_game and payout > 0 group by user_id order by 2 desc limit 20) z),
    'win_total', (select coalesce(sum(amount), 0) from mg.bets where game = p_game and start_s >= mg.win_start(st) and start_s < mg.win_start(st) + 43200),
    'bettors', (select coalesce(jsonb_agg(z order by z.amount desc), '[]') from (
       select user_id as uid, (array_agg(name order by created_at desc))[1] as name, sum(amount) as amount from mg.bets
        where game = p_game and start_s >= mg.win_start(st) and start_s < mg.win_start(st) + 43200 group by user_id order by 3 desc limit 50) z),
    'last_jp', (select to_jsonb(p) - 'game' from mg.jp_payouts p where p.game = p_game order by p.window_s desc limit 1))
$$;

create or replace function mg.live_refresh() returns void language plpgsql set search_path = '' as $$
declare cfg mg.config; per int; st bigint;
begin
  for cfg in select * from mg.config where game in ('rh', 'dq', 'tx') loop
    per := cfg.bet_secs + cfg.show_secs;
    st := floor(mg.now_s() / per)::bigint * per;
    insert into mg.live_cache (game, data, at) values (cfg.game, mg.live_slow(cfg.game, st), now())
    on conflict (game) do update set data = excluded.data, at = excluded.at;
  end loop;
end $$;

create or replace function mg.live(p_game text, st bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'feed', (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
       select user_id as uid, name, choice, amount, payout, extract(epoch from created_at) as t from mg.bets where game = p_game and start_s = st order by created_at desc limit 30) z),
    'players', (select coalesce(jsonb_agg(z order by z.amount desc), '[]') from (
       select max(name) as name, sum(amount) as amount, sum(payout) as payout from mg.bets where game = p_game and start_s = st group by user_id order by 2 desc limit 30) z),
    'win_s', mg.win_start(st), 'win_e', mg.win_start(st) + 43200,
    'pool', (select coalesce(jsonb_object_agg(z.choice, jsonb_build_object('xu', z.xu, 'n', z.n)), '{}') from (
       select choice, sum(amount) as xu, count(distinct user_id) as n from mg.bets where game = p_game and start_s = st group by choice) z),
    'miss', (with r as (select start_s, coalesce(result -> 'keys', jsonb_build_array(result ->> 'k')) as k from mg.rounds where game = p_game and start_s < st order by start_s desc limit 3000)
       select coalesce(jsonb_object_agg(key, (select count(*) from r where r.start_s > coalesce((select max(start_s) from r where r.k ? key), 0))), '{}')
         from (select jsonb_object_keys(coalesce(c.payload -> 'mul', '{}')) as key from mg.config c where c.game = p_game) ks),
    'road', (select coalesce(jsonb_agg(z.v order by z.start_s), '[]') from (
       select start_s, case when p_game = 'tx' then (result ->> 'win') || (result ->> 'sum') else coalesce(result ->> 'win', result ->> 'k') end as v from mg.rounds where game = p_game and start_s < st order by start_s desc limit 120) z))
  || coalesce((select data from mg.live_cache where game = p_game and at > now() - interval '20 seconds'), mg.live_slow(p_game, st))
$$;

create or replace function mg.tick() returns int language plpgsql set search_path = '' as $$
declare cfg mg.config; per int; now_s double precision := mg.now_s(); cur bigint; target bigint; last bigint; s bigint; n int := 0;
begin
  for cfg in select * from mg.config where game in ('rh', 'dq', 'tx') and enabled loop
    perform mg.jp_settle(cfg.game);
    per := cfg.bet_secs + cfg.show_secs;
    cur := floor(now_s / per)::bigint * per;
    target := case when now_s >= cur + cfg.bet_secs + 1 then cur else cur - per end;
    select max(start_s) into last from mg.rounds where game = cfg.game;
    s := greatest(coalesce(last + per, target), target - 299 * per);
    while s <= target loop
      perform mg.resolve(cfg.game, s);
      n := n + 1; s := s + per;
    end loop;
  end loop;
  perform mg.live_refresh();
  return n;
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
  select count(*) into bad from _nb where not (amount = any (cfg.bets));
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
revoke all on all functions in schema mg from public, anon, authenticated;
