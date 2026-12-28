-- Rồng Hổ: thêm mức cược 100 tỷ, chỉ admin dùng được.
update mg.config set admin_bets = '{5000000000,10000000000,100000000000}' where game = 'rh';
-- Giảm đọc/ghi đĩa (Disk IO): bảng Top tính sẵn 30 giây một lần thay vì 10 giây; màn hình dùng bảng tính sẵn tới 90 giây.
do $do$ begin
  execute replace(pg_get_functiondef('mg.tick()'::regprocedure), 'perform mg.live_refresh();', 'if coalesce((select min(at) from mg.live_cache), ''-infinity'') < now() - interval ''30 seconds'' then perform mg.live_refresh(); end if;');
  execute replace(pg_get_functiondef('mg.live(text,bigint)'::regprocedure), 'interval ''20 seconds''', 'interval ''90 seconds''');
end $do$;
