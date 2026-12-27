-- 0032: Điểm quyến rũ (người nhận quà được 20% giá quà, tự tặng cũng tính), 10 cấp huy hiệu, viền avatar, khung chat,
-- nền phòng độc quyền, hiệu ứng vào phòng (cấp 9+). Thêm 50 món quà 12 triệu – 2 tỷ. Quà càng đắt, tỉ lệ nổ to càng thấp.

insert into mg.gift_items (k, name, price, sort) values
  ('thuyenrong', 'Thuyền rồng', 12000000, 51),
  ('denkeoquan', 'Đèn kéo quân', 15000000, 52),
  ('trongdong', 'Trống đồng', 18000000, 53),
  ('dantranh', 'Đàn tranh vàng', 20000000, 54),
  ('kieuhoa', 'Kiệu hoa', 25000000, 55),
  ('khinhkhicau', 'Khinh khí cầu', 30000000, 56),
  ('xeco', 'Xe cổ', 35000000, 57),
  ('moto', 'Mô tô phân khối lớn', 40000000, 58),
  ('ngua_o', 'Ngựa ô', 45000000, 59),
  ('voichien', 'Voi chiến', 50000000, 60),
  ('hotrang', 'Hổ trắng', 60000000, 61),
  ('caytien', 'Cây tiền', 70000000, 62),
  ('thacvang', 'Thác vàng', 80000000, 63),
  ('senvang', 'Hoa sen vàng', 90000000, 64),
  ('longbao', 'Long bào', 100000000, 65),
  ('anngoc', 'Ấn ngọc', 120000000, 66),
  ('kiemthan', 'Kiếm thần', 150000000, 67),
  ('ngaivang', 'Ngai vàng', 180000000, 68),
  ('tauhoa', 'Tàu hoả tốc hành', 200000000, 69),
  ('tructhang', 'Trực thăng', 250000000, 70),
  ('taungam', 'Tàu ngầm', 300000000, 71),
  ('bietthu', 'Biệt thự', 350000000, 72),
  ('toathap', 'Toà tháp', 400000000, 73),
  ('daorieng', 'Đảo riêng', 450000000, 74),
  ('nuivang', 'Núi vàng', 500000000, 75),
  ('mokimcuong', 'Mỏ kim cương', 550000000, 76),
  ('cauvong', 'Cầu vồng', 600000000, 77),
  ('saobang', 'Sao băng', 650000000, 78),
  ('phuonglua', 'Phượng hoàng lửa', 700000000, 79),
  ('rongbang', 'Rồng băng', 750000000, 80),
  ('ronglua', 'Rồng lửa', 800000000, 81),
  ('longcung', 'Long cung', 850000000, 82),
  ('cungdienbang', 'Cung điện băng', 900000000, 83),
  ('thanden', 'Thần đèn', 950000000, 84),
  ('phithuyen', 'Phi thuyền', 1000000000, 85),
  ('tramvutru', 'Trạm vũ trụ', 1050000000, 86),
  ('mattroi', 'Mặt trời', 1100000000, 87),
  ('saochoi', 'Sao chổi', 1200000000, 88),
  ('lockimcuong', 'Lốc kim cương', 1300000000, 89),
  ('banhxe', 'Bánh xe vận mệnh', 1400000000, 90),
  ('thienthach', 'Thiên thạch vàng', 1500000000, 91),
  ('rongchindau', 'Rồng chín đầu', 1600000000, 92),
  ('hoangthanh', 'Hoàng thành', 1700000000, 93),
  ('thienha', 'Thiên hà', 1750000000, 94),
  ('kimtuthap', 'Kim tự tháp', 1800000000, 95),
  ('tinhvan', 'Tinh vân', 1850000000, 96),
  ('thanlong', 'Thần long', 1900000000, 97),
  ('nganha', 'Ngân hà', 1950000000, 98),
  ('thiencung', 'Thiên cung', 2000000000, 99),
  ('vutru', 'Vũ trụ', 2000000000, 100)
on conflict (k) do update set name = excluded.name, price = excluded.price, sort = excluded.sort;

create table if not exists mg.charm (user_id uuid primary key references auth.users (id) on delete cascade, points bigint not null default 0);
create table if not exists public.user_style (user_id uuid primary key references auth.users (id) on delete cascade, frame int not null default 0, bubble int not null default 0, bg int not null default 0);
alter table public.user_style enable row level security;
alter table mg.charm enable row level security;
alter table public.xu_gifts add column if not exists charm bigint;

-- Điểm cũ: cộng cho các quà đã nhận trước đây (một lần).
insert into mg.charm (user_id, points)
select to_id, sum(floor(paid * 0.2))::bigint from public.xu_gifts where item is not null and paid is not null and charm is null group by to_id
on conflict (user_id) do update set points = mg.charm.points + excluded.points;
update public.xu_gifts set charm = floor(paid * 0.2)::bigint where item is not null and paid is not null and charm is null;

create or replace function mg.charm_pts(u uuid) returns bigint language sql stable set search_path = '' as $$
  select coalesce((select points from mg.charm where user_id = u), 0)
$$;
create or replace function mg.charm_lv(p bigint) returns int language sql immutable set search_path = '' as $$
  select count(*)::int from unnest(array[2000, 20000, 100000, 500000, 2000000, 10000000, 50000000, 200000000, 1000000000, 5000000000]::bigint[]) t where p >= t
$$;
-- Đồ đang đeo (chỉ tính món đã mở theo cấp hiện tại).
create or replace function mg.style_json(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('pts', mg.charm_pts(u), 'lv', mg.charm_lv(mg.charm_pts(u)),
    'frame', case when coalesce(s.frame, 0) <= mg.charm_lv(mg.charm_pts(u)) then coalesce(s.frame, 0) else 0 end,
    'bubble', case when coalesce(s.bubble, 0) <= mg.charm_lv(mg.charm_pts(u)) then coalesce(s.bubble, 0) else 0 end,
    'bg', case when coalesce(s.bg, 0) <= mg.charm_lv(mg.charm_pts(u)) then coalesce(s.bg, 0) else 0 end)
  from (select 1) x left join public.user_style s on s.user_id = u
$$;

-- Tỉ lệ nổ: mỗi món một tỉ lệ riêng 1..500% không trùng; k càng lớn thì nổ to càng hiếm (quà càng đắt k càng lớn).
drop function if exists mg.gift_pcts(int);
create or replace function mg.gift_pcts(n int, k int default 1) returns int[] language plpgsql volatile set search_path = '' as $$
declare z0 double precision; z double precision; x double precision; p int; d int; used boolean[] := array_fill(false, array[500]); out int[] := array[]::int[];
begin
  z0 := sqrt(-2 * ln(greatest(mg.rand(), 1e-12))) * cos(2 * pi() * mg.rand());
  for i in 1..n loop
    z := sqrt(0.55) * z0 + sqrt(0.45) * sqrt(-2 * ln(greatest(mg.rand(), 1e-12))) * cos(2 * pi() * mg.rand());
    x := power(1 / (1 + exp(-1.702 * z)), greatest(k, 1));
    p := least(500, greatest(1, 1 + floor(x * 499)::int));
    d := 0;
    while used[p] loop
      d := d + 1;
      if p + d <= 500 and not used[p + d] then p := p + d; exit; end if;
      if p - d >= 1 and not used[p - d] then p := p - d; exit; end if;
    end loop;
    used[p] := true; out := out || p;
  end loop;
  return out;
end $$;
create or replace function mg.gift_k(price bigint) returns int language sql immutable set search_path = '' as $$
  select case when price >= 1000000000 then 5 when price >= 100000000 then 3 when price >= 12000000 then 2 else 1 end
$$;

create or replace function mg.gift_luck(p_id uuid, u uuid, p_to uuid, p_item text, p_qty int, p_room uuid) returns jsonb language plpgsql set search_path = '' as $$
declare price bigint := mg.gift_price(p_item); paid bigint; got bigint := 0; ps int[]; bal bigint; g public.xu_gifts; dn text; ch bigint;
begin
  select * into g from public.xu_gifts where id = p_id;
  if found then
    if g.from_id <> u then raise exception 'BAD_GIFT'; end if;
    return jsonb_build_object('xu', (select xu from public.wallets where user_id = u), 'paid', g.paid, 'amount', g.amount, 'pct', g.pct, 'pcts', to_jsonb(g.pcts), 'item', g.item, 'qty', g.qty,
      'to', (select display_name from public.profiles where id = g.to_id), 'self', g.to_id = u, 'charm', g.charm);
  end if;
  if price is null then raise exception 'BAD_ITEM'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 99 then raise exception 'BAD_QTY'; end if;
  select display_name into dn from public.profiles where id = p_to;
  if dn is null then raise exception 'GIFT_NO_USER'; end if;
  paid := price * p_qty; ch := floor(paid * 0.2)::bigint;
  ps := mg.gift_pcts(p_qty, mg.gift_k(price));
  select sum(greatest(1, floor(price::numeric * x / 100)))::bigint into got from unnest(ps) x;
  if u = p_to then perform mg.wallet_lock(u);
  elsif u < p_to then perform mg.wallet_lock(u); perform mg.wallet_lock(p_to); else perform mg.wallet_lock(p_to); perform mg.wallet_lock(u); end if;
  if exists (select 1 from public.xu_gifts where id = p_id) then raise exception 'BAD_GIFT'; end if;
  perform mg.credit(u, -paid, 'gift_out', 'gift:' || p_id);
  bal := mg.credit(p_to, got, 'gift_in', 'gift-in:' || p_id);
  if u <> p_to then bal := (select xu from public.wallets where user_id = u); end if;
  insert into mg.charm (user_id, points) values (p_to, ch) on conflict (user_id) do update set points = mg.charm.points + excluded.points;
  insert into public.xu_gifts (id, from_id, to_id, amount, item, qty, paid, pct, pcts, room_id, seen, charm)
  values (p_id, u, p_to, got, p_item, p_qty, paid, round(got * 100.0 / paid)::int, ps, p_room, p_room is not null or u = p_to, ch);
  return jsonb_build_object('xu', bal, 'to', dn, 'paid', paid, 'amount', got, 'pct', round(got * 100.0 / paid)::int, 'pcts', to_jsonb(ps), 'item', p_item, 'qty', p_qty, 'self', u = p_to, 'charm', ch);
end $$;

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
  if x.user_id is null or x.seen_at < now() - interval '2 minutes' then perform mg.room_msg(p_room, null, '', 'system', me.display_name || ' vào phòng.', case when mg.charm_lv(mg.charm_pts(me.id)) >= 9 then jsonb_build_object('enter', me.id, 'lv', mg.charm_lv(mg.charm_pts(me.id))) end); end if;
  return public.room_poll(p_room, 0);
end $$;


create or replace function public.room_poll(p_room uuid, p_after bigint default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); r public.user_rooms; x public.room_people;
begin
  select * into r from public.user_rooms where id = p_room;
  if not found then raise exception 'ROOM_NONE'; end if;
  select * into x from public.room_people where room_id = p_room and user_id = u;
  if x.kicked_at is not null and r.owner <> u then return jsonb_build_object('kicked', true, 'banned', x.banned); end if;
  if not mg.room_access(p_room, u) or x.user_id is null then return jsonb_build_object('need_join', true, 'locked', r.pw_hash is not null, 'banned', coalesce(x.banned, false)); end if;
  update public.room_people set seen_at = now() where room_id = p_room and user_id = u;
  -- Ai rời phòng quá 25 giây thì tự xuống ghế.
  delete from public.room_seats s where s.room_id = p_room and s.seat > 0 and not exists (select 1 from public.room_people y where y.room_id = p_room and y.user_id = s.user_id and y.seen_at > now() - interval '25 seconds');
  return jsonb_build_object(
    'room', jsonb_build_object('id', r.id, 'name', r.name, 'notice', r.notice, 'color', r.color, 'owner', r.owner, 'locked', r.pw_hash is not null,
      'locked_seats', to_jsonb(r.locked_seats), 'owner_name', (select display_name from public.profiles where id = r.owner),
      'bg', coalesce((select s.bg from public.user_style s where s.user_id = r.owner and mg.charm_lv(mg.charm_pts(r.owner)) >= s.bg), 0)),
    'me', jsonb_build_object('uid', u, 'owner', r.owner = u, 'muted', coalesce(x.muted, false)),
    'chan', r.chan_key,
    'seats', (select coalesce(jsonb_agg(jsonb_build_object('seat', s.seat, 'uid', s.user_id, 'name', p.display_name, 'mic', s.mic) order by s.seat), '[]')
       from public.room_seats s join public.profiles p on p.id = s.user_id where s.room_id = p_room),
    'people', (select coalesce(jsonb_agg(jsonb_build_object('uid', y.user_id, 'name', y.name, 'muted', y.muted) order by y.seen_at desc), '[]')
       from public.room_people y where y.room_id = p_room and y.seen_at > now() - interval '25 seconds' and y.kicked_at is null and not y.banned),
    'banned', case when r.owner = u then (select coalesce(jsonb_agg(jsonb_build_object('uid', y.user_id, 'name', y.name)), '[]') from public.room_people y where y.room_id = p_room and y.banned) end,
    'styles', (select coalesce(jsonb_object_agg(z.uid, mg.style_json(z.uid)), '{}') from (
       select y.user_id as uid from public.room_people y where y.room_id = p_room and y.seen_at > now() - interval '25 seconds'
       union select s.user_id from public.room_seats s where s.room_id = p_room
       union select distinct m.user_id from (select user_id from public.room_messages where room_id = p_room and id > coalesce(p_after, 0) and user_id is not null order by id desc limit 200) m) z),
    'messages', (select coalesce(jsonb_agg(z order by z.id), '[]') from (
       select id, user_id as uid, name, kind, body, meta, extract(epoch from created_at) as t from public.room_messages
        where room_id = p_room and id > coalesce(p_after, 0) order by id desc limit case when coalesce(p_after, 0) = 0 then 80 else 200 end) z));
end $$;


create or replace function public.profile_get(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('uid', p.id, 'name', p.display_name, 'code', p.code, 'since', extract(epoch from p.created_at),
    'friends', (select count(*) from public.friend_links f where (f.lo = p.id or f.hi = p.id) and f.status = 'accepted'),
    'gifts_in', (select coalesce(sum(amount), 0) from public.xu_gifts g where g.to_id = p.id),
    'wagered', (select coalesce(w.wagered, 0) from public.wallets w where w.user_id = p.id),
    'style', mg.style_json(p.id),
    'room', (select jsonb_build_object('id', r.id, 'name', r.name, 'color', r.color, 'notice', r.notice, 'locked', r.pw_hash is not null,
        'online', (select count(*) from public.room_people x where x.room_id = r.id and x.seen_at > now() - interval '25 seconds'))
      from public.user_rooms r where r.owner = p.id))
  from public.profiles p where p.id = p_uid
$$;

-- Chọn đồ đeo trong Tủ đồ: viền avatar, khung chat, nền phòng (giá trị là cấp mở khoá, 0 là mặc định).
create or replace function public.style_set(p_frame int, p_bubble int, p_bg int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); lv int := mg.charm_lv(mg.charm_pts(me.id));
begin
  if p_frame not in (0, 4, 6, 8, 10) or p_bubble not in (0, 2, 5, 7, 9) or p_bg not in (0, 6, 8, 10) then raise exception 'STYLE_BAD'; end if;
  if greatest(p_frame, p_bubble, p_bg) > lv then raise exception 'STYLE_LOCKED'; end if;
  insert into public.user_style (user_id, frame, bubble, bg) values (me.id, p_frame, p_bubble, p_bg)
  on conflict (user_id) do update set frame = excluded.frame, bubble = excluded.bubble, bg = excluded.bg;
  return mg.style_json(me.id);
end $$;

-- Cấp và viền của nhiều người cùng lúc (cho Top, danh sách bạn bè).
create or replace function public.charm_of(p_uids uuid[]) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(u, mg.style_json(u)), '{}') from (select distinct unnest(p_uids[1:100]) as u) z
$$;

revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.style_set(int, int, int), public.charm_of(uuid[]) from public, anon;
grant execute on function public.style_set(int, int, int), public.charm_of(uuid[]) to authenticated;
