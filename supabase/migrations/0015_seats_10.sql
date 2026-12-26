-- 0015: Xì Dzách và Bài Cào chơi tới 10 người.
create or replace function loto.game_max(g text) returns int language sql immutable set search_path = '' as $$
  select case g when 'tienlen' then 4 when 'xidach' then 10 when 'baicao' then 10 when 'baucua' then 10 when 'oanquan' then 2 when 'cangua' then 4 else 0 end
$$;
