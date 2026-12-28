-- 0057: Chơi cho vui: mỗi người chỉ được cược tối đa 1.000.000 xu mỗi ván (Rồng Hổ, Đu Quay, Tài Xỉu); admin không giới hạn.
-- Mức cược của người chơi chỉ tới 1M; admin giữ các mức riêng. Xì Dách, Bài Cào: mỗi lần ghi thắng thua của người thường tối đa 30 triệu.
-- Giới hạn lưu trong payload.max_round (mặc định 1.000.000), không đổi cấu trúc bảng đang dùng liên tục.
update mg.config set bets = '{10000,50000,100000,500000,1000000}', admin_bets = '{1000000000,10000000000,100000000000}' where game = 'rh';
update mg.config set bets = coalesce(nullif(array(select b from unnest(bets) b where b <= 1000000 order by b), '{}'), '{10000,50000,100000,500000,1000000}') where game in ('dq', 'tx');

do $do$ begin
  -- place_bets: chặn vượt 1M mỗi ván (trừ admin).
  execute replace(pg_get_functiondef('public.place_bets(text,jsonb,text)'::regprocedure),
    '  if cnt > 0 then',
    '  if cnt > 0 and not mg.is_admin() and added + coalesce((select sum(amount) from mg.bets where user_id = u and game = p_game and start_s = st), 0) > coalesce((cfg.payload ->> ''max_round'')::bigint, 1000000) then raise exception ''ROUND_LIMIT''; end if;
  if cnt > 0 then');
  -- round_state: báo cho máy người chơi biết giới hạn (admin: không giới hạn).
  execute replace(pg_get_functiondef('public.round_state(text)'::regprocedure),
    '''bet_secs'', cfg.bet_secs,',
    '''bet_secs'', cfg.bet_secs, ''max_round'', case when mg.is_admin() then null else coalesce((cfg.payload ->> ''max_round'')::bigint, 1000000) end,');
  -- wallet_settle (bàn bài): người thường mỗi lần ghi tối đa 30 triệu.
  execute replace(pg_get_functiondef('public.wallet_settle(text,bigint)'::regprocedure),
    'if abs(p_delta) > 500000000 then raise exception ''SETTLE_LIMIT''; end if;',
    'if abs(p_delta) > (case when mg.is_admin() then 500000000000 else 30000000 end) then raise exception ''SETTLE_LIMIT''; end if;');
end $do$;
