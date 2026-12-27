-- Rồng Hổ: bỏ mức 50K, thêm mức 100M.
update mg.config set bets = '{100000,1000000,5000000,50000000,100000000}' where game = 'rh';
