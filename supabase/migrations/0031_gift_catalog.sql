-- 0031: 50 món quà (10.000–10.000.000 xu). Tặng nhiều món thì mỗi món nổ một tỉ lệ riêng (1–500%, không trùng nhau),
-- cùng chung một "vận may" của lần tặng: hên thì đa số món nổ cao, xui thì đa số nổ thấp. Được tự tặng cho mình. Tường quà trên trang cá nhân.

create table if not exists mg.gift_items (k text primary key, name text not null, price bigint not null check (price > 0), sort int not null);
delete from mg.gift_items;
insert into mg.gift_items (k, name, price, sort) values
  ('mai', 'Hoa mai', 10000, 1),
  ('keo', 'Kẹo dừa', 10000, 2),
  ('tim', 'Trái tim', 10000, 3),
  ('trasua', 'Trà sữa', 20000, 4),
  ('caphe', 'Cà phê sữa đá', 20000, 5),
  ('hong', 'Hoa hồng', 20000, 6),
  ('banhmi', 'Bánh mì', 30000, 7),
  ('duahau', 'Dưa hấu', 30000, 8),
  ('xoai', 'Xoài cát', 30000, 9),
  ('denlong', 'Đèn lồng', 40000, 10),
  ('nonla', 'Nón lá', 40000, 11),
  ('banh', 'Bánh chưng', 50000, 12),
  ('pho', 'Tô phở', 50000, 13),
  ('dao', 'Hoa đào', 50000, 14),
  ('quat', 'Quạt giấy', 60000, 15),
  ('kem', 'Kem ốc quế', 70000, 16),
  ('bongbay', 'Bóng bay', 80000, 17),
  ('gau', 'Gấu bông', 100000, 18),
  ('lixi', 'Bao lì xì', 100000, 19),
  ('banhkem', 'Bánh kem', 150000, 20),
  ('bohoa', 'Bó hoa', 200000, 21),
  ('meo', 'Mèo thần tài', 200000, 22),
  ('vang', 'Ly vang đỏ', 250000, 23),
  ('dan', 'Đàn guitar', 300000, 24),
  ('mic', 'Micro vàng', 300000, 25),
  ('kinh', 'Kính râm', 350000, 26),
  ('xedap', 'Xe đạp', 400000, 27),
  ('phao', 'Pháo hoa', 500000, 28),
  ('vong', 'Vòng ngọc', 500000, 29),
  ('nhan', 'Nhẫn kim cương', 600000, 30),
  ('dongho', 'Đồng hồ', 700000, 31),
  ('vali', 'Vali du lịch', 800000, 32),
  ('xemay', 'Xe máy', 1000000, 33),
  ('dt', 'Điện thoại', 1000000, 34),
  ('vuongmien', 'Vương miện', 1500000, 35),
  ('rong', 'Rồng vàng', 2000000, 36),
  ('kimcuong', 'Kim cương', 2000000, 37),
  ('ruong', 'Rương vàng', 2500000, 38),
  ('ngua', 'Ngựa phi', 3000000, 39),
  ('thiennga', 'Thiên nga', 3000000, 40),
  ('sieuxe', 'Siêu xe', 4000000, 41),
  ('khongtuoc', 'Khổng tước', 4000000, 42),
  ('duthuyen', 'Du thuyền', 5000000, 43),
  ('maybay', 'Máy bay riêng', 6000000, 44),
  ('laudai', 'Lâu đài', 7000000, 45),
  ('tenlua', 'Tên lửa', 8000000, 46),
  ('trang', 'Cung trăng', 8000000, 47),
  ('kylan', 'Kỳ lân', 9000000, 48),
  ('hanhtinh', 'Hành tinh', 10000000, 49),
  ('thantai', 'Hũ thần tài', 10000000, 50);

create or replace function mg.gift_price(p_item text) returns bigint language sql stable set search_path = '' as $$
  select price from mg.gift_items where k = p_item
$$;

alter table public.xu_gifts add column if not exists pcts int[];

-- n tỉ lệ nổ khác nhau trong 1..500. Mỗi món đều phân bố đều 1..500, nhưng các món trong cùng lần tặng có tương quan
-- (vận may chung, hệ số 0,55): cả lần tặng có thể nổ cao hết hoặc thấp hết.
create or replace function mg.gift_pcts(n int) returns int[] language plpgsql volatile set search_path = '' as $$
declare z0 double precision; z double precision; x double precision; p int; d int; used boolean[] := array_fill(false, array[500]); out int[] := array[]::int[];
begin
  z0 := sqrt(-2 * ln(greatest(mg.rand(), 1e-12))) * cos(2 * pi() * mg.rand());
  for i in 1..n loop
    z := sqrt(0.55) * z0 + sqrt(0.45) * sqrt(-2 * ln(greatest(mg.rand(), 1e-12))) * cos(2 * pi() * mg.rand());
    x := 1 / (1 + exp(-1.702 * z));
    p := least(500, greatest(1, 1 + floor(x * 500)::int));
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

create or replace function mg.gift_luck(p_id uuid, u uuid, p_to uuid, p_item text, p_qty int, p_room uuid) returns jsonb language plpgsql set search_path = '' as $$
declare price bigint := mg.gift_price(p_item); paid bigint; got bigint := 0; ps int[]; bal bigint; g public.xu_gifts; dn text;
begin
  select * into g from public.xu_gifts where id = p_id;
  if found then
    if g.from_id <> u then raise exception 'BAD_GIFT'; end if;
    return jsonb_build_object('xu', (select xu from public.wallets where user_id = u), 'paid', g.paid, 'amount', g.amount, 'pct', g.pct, 'pcts', to_jsonb(g.pcts), 'item', g.item, 'qty', g.qty,
      'to', (select display_name from public.profiles where id = g.to_id), 'self', g.to_id = u);
  end if;
  if price is null then raise exception 'BAD_ITEM'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 99 then raise exception 'BAD_QTY'; end if;
  select display_name into dn from public.profiles where id = p_to;
  if dn is null then raise exception 'GIFT_NO_USER'; end if;
  paid := price * p_qty;
  ps := mg.gift_pcts(p_qty);
  select sum(greatest(1, floor(price::numeric * x / 100)))::bigint into got from unnest(ps) x;
  if u = p_to then perform mg.wallet_lock(u);
  elsif u < p_to then perform mg.wallet_lock(u); perform mg.wallet_lock(p_to); else perform mg.wallet_lock(p_to); perform mg.wallet_lock(u); end if;
  if exists (select 1 from public.xu_gifts where id = p_id) then raise exception 'BAD_GIFT'; end if;
  perform mg.credit(u, -paid, 'gift_out', 'gift:' || p_id);
  bal := mg.credit(p_to, got, 'gift_in', 'gift-in:' || p_id);
  if u <> p_to then bal := (select xu from public.wallets where user_id = u); end if;
  insert into public.xu_gifts (id, from_id, to_id, amount, item, qty, paid, pct, pcts, room_id, seen)
  values (p_id, u, p_to, got, p_item, p_qty, paid, round(got * 100.0 / paid)::int, ps, p_room, p_room is not null or u = p_to);
  return jsonb_build_object('xu', bal, 'to', dn, 'paid', paid, 'amount', got, 'pct', round(got * 100.0 / paid)::int, 'pcts', to_jsonb(ps), 'item', p_item, 'qty', p_qty, 'self', u = p_to);
end $$;

create or replace function public.send_gift(p_id uuid, p_to uuid, p_item text, p_qty int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid();
begin
  if not exists (select 1 from public.profiles where id = u) then raise exception 'FRIEND_NEED_ACCOUNT'; end if;
  if p_to <> u and not exists (select 1 from public.xu_gifts where id = p_id)
     and not exists (select 1 from public.friend_links where lo = least(u, p_to) and hi = greatest(u, p_to) and status = 'accepted') then raise exception 'NOT_FRIENDS'; end if;
  return mg.gift_luck(p_id, u, p_to, p_item, p_qty, null);
end $$;

create or replace function public.room_gift(p_id uuid, p_room uuid, p_to uuid, p_item text, p_qty int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); r jsonb; it text;
begin
  if not mg.room_access(p_room, me.id) then raise exception 'ROOM_NO_ACCESS'; end if;
  if p_to <> me.id and not exists (select 1 from public.room_people where room_id = p_room and user_id = p_to and seen_at > now() - interval '25 seconds' and kicked_at is null) then raise exception 'ROOM_NOT_HERE'; end if;
  if exists (select 1 from public.xu_gifts where id = p_id) then return mg.gift_luck(p_id, me.id, p_to, p_item, p_qty, p_room); end if;
  r := mg.gift_luck(p_id, me.id, p_to, p_item, p_qty, p_room);
  select name into it from mg.gift_items where k = p_item;
  perform mg.room_msg(p_room, me.id, me.display_name, 'gift',
    me.display_name || case when p_to = me.id then ' tự tặng mình ' else ' tặng ' || (r ->> 'to') || ' ' end || p_qty || ' ' || it,
    jsonb_build_object('item', p_item, 'qty', p_qty, 'pct', (r ->> 'pct')::int, 'pcts', r -> 'pcts', 'amount', (r ->> 'amount')::bigint, 'paid', (r ->> 'paid')::bigint, 'to', p_to, 'to_name', r ->> 'to'));
  return r;
end $$;

create or replace function public.gift_inbox() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); r jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('name', p.display_name, 'amount', g.amount, 'item', g.item, 'qty', g.qty, 'pct', g.pct, 'pcts', to_jsonb(g.pcts)) order by g.created_at), '[]') into r
    from public.xu_gifts g left join public.profiles p on p.id = g.from_id where g.to_id = u and not g.seen;
  update public.xu_gifts set seen = true where to_id = u and not seen;
  return r;
end $$;

-- Tường quà: các món một người đã nhận (người khác tặng hoặc tự tặng), gộp theo món, và 40 lần nhận gần nhất.
create or replace function public.gift_wall(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'items', (select coalesce(jsonb_agg(z order by z.price desc, z.n desc), '[]') from (
       select g.item, sum(g.qty) as n, sum(g.amount) as xu, max(i.price) as price from public.xu_gifts g join mg.gift_items i on i.k = g.item
        where g.to_id = p_uid group by g.item) z),
    'units', (select coalesce(sum(qty), 0) from public.xu_gifts where to_id = p_uid and item is not null),
    'recent', (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
       select g.from_id as uid, p.display_name as name, g.item, g.qty, g.amount, g.paid, g.pcts, g.from_id = g.to_id as self,
              extract(epoch from g.created_at) as t from public.xu_gifts g left join public.profiles p on p.id = g.from_id
        where g.to_id = p_uid and g.item is not null order by g.created_at desc limit 40) z))
$$;

revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.gift_wall(uuid), public.room_gift(uuid, uuid, uuid, text, int), public.send_gift(uuid, uuid, text, int) from public, anon;
grant execute on function public.gift_wall(uuid), public.room_gift(uuid, uuid, uuid, text, int), public.send_gift(uuid, uuid, text, int) to authenticated;
