-- 0039: VIP 1–100 (từ VIP 21 mỗi cấp thêm 10 tỷ, VIP 100 là 895 tỷ; lên cấp bù chênh lệch). Quà độc quyền VIP 21–100
-- (222,5 tỷ – 2.000 tỷ). Mỗi 10 cấp VIP (30…100) một bộ viền, khung chat, nền phòng, hiệu ứng vào phòng.
-- Quyến rũ 100 cấp: 200 triệu – 200.000 tỷ điểm (mỗi cấp hơn khoảng 23%). Đồ quyến rũ mã 2–10 mở ở cấp mã × 10 − 9.

alter table mg.vip drop constraint if exists vip_level_check;
alter table mg.vip add constraint vip_level_check check (level between 1 and 100);
create or replace function mg.vip_price(n int) returns bigint language sql immutable set search_path = '' as $$
  select case when n = 1 then 1000000000::bigint when n <= 20 then 5000000000::bigint * (n - 1) else 95000000000::bigint + 10000000000::bigint * (n - 20) end
$$;
create or replace function public.vip_buy(p_level int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); cur int; bal bigint;
begin
  if p_level is null or p_level not between 1 and 100 then raise exception 'VIP_BAD'; end if;
  perform mg.wallet_lock(me.id);
  cur := mg.vip_lv(me.id);
  if p_level <= cur then raise exception 'VIP_HAVE'; end if;
  bal := mg.credit(me.id, -(mg.vip_price(p_level) - case when cur > 0 then mg.vip_price(cur) else 0 end), 'vip', 'vip:' || me.id || ':' || p_level);
  insert into mg.vip (user_id, level) values (me.id, p_level) on conflict (user_id) do update set level = excluded.level, updated_at = now();
  return jsonb_build_object('xu', bal, 'vip', p_level);
end $$;

insert into mg.gift_items (k, name, price, sort, vip) values
  ('vip21', 'Phúc Mãn Kim Đường', 222500000000, 121, 21),
  ('vip22', 'Lộc Tồn Bảo Khố', 245000000000, 122, 22),
  ('vip23', 'Song Hỷ Lâm Môn', 267500000000, 123, 23),
  ('vip24', 'Thần Tài Tụ Bảo', 290000000000, 124, 24),
  ('vip25', 'Đại Cát Như Ý', 312500000000, 125, 25),
  ('vip26', 'Cát Tường Vân Hải', 335000000000, 126, 26),
  ('vip27', 'Thụy Khí Thiên Thành', 357500000000, 127, 27),
  ('vip28', 'Vạn Bảo Triều Tông', 380000000000, 128, 28),
  ('vip29', 'Kim Ngọc Mãn Đường', 402500000000, 129, 29),
  ('vip30', 'Bạch Ngọc Linh Lung', 425000000000, 130, 30),
  ('vip31', 'Tiên Hạc Diên Niên', 447500000000, 131, 31),
  ('vip32', 'Bát Tiên Quá Hải', 470000000000, 132, 32),
  ('vip33', 'Thánh Quang Phổ Chiếu', 492500000000, 133, 33),
  ('vip34', 'Hoàng Triều Thịnh Thế', 515000000000, 134, 34),
  ('vip35', 'Đế Vương Ngự Tọa', 537500000000, 135, 35),
  ('vip36', 'Tôn Vinh Thiên Hạ', 560000000000, 136, 36),
  ('vip37', 'Vương Giả Quy Lai', 582500000000, 137, 37),
  ('vip38', 'Thiên Địa Hợp Nhất', 605000000000, 138, 38),
  ('vip39', 'Địa Linh Nhân Kiệt', 627500000000, 139, 39),
  ('vip40', 'Kim Ô Thăng Thiên', 650000000000, 140, 40),
  ('vip41', 'Ngọc Thố Cung Hằng', 672500000000, 141, 41),
  ('vip42', 'Thất Tinh Hội Tụ', 695000000000, 142, 42),
  ('vip43', 'Tường Vân Bạch Hạc', 717500000000, 143, 43),
  ('vip44', 'Lôi Thần Giáng Thế', 740000000000, 144, 44),
  ('vip45', 'Phong Vân Tế Hội', 762500000000, 145, 45),
  ('vip46', 'Hỏa Phượng Liêu Nguyên', 785000000000, 146, 46),
  ('vip47', 'Thủy Long Ngâm', 807500000000, 147, 47),
  ('vip48', 'Thái Sơn Bất Động', 830000000000, 148, 48),
  ('vip49', 'Tứ Hải Thăng Bình', 852500000000, 149, 49),
  ('vip50', 'Bách Hoa Tề Phóng', 875000000000, 150, 50),
  ('vip51', 'Xuân Mãn Càn Khôn', 897500000000, 151, 51),
  ('vip52', 'Hạ Nhật Hồng Liên', 920000000000, 152, 52),
  ('vip53', 'Thu Nguyệt Thanh Phong', 942500000000, 153, 53),
  ('vip54', 'Đông Tuyết Hàn Mai', 965000000000, 154, 54),
  ('vip55', 'Đức Trọng Như Sơn', 987500000000, 155, 55),
  ('vip56', 'Nhân Tâm Quảng Đại', 1010000000000, 156, 56),
  ('vip57', 'Nghĩa Bạc Vân Thiên', 1032500000000, 157, 57),
  ('vip58', 'Lễ Nhạc Thái Bình', 1055000000000, 158, 58),
  ('vip59', 'Trí Tuệ Quang Minh', 1077500000000, 159, 59),
  ('vip60', 'Tín Nghĩa Kim Lan', 1100000000000, 160, 60),
  ('vip61', 'Trung Can Nghĩa Đảm', 1122500000000, 161, 61),
  ('vip62', 'Hiếu Đạo Thiên Thu', 1145000000000, 162, 62),
  ('vip63', 'An Khang Thịnh Vượng', 1167500000000, 163, 63),
  ('vip64', 'Khang Ninh Vạn Đại', 1190000000000, 164, 64),
  ('vip65', 'Lạc Dương Hoa Hội', 1212500000000, 165, 65),
  ('vip66', 'Hòa Khí Sinh Tài', 1235000000000, 166, 66),
  ('vip67', 'Thiên Hạ Thái Bình', 1257500000000, 167, 67),
  ('vip68', 'Tam Dương Khai Thái', 1280000000000, 168, 68),
  ('vip69', 'Hưng Long Đại Phát', 1302500000000, 169, 69),
  ('vip70', 'Vượng Khí Đông Lai', 1325000000000, 170, 70),
  ('vip71', 'Long Hưng Vĩnh Thịnh', 1347500000000, 171, 71),
  ('vip72', 'Xương Thịnh Nghìn Năm', 1370000000000, 172, 72),
  ('vip73', 'Thịnh Thế Hoa Niên', 1392500000000, 173, 73),
  ('vip74', 'Vinh Hoa Phú Quý', 1415000000000, 174, 74),
  ('vip75', 'Hoa Hạ Cẩm Tú', 1437500000000, 175, 75),
  ('vip76', 'Quý Nhân Phù Trợ', 1460000000000, 176, 76),
  ('vip77', 'Phú Giáp Thiên Hạ', 1482500000000, 177, 77),
  ('vip78', 'Hào Kiệt Anh Hùng', 1505000000000, 178, 78),
  ('vip79', 'Hùng Bá Thiên Hạ', 1527500000000, 179, 79),
  ('vip80', 'Uy Chấn Bát Phương', 1550000000000, 180, 80),
  ('vip81', 'Võ Thánh Quan Đao', 1572500000000, 181, 81),
  ('vip82', 'Quang Huy Vạn Trượng', 1595000000000, 182, 82),
  ('vip83', 'Minh Châu Dạ Quang', 1617500000000, 183, 83),
  ('vip84', 'Huy Hoàng Cung Điện', 1640000000000, 184, 84),
  ('vip85', 'Diệu Nhật Kim Quang', 1662500000000, 185, 85),
  ('vip86', 'Linh Thú Hộ Mệnh', 1685000000000, 186, 86),
  ('vip87', 'Thần Long Bái Vĩ', 1707500000000, 187, 87),
  ('vip88', 'Thiền Tâm Bồ Đề', 1730000000000, 188, 88),
  ('vip89', 'Đạo Pháp Tự Nhiên', 1752500000000, 189, 89),
  ('vip90', 'Tâm Đầu Ý Hợp', 1775000000000, 190, 90),
  ('vip91', 'Mộng Hoa Tiên Cảnh', 1797500000000, 191, 91),
  ('vip92', 'Thiên Duyên Tiền Định', 1820000000000, 192, 92),
  ('vip93', 'Ái Tình Vĩnh Cửu', 1842500000000, 193, 93),
  ('vip94', 'Mỹ Nhân Như Họa', 1865000000000, 194, 94),
  ('vip95', 'Lệ Thủy Kim Sơn', 1887500000000, 195, 95),
  ('vip96', 'Vũ Trụ Hồng Hoang', 1910000000000, 196, 96),
  ('vip97', 'Thái Cực Lưỡng Nghi', 1932500000000, 197, 97),
  ('vip98', 'Vô Cực Càn Khôn', 1955000000000, 198, 98),
  ('vip99', 'Vạn Thế Bất Diệt', 1977500000000, 199, 99),
  ('vip100', 'Chí Tôn Vô Thượng', 2000000000000, 200, 100)
on conflict (k) do update set name = excluded.name, price = excluded.price, sort = excluded.sort, vip = excluded.vip;

create or replace function mg.charm_lv(p bigint) returns int language sql immutable set search_path = '' as $$
  select count(*)::int from unnest(array[200000000, 250000000, 300000000, 370000000, 460000000, 570000000, 700000000, 870000000, 1100000000, 1300000000, 1600000000, 2000000000, 2500000000, 3000000000, 3700000000, 4600000000, 5700000000, 7000000000, 8700000000, 11000000000, 13000000000, 16000000000, 20000000000, 25000000000, 30000000000, 37000000000, 46000000000, 57000000000, 70000000000, 87000000000, 110000000000, 130000000000, 160000000000, 200000000000, 250000000000, 300000000000, 370000000000, 460000000000, 570000000000, 700000000000, 870000000000, 1100000000000, 1300000000000, 1600000000000, 2000000000000, 2500000000000, 3000000000000, 3700000000000, 4600000000000, 5700000000000, 7000000000000, 8700000000000, 11000000000000, 13000000000000, 16000000000000, 20000000000000, 25000000000000, 30000000000000, 37000000000000, 46000000000000, 57000000000000, 70000000000000, 87000000000000, 110000000000000, 130000000000000, 160000000000000, 200000000000000, 250000000000000, 300000000000000, 370000000000000, 460000000000000, 570000000000000, 700000000000000, 870000000000000, 1100000000000000, 1300000000000000, 1600000000000000, 2000000000000000, 2500000000000000, 3000000000000000, 3700000000000000, 4600000000000000, 5700000000000000, 7000000000000000, 8700000000000000, 11000000000000000, 13000000000000000, 16000000000000000, 20000000000000000, 25000000000000000, 30000000000000000, 37000000000000000, 46000000000000000, 57000000000000000, 70000000000000000, 87000000000000000, 110000000000000000, 130000000000000000, 160000000000000000, 200000000000000000]::bigint[]) t where p >= t
$$;
create or replace function mg.style_ok(code int, kind text, clv int, vlv int) returns boolean language sql immutable set search_path = '' as $$
  select code = 0 or (case kind
    when 'frame' then code in (4, 6, 8, 10, 102, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 130, 140, 150, 160, 170, 180, 190, 200)
    when 'bubble' then code in (2, 5, 7, 9, 102, 103, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 130, 140, 150, 160, 170, 180, 190, 200)
    else code in (6, 8, 10, 101, 130, 140, 150, 160, 170, 180, 190, 200) end)
    and (case when code >= 100 then vlv >= code - 100 else clv >= code * 10 - 9 end)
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
  if x.user_id is null or x.seen_at < now() - interval '2 minutes' then perform mg.room_msg(p_room, null, '', 'system', me.display_name || ' vào phòng.', case when mg.charm_lv(mg.charm_pts(me.id)) >= 90 or mg.vip_lv(me.id) >= 30 then jsonb_build_object('enter', me.id, 'lv', mg.charm_lv(mg.charm_pts(me.id)), 'vip', mg.vip_lv(me.id)) end); end if;
  return public.room_poll(p_room, 0);
end $$;


create or replace function public.gift_guard(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(z order by z.pts desc, z.last desc), '[]') from (
    select g.from_id as uid, p.display_name as name, sum(coalesce(g.charm, floor(g.paid * 0.2)))::bigint as pts, sum(g.paid)::bigint as xu,
      sum(g.qty)::int as n, max(extract(epoch from g.created_at)) as last, mg.style_json(g.from_id) as style
    from public.xu_gifts g join public.profiles p on p.id = g.from_id
    where g.to_id = p_uid and g.from_id <> p_uid and g.item is not null
    group by g.from_id, p.display_name order by 3 desc limit 30) z
$$;
revoke all on function public.gift_guard(uuid) from public, anon;
grant execute on function public.gift_guard(uuid) to authenticated;
revoke all on all functions in schema mg from public, anon, authenticated;
