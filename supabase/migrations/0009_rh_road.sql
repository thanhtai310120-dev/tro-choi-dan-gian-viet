-- 0009: lịch sử 120 ván gần nhất để vẽ bảng cầu (Rồng Hổ: bên thắng; Đu Quay: ô ra).
create or replace function mg.live(p_game text, st bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'feed', (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
       select name, choice, amount, payout, extract(epoch from created_at) as t from mg.bets where game = p_game and start_s = st order by created_at desc limit 30) z),
    'players', (select coalesce(jsonb_agg(z order by z.amount desc), '[]') from (
       select max(name) as name, sum(amount) as amount, sum(payout) as payout from mg.bets where game = p_game and start_s = st group by user_id order by 2 desc limit 30) z),
    'top', (select coalesce(jsonb_agg(z order by z.won desc), '[]') from (
       select (array_agg(name order by created_at desc))[1] as name, sum(payout) as won from mg.bets
        where game = p_game and payout > 0 group by user_id order by 2 desc limit 20) z),
    'road', (select coalesce(jsonb_agg(z.v order by z.start_s), '[]') from (
       select start_s, coalesce(result ->> 'win', result ->> 'k') as v from mg.rounds where game = p_game and start_s < st order by start_s desc limit 120) z))
$$;
revoke all on all functions in schema mg from public, anon, authenticated;
