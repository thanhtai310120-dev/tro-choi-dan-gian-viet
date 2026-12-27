-- Rồng Hổ: thêm mức cược 1 tỷ.
update mg.config set bets = '{100000,1000000,5000000,50000000,100000000,1000000000}' where game = 'rh';
