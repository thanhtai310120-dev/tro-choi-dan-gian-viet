-- 0024: Rồng Hổ bỏ mức 20.000, thêm 500.000.
update mg.config set bets = '{5000,50000,100000,200000,500000}' where game = 'rh';
