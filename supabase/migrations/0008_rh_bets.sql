-- 0008: Rồng Hổ đặt cược theo các mức 1.000 / 5.000 / 10.000 / 20.000 xu.
update mg.config set bets = '{1000,5000,10000,20000}' where game = 'rh';
