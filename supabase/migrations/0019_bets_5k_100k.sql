-- 0019: mức cược Đu Quay và Rồng Hổ 5.000 / 20.000 / 50.000 / 100.000 xu.
update mg.config set bets = '{5000,20000,50000,100000}' where game in ('dq', 'rh');
