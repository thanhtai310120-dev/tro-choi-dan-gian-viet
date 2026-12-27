-- 0033: VIP 1–20 mua bằng xu (VIP1 1 tỷ, VIP2 5 tỷ, mỗi cấp thêm 5 tỷ, trả đủ giá cấp mua). Quà độc quyền VIP 4–20
-- (100 triệu – 200 tỷ, chỉ người đủ VIP tặng được). Đồ VIP: nền phòng (VIP1), viền avatar + viền khung chat (VIP2),
-- khung chat (VIP3), viền + khung chat riêng VIP 10–20. Tỉ lệ nổ quà đắt: phần lớn 50–100%, dưới 50% và trên 300% hiếm.

update mg.gift_items set name = 'Diều sáo' where k = 'khinhkhicau';
update mg.gift_items set name = 'Núi lửa thần' where k = 'rongchindau';
update mg.gift_items set name = 'Vạn tinh tú' where k = 'vutru';
alter table mg.gift_items add column if not exists vip int not null default 0;
insert into mg.gift_items (k, name, price, sort, vip) values
  ('vip4', 'Ấn Tín Kim Bài', 100000000, 104, 4),
  ('vip5', 'Bảo Hạp Thất Tinh', 2000000000, 105, 5),
  ('vip6', 'Ngự Giá Long Xa', 5000000000, 106, 6),
  ('vip7', 'Thiên Môn Khải Hoàn', 10000000000, 107, 7),
  ('vip8', 'Bảo Tháp Lưu Ly', 20000000000, 108, 8),
  ('vip9', 'Ngọc Sơn Bồng Lai', 30000000000, 109, 9),
  ('vip10', 'Kim Long Bảo Tọa', 40000000000, 110, 10),
  ('vip11', 'Ngọc Tỷ Truyền Quốc', 55000000000, 111, 11),
  ('vip12', 'Liên Hoa Bảo Đài', 70000000000, 112, 12),
  ('vip13', 'Thanh Long Giáng Thế', 85000000000, 113, 13),
  ('vip14', 'Bạch Hổ Hộ Pháp', 100000000000, 114, 14),
  ('vip15', 'Chu Tước Thiêng Hỏa', 115000000000, 115, 15),
  ('vip16', 'Huyền Vũ Trấn Hải', 130000000000, 116, 16),
  ('vip17', 'Lân Ngọc Cát Tường', 145000000000, 117, 17),
  ('vip18', 'Kim Phụng Triều Dương', 160000000000, 118, 18),
  ('vip19', 'Cửu Long Tranh Châu', 180000000000, 119, 19),
  ('vip20', 'Vạn Thọ Chí Tôn', 200000000000, 120, 20)
on conflict (k) do update set name = excluded.name, price = excluded.price, sort = excluded.sort, vip = excluded.vip;

create table if not exists mg.vip (user_id uuid primary key references auth.users (id) on delete cascade, level int not null check (level between 1 and 20), updated_at timestamptz not null default now());
alter table mg.vip enable row level security;
create or replace function mg.vip_lv(u uuid) returns int language sql stable set search_path = '' as $$
  select coalesce((select level from mg.vip where user_id = u), 0)
$$;
create or replace function mg.vip_price(n int) returns bigint language sql immutable set search_path = '' as $$
  select case when n = 1 then 1000000000::bigint else 5000000000::bigint * (n - 1) end
$$;

-- Mua VIP: chỉ mua cấp cao hơn cấp đang có, trả đủ giá cấp đó.
create or replace function public.vip_buy(p_level int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); cur int; bal bigint;
begin
  if p_level is null or p_level not between 1 and 20 then raise exception 'VIP_BAD'; end if;
  perform mg.wallet_lock(me.id);
  cur := mg.vip_lv(me.id);
  if p_level <= cur then raise exception 'VIP_HAVE'; end if;
  bal := mg.credit(me.id, -mg.vip_price(p_level), 'vip', 'vip:' || me.id || ':' || p_level);
  insert into mg.vip (user_id, level) values (me.id, p_level) on conflict (user_id) do update set level = excluded.level, updated_at = now();
  return jsonb_build_object('xu', bal, 'vip', p_level);
end $$;

-- Đồ đeo: mã < 100 mở theo cấp quyến rũ, mã 100 + n mở khi có VIP n.
create or replace function mg.style_ok(code int, kind text, clv int, vlv int) returns boolean language sql immutable set search_path = '' as $$
  select code = 0 or (case kind
    when 'frame' then code in (4, 6, 8, 10, 102, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120)
    when 'bubble' then code in (2, 5, 7, 9, 102, 103, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120)
    else code in (6, 8, 10, 101) end)
    and (case when code >= 100 then vlv >= code - 100 else clv >= code end)
$$;
create or replace function mg.style_json(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('pts', mg.charm_pts(u), 'lv', mg.charm_lv(mg.charm_pts(u)), 'vip', mg.vip_lv(u),
    'frame', case when mg.style_ok(coalesce(s.frame, 0), 'frame', mg.charm_lv(mg.charm_pts(u)), mg.vip_lv(u)) then coalesce(s.frame, 0) else 0 end,
    'bubble', case when mg.style_ok(coalesce(s.bubble, 0), 'bubble', mg.charm_lv(mg.charm_pts(u)), mg.vip_lv(u)) then coalesce(s.bubble, 0) else 0 end,
    'bg', case when mg.style_ok(coalesce(s.bg, 0), 'bg', mg.charm_lv(mg.charm_pts(u)), mg.vip_lv(u)) then coalesce(s.bg, 0) else 0 end)
  from (select 1) x left join public.user_style s on s.user_id = u
$$;
create or replace function public.style_set(p_frame int, p_bubble int, p_bg int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); clv int := mg.charm_lv(mg.charm_pts(me.id)); vlv int := mg.vip_lv(me.id);
begin
  if not (mg.style_ok(p_frame, 'frame', clv, vlv) and mg.style_ok(p_bubble, 'bubble', clv, vlv) and mg.style_ok(p_bg, 'bg', clv, vlv)) then raise exception 'STYLE_LOCKED'; end if;
  insert into public.user_style (user_id, frame, bubble, bg) values (me.id, p_frame, p_bubble, p_bg)
  on conflict (user_id) do update set frame = excluded.frame, bubble = excluded.bubble, bg = excluded.bg;
  return mg.style_json(me.id);
end $$;

-- Tỉ lệ nổ: mỗi món một tỉ lệ riêng 1..500% không trùng, các món cùng lần tặng chung vận may.
-- band 0 (quà đến 10 triệu): đều 1–500%. band 1–3 (quà đắt): chia khúc [1,50) [50,100) [100,150) [150,300) [300,500].
drop function if exists mg.gift_pcts(int);
drop function if exists mg.gift_pcts(int, int);
create or replace function mg.gift_pcts(n int, band int default 0) returns int[] language plpgsql volatile set search_path = '' as $$
declare z0 double precision; z double precision; x double precision; p int; d int; used boolean[] := array_fill(false, array[500]); out int[] := array[]::int[];
  w double precision[]; lo int[] := array[1, 50, 100, 150, 300]; hi int[] := array[50, 100, 150, 300, 501]; acc double precision; j int;
begin
  w := case band when 1 then array[.08, .42, .28, .15, .07] when 2 then array[.06, .52, .27, .11, .04] when 3 then array[.05, .60, .25, .08, .02] else null end;
  z0 := sqrt(-2 * ln(greatest(mg.rand(), 1e-12))) * cos(2 * pi() * mg.rand());
  for i in 1..n loop
    z := sqrt(0.55) * z0 + sqrt(0.45) * sqrt(-2 * ln(greatest(mg.rand(), 1e-12))) * cos(2 * pi() * mg.rand());
    x := 1 / (1 + exp(-1.702 * z));
    if w is null then p := 1 + floor(x * 500)::int;
    else
      acc := 0; j := 1;
      while j < 5 and x >= acc + w[j] loop acc := acc + w[j]; j := j + 1; end loop;
      p := lo[j] + floor(least(0.999999, greatest(0, (x - acc) / w[j])) * (hi[j] - lo[j]))::int;
    end if;
    p := least(500, greatest(1, p));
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
  select case when price >= 1000000000 then 3 when price >= 100000000 then 2 when price >= 12000000 then 1 else 0 end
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
  if coalesce((select vip from mg.gift_items where k = p_item), 0) > mg.vip_lv(u) then raise exception 'VIP_NEED'; end if;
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
      'bg', (mg.style_json(r.owner) ->> 'bg')::int),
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


revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.vip_buy(int) from public, anon;
grant execute on function public.vip_buy(int) to authenticated;
