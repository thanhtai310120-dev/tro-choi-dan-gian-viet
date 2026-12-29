-- Theo yêu cầu 29/12: bỏ giới hạn 1M mỗi ván (ai có bao nhiêu xu thì cược được bấy nhiêu), đưa xu admin về 10.000.000.
set lock_timeout = '10s';
update mg.config set payload = coalesce(payload, '{}'::jsonb) || '{"max_round": 9000000000000000}'::jsonb;
do $do$ begin
  execute replace(pg_get_functiondef('public.wallet_settle(text,bigint)'::regprocedure), 'else 30000000 end', 'else 10000000000000 end');
end $do$;
do $do$ declare a uuid; cur bigint; begin
  select id into a from public.profiles where username = 'bưởi';
  if a is null then return; end if;
  select xu into cur from public.wallets where user_id = a;
  if cur <> 10000000 then perform mg.credit(a, 10000000 - cur, 'admin_reset', 'admin_reset:20261229'); end if;
end $do$;
select (select w.xu from public.wallets w join public.profiles p on p.id = w.user_id where p.username = 'bưởi') admin_xu,
  (select count(*) from mg.config where (payload ->> 'max_round')::bigint >= 9000000000000000) uncapped,
  position('10000000000000' in pg_get_functiondef('public.wallet_settle(text,bigint)'::regprocedure)) > 0 settle_ok;
