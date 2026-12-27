-- 0016: Xì Dzách và Bài Cào cược tới 5.000.000 xu mỗi ván; nới giới hạn ghi thắng thua mỗi ván (500 triệu) và mỗi giờ (10 tỉ).
create or replace function public.wallet_settle(p_key text, p_delta bigint) returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); w public.wallets; d bigint; gained bigint;
begin
  if p_key is null or length(p_key) not between 1 and 80 then raise exception 'BAD_KEY'; end if;
  if abs(p_delta) > 500000000 then raise exception 'SETTLE_LIMIT'; end if;
  w := mg.wallet_lock(u);
  d := greatest(p_delta, -w.xu);
  if d > 0 then
    select coalesce(sum(delta), 0) into gained from public.wallet_ledger
     where user_id = u and reason = 'game' and delta > 0 and created_at > now() - interval '1 hour';
    if gained + d > 10000000000 then raise exception 'SETTLE_LIMIT'; end if;
  end if;
  return mg.credit(u, d, 'game', 'game:' || p_key);
end $$;
