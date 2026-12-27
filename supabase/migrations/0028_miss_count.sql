-- 0028: mỗi ô cược đã bao nhiêu ván liên tiếp chưa ra (tính trong 3.000 ván gần nhất).
create or replace function mg.live(p_game text, st bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'feed', (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
       select user_id as uid, name, choice, amount, payout, extract(epoch from created_at) as t from mg.bets where game = p_game and start_s = st order by created_at desc limit 30) z),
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
    'miss', (with r as (select start_s, coalesce(result -> 'keys', jsonb_build_array(result ->> 'k')) as k from mg.rounds where game = p_game and start_s < st order by start_s desc limit 3000)
       select coalesce(jsonb_object_agg(key, (select count(*) from r where r.start_s > coalesce((select max(start_s) from r where r.k ? key), 0))), '{}')
         from (select jsonb_object_keys(coalesce(c.payload -> 'mul', '{}')) as key from mg.config c where c.game = p_game) ks),
    'road', (select coalesce(jsonb_agg(z.v order by z.start_s), '[]') from (
       select start_s, case when p_game = 'tx' then (result ->> 'win') || (result ->> 'sum') else coalesce(result ->> 'win', result ->> 'k') end as v from mg.rounds where game = p_game and start_s < st order by start_s desc limit 120) z))
$$;

revoke all on all functions in schema mg from public, anon, authenticated;
