-- Hũ Jackpot: mỗi 12 giờ chỉ chia cho Top 10 người cược nhiều nhất, theo tỉ lệ xu cược trong nhóm 10 người đó.
set lock_timeout = '40s';
do $do$
declare d text := pg_get_functiondef('mg.jp_settle(text)'::regprocedure);
  a text := 'select coalesce(sum(amount), 0) into tot from mg.bets where game = p_game and start_s >= ws and start_s < ws + 43200;';
  b text := 'group by user_id loop';
begin
  if position('limit 10' in d) > 0 then return; end if;
  if position(a in d) = 0 or position(b in d) = 0 then raise exception 'jp_settle: không khớp'; end if;
  d := replace(d, a, 'select coalesce(sum(t.amt), 0) into tot from (select sum(amount) amt from mg.bets where game = p_game and start_s >= ws and start_s < ws + 43200 group by user_id order by 1 desc limit 10) t;');
  d := replace(d, b, 'group by user_id order by 2 desc limit 10 loop');
  execute d;
end $do$;
