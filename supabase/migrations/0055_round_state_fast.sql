-- 0055: round_state không tự chia hũ nữa (mất ~150 ms mỗi lần gọi); lịch mg.tick đã chia hũ mỗi 10 giây.
do $do$ begin execute replace(pg_get_functiondef('public.round_state(text)'::regprocedure), 'perform mg.jp_settle(p_game);', '-- chia hũ do lịch mg.tick làm mỗi 10 giây'); end $do$;
