-- 0022: Rồng Hổ thêm mức cược 200.000 xu.
update mg.config set bets = '{5000,20000,50000,100000,200000}' where game = 'rh';
