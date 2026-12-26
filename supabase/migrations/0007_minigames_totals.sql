-- 0007: tổng xu đã ăn của từng người (cộng dồn mọi ván, thua không trừ) và bảng xếp hạng theo tổng ăn.

create index if not exists bets_game_user on mg.bets (game, user_id) where payout > 0;

/* Tổng xu đã ăn trong một trò của những người đang mở trò (mã người lấy từ kênh hiện diện). */
create or replace function public.round_totals(p_game text, p_ids uuid[]) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform mg.uid();
  if cardinality(p_ids) > 100 then raise exception 'TOO_MANY'; end if;
  return (select coalesce(jsonb_object_agg(user_id, won), '{}') from (
    select user_id, sum(payout) as won from mg.bets where game = p_game and user_id = any (p_ids) and payout > 0 group by user_id) z);
end $$;

/* Bảng xếp hạng: tổng xu đã ăn từ trước tới giờ, nhiều nhất ở trên. */
create or replace function mg.live(p_game text, st bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'feed', (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
       select name, choice, amount, payout, extract(epoch from created_at) as t from mg.bets where game = p_game and start_s = st order by created_at desc limit 30) z),
    'players', (select coalesce(jsonb_agg(z order by z.amount desc), '[]') from (
       select max(name) as name, sum(amount) as amount, sum(payout) as payout from mg.bets where game = p_game and start_s = st group by user_id order by 2 desc limit 30) z),
    'top', (select coalesce(jsonb_agg(z order by z.won desc), '[]') from (
       select (array_agg(name order by created_at desc))[1] as name, sum(payout) as won from mg.bets
        where game = p_game and payout > 0 group by user_id order by 2 desc limit 20) z))
$$;

revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.round_totals(text, uuid[]) from public, anon;
grant execute on function public.round_totals(text, uuid[]) to authenticated;
