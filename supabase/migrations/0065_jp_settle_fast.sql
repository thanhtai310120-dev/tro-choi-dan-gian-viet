-- Chia hũ Jackpot nhanh: trước đây mỗi lần mg.tick (10 giây) rà toàn bộ lượt cược 7 ngày (~400.000 dòng) để tìm mốc 12 giờ
-- chưa chia, mất tới 30 giây, giữ khóa và làm nghẽn đặt cược. Giờ chỉ xét các mốc sau lần chia gần nhất, dùng chỉ mục (game, start_s).
-- Mốc không có ai cược cũng ghi một dòng 0 để lần sau khỏi xét lại. Vẫn chia cho Top 10 và nạp hũ lại về 10.000.000.
set lock_timeout = '40s';

create or replace function mg.jp_next(p_game text) returns bigint language sql stable set search_path = '' as $$
  select greatest(coalesce(max(window_s) + 43200, 0), mg.win_start(mg.now_s() - 7 * 86400)) from mg.jp_payouts where game = p_game
$$;

create or replace function mg.jp_settle(p_game text) returns void language plpgsql set search_path = '' as $$
declare cur bigint := mg.win_start(mg.now_s()); ws bigint; tot bigint; pot bigint; paid bigint; n int; b record; sh bigint;
begin
  if mg.jp_next(p_game) >= cur then return; end if;
  perform pg_advisory_xact_lock(hashtext('mgjp:' || p_game));
  ws := mg.jp_next(p_game);
  while ws < cur loop
    paid := 0; n := 0; tot := 0;
    if exists (select 1 from mg.bets where game = p_game and start_s >= ws and start_s < ws + 43200) then
      select jackpot into pot from mg.config where game = p_game for update;
      select coalesce(sum(t.amt), 0) into tot from (select sum(amount) amt from mg.bets where game = p_game and start_s >= ws and start_s < ws + 43200 group by user_id order by 1 desc limit 10) t;
      if tot > 0 and pot > 0 then
        for b in select user_id, sum(amount) as amt from mg.bets where game = p_game and start_s >= ws and start_s < ws + 43200 group by user_id order by 2 desc limit 10 loop
          sh := floor(pot::numeric * b.amt / tot);
          if sh > 0 then
            perform mg.credit(b.user_id, sh, 'jackpot', 'jp:' || p_game || ':' || ws);
            update public.wallets set won = won + sh where user_id = b.user_id;
            paid := paid + sh; n := n + 1;
          end if;
        end loop;
        update mg.config set jackpot = greatest(jackpot - paid, 10000000) where game = p_game;
      end if;
    end if;
    insert into mg.jp_payouts (game, window_s, pot, total, players) values (p_game, ws, paid, tot, n) on conflict do nothing;
    ws := ws + 43200;
  end loop;
end $$;
