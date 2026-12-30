-- Đu Quay, Tài Xỉu, Rồng Hổ: chỉ 4 mức cược 5K, 10K, 20K, 50K cho mọi người (kể cả admin). Bấm nhiều lần để cược nhiều hơn, không giới hạn tổng.
update mg.config set bets = '{5000,10000,20000,50000}', admin_bets = '{}' where game in ('rh', 'dq', 'tx');
