-- 0044: Rồng Hổ, Đu Quay, Tài Xỉu chạy liên tục 24/7, kể cả khi không ai online: máy chủ tự chốt từng ván đúng giờ.
-- mg.tick() chốt mọi ván đã hết giờ cược mà chưa có kết quả (theo thứ tự thời gian), chia hũ Jackpot khi tới mốc.
-- Lịch pg_cron gọi mg.tick() mỗi 10 giây.

create or replace function mg.tick() returns int language plpgsql set search_path = '' as $$
declare cfg mg.config; per int; now_s double precision := mg.now_s(); cur bigint; target bigint; last bigint; s bigint; n int := 0;
begin
  for cfg in select * from mg.config where game in ('rh', 'dq', 'tx') and enabled loop
    perform mg.jp_settle(cfg.game);
    per := cfg.bet_secs + cfg.show_secs;
    cur := floor(now_s / per)::bigint * per;
    target := case when now_s >= cur + cfg.bet_secs + 1 then cur else cur - per end;
    select max(start_s) into last from mg.rounds where game = cfg.game;
    -- Sau thời gian dài máy chủ nghỉ, chỉ bù tối đa 300 ván gần nhất.
    s := greatest(coalesce(last + per, target), target - 299 * per);
    while s <= target loop
      perform mg.resolve(cfg.game, s);
      n := n + 1; s := s + per;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function mg.tick() from public, anon, authenticated;

do $do$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'mg-tick';
    perform cron.schedule('mg-tick', '10 seconds', 'select mg.tick()');
  end if;
end $do$;
