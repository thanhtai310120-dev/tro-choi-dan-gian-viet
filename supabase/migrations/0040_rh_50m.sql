-- Rồng Hổ: bỏ mức 5K, thêm mức 50M.
update mg.config set bets = '{50000,100000,1000000,5000000,50000000}' where game = 'rh';
