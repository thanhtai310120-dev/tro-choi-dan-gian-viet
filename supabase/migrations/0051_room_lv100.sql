-- 0051: Cấp phòng tới 100: cấp 1–10 như cũ (2 tỷ, mỗi cấp thêm 50 tỷ, cấp 10 = 452 tỷ); từ cấp 11 mỗi cấp thêm 500 tỷ (cấp 100 = 45.452 tỷ).
create or replace function mg.room_lv(p bigint) returns int language sql immutable set search_path = '' as $$
  select case when coalesce(p, 0) < 2000000000 then 0
    when p < 452000000000 then 1 + ((p - 2000000000) / 50000000000)::int
    else least(100, 10 + ((p - 452000000000) / 500000000000)::int) end
$$;
revoke all on all functions in schema mg from public, anon, authenticated;
