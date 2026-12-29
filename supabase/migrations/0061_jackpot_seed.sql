-- Hũ Jackpot (29/12/2026): mọi game khởi điểm 10.000.000 xu; chia xong mỗi 12 giờ thì nạp lại về 10.000.000 nếu thấp hơn.
-- Rồng Hổ chỉ còn mức cược 5K, 10K, 20K, 50K (không còn mức riêng của admin).
set lock_timeout = '40s';
do $do$ begin
  if position('greatest(jackpot - paid, 10000000)' in pg_get_functiondef('mg.jp_settle(text)'::regprocedure)) = 0 then
    execute replace(pg_get_functiondef('mg.jp_settle(text)'::regprocedure), 'update mg.config set jackpot = jackpot - paid where game = p_game;', 'update mg.config set jackpot = greatest(jackpot - paid, 10000000) where game = p_game;');
  end if;
end $do$;
update mg.config set jackpot = 10000000 where game in ('rh', 'dq', 'tx');
update mg.config set bets = '{5000,10000,20000,50000}', admin_bets = '{}' where game = 'rh';
