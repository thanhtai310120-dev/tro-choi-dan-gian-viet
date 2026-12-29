-- Bảng xếp hạng tổng ăn: chỉ tính trong mốc 12 giờ đang chạy (làm mới lúc 0h và 12h giờ Việt Nam), không cộng dồn từ trước tới nay.
-- "Lần chia trước" chỉ lấy lần chia có xu (bỏ các dòng 0 của mốc không ai cược).
set lock_timeout = '40s';
do $do$
declare d text := pg_get_functiondef('mg.live_slow(text,bigint)'::regprocedure);
  a text := 'where game = p_game and payout > 0 group by user_id order by 2 desc limit 20) z),';
  b text := 'from mg.jp_payouts p where p.game = p_game order by';
begin
  if position('payout > 0 and start_s >= mg.win_start(st)' in d) > 0 then return; end if;
  if position(a in d) = 0 or position(b in d) = 0 then raise exception 'live_slow: không khớp'; end if;
  d := replace(d, a, 'where game = p_game and payout > 0 and start_s >= mg.win_start(st) and start_s < mg.win_start(st) + 43200 group by user_id order by 2 desc limit 20) z),');
  d := replace(d, b, 'from mg.jp_payouts p where p.game = p_game and p.pot > 0 order by');
  execute d;
end $do$;
select mg.live_refresh();

-- 29/12/2026: tài khoản 'bò né' đưa về 200.000.000 xu theo yêu cầu (ghi sổ 'reset200m:<uid>:20261229'). Đã chạy trực tiếp, chạy lại không đổi gì.
