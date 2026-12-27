-- 0036: Điểm quyến rũ 50 cấp: cấp 1 từ 200 triệu điểm, mỗi cấp hơn cấp trước khoảng 21%, cấp 50 là 2.000 tỷ điểm.
-- Đồ quyến rũ (mã 2–10) mở ở cấp đầu bậc tương ứng (mã × 5 − 4). Hiệu ứng vào phòng từ cấp 45.

create or replace function mg.charm_lv(p bigint) returns int language sql immutable set search_path = '' as $$
  select count(*)::int from unnest(array[200000000, 240000000, 290000000, 350000000, 420000000, 510000000, 620000000, 750000000, 900000000, 1100000000,
    1300000000, 1600000000, 1900000000, 2300000000, 2800000000, 3400000000, 4000000000, 4900000000, 5900000000, 7100000000,
    8600000000, 10000000000, 13000000000, 15000000000, 18000000000, 22000000000, 27000000000, 32000000000, 39000000000, 47000000000,
    56000000000, 68000000000, 82000000000, 99000000000, 120000000000, 140000000000, 170000000000, 210000000000, 250000000000, 310000000000,
    370000000000, 440000000000, 540000000000, 650000000000, 780000000000, 940000000000, 1100000000000, 1400000000000, 1700000000000, 2000000000000]::bigint[]) t where p >= t
$$;
create or replace function mg.style_ok(code int, kind text, clv int, vlv int) returns boolean language sql immutable set search_path = '' as $$
  select code = 0 or (case kind
    when 'frame' then code in (4, 6, 8, 10, 102, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120)
    when 'bubble' then code in (2, 5, 7, 9, 102, 103, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120)
    else code in (6, 8, 10, 101) end)
    and (case when code >= 100 then vlv >= code - 100 else clv >= code * 5 - 4 end)
$$;

create or replace function public.room_join(p_room uuid, p_password text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); r public.user_rooms; x public.room_people;
begin
  select * into r from public.user_rooms where id = p_room;
  if not found then raise exception 'ROOM_NONE'; end if;
  select * into x from public.room_people where room_id = p_room and user_id = me.id;
  if found and x.banned and r.owner <> me.id then raise exception 'ROOM_BANNED'; end if;
  if r.pw_hash is not null and r.owner <> me.id and not coalesce(x.passed, false) then
    if p_password is null or p_password = '' then raise exception 'ROOM_LOCKED'; end if;
    if mg.pw(r.pw_salt, p_password) <> r.pw_hash then raise exception 'ROOM_BAD_PW'; end if;
  end if;
  insert into public.room_people (room_id, user_id, name, passed, seen_at) values (p_room, me.id, me.display_name, true, now())
  on conflict (room_id, user_id) do update set name = excluded.name, passed = true, seen_at = now(), kicked_at = null;
  if r.owner = me.id then
    insert into public.room_seats (room_id, seat, user_id) values (p_room, 0, me.id) on conflict do nothing;
  end if;
  if x.user_id is null or x.seen_at < now() - interval '2 minutes' then perform mg.room_msg(p_room, null, '', 'system', me.display_name || ' vào phòng.', case when mg.charm_lv(mg.charm_pts(me.id)) >= 45 then jsonb_build_object('enter', me.id, 'lv', mg.charm_lv(mg.charm_pts(me.id))) end); end if;
  return public.room_poll(p_room, 0);
end $$;


revoke all on all functions in schema mg from public, anon, authenticated;
