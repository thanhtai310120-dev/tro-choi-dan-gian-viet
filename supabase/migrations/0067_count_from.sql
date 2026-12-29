-- Top đặt cược 12 giờ, bảng tổng ăn và chia hũ chỉ tính cược từ mốc mg.count_from() trở đi
-- (29/12/2026: từ lúc đưa tài khoản 'bò né' về 200M; các mốc 12 giờ sau đó tính bình thường).
set lock_timeout = '40s';
create table if not exists mg.count_from (id int primary key default 1 check (id = 1), s bigint not null);
alter table mg.count_from enable row level security;
insert into mg.count_from (id, s)
select 1, coalesce((select floor(extract(epoch from min(created_at)))::bigint from public.wallet_ledger where ref like 'reset200m:%'), 0)
on conflict (id) do update set s = excluded.s;
create or replace function mg.count_from() returns bigint language sql stable set search_path = '' as $$
  select coalesce((select s from mg.count_from where id = 1), 0)
$$;
do $do$
declare d text := pg_get_functiondef('mg.live_slow(text,bigint)'::regprocedure);
begin
  if position('mg.count_from()' in d) = 0 then
    if position('start_s >= mg.win_start(st)' in d) = 0 then raise exception 'live_slow: không khớp'; end if;
    execute replace(d, 'start_s >= mg.win_start(st)', 'start_s >= greatest(mg.win_start(st), mg.count_from())');
  end if;
  d := pg_get_functiondef('mg.jp_settle(text)'::regprocedure);
  if position('mg.count_from()' in d) = 0 then
    if position('start_s >= ws and' in d) = 0 then raise exception 'jp_settle: không khớp'; end if;
    execute replace(d, 'start_s >= ws and', 'start_s >= greatest(ws, mg.count_from()) and');
  end if;
end $do$;
select mg.live_refresh();
