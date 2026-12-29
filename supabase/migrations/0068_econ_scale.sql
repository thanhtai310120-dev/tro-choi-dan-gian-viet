-- Hạ giá quà, giá VIP, mốc cấp quyến rũ và mốc cấp phòng cho hợp với mức xu hiện tại (cược 5K–50K, tân thủ 1M).
-- Mọi con số đổi theo cùng một đường cong mg.px(x) = 1000·(x/10.000)^0,62 làm tròn đẹp: món rẻ giảm ~10 lần, món đắt giảm ~50.000 lần.
-- Điểm quyến rũ và điểm phòng đang có quy đổi cùng đường cong nên cấp của mọi người giữ nguyên. VIP đã mua và lịch sử tặng quà giữ nguyên.
-- Chạy lại không đổi gì (có dấu mg.econ_done).
set lock_timeout = '40s';

create or replace function mg.sq(x double precision) returns double precision language sql immutable set search_path = '' as $$
  select case when x <= 0 then 0 else 1000 * power(x / 10000, 0.62) end
$$;
-- Làm tròn đẹp: dưới 1 triệu giữ 2 chữ số đầu, từ 1 triệu giữ 4 chữ số đầu (cùng công thức với src/lib/econ.ts).
create or replace function mg.px(x double precision) returns bigint language sql immutable set search_path = '' as $$
  select case when x <= 0 then 0 else (select (floor(y / d + 0.5) * d)::bigint from (
    select y, power(10::double precision, floor(log(y)) - case when y < 1000000 then 1 else 3 end) d from (select mg.sq(x) y) a) b) end
$$;

create table if not exists mg.econ_done (id int primary key, at timestamptz not null default now());
alter table mg.econ_done enable row level security;

do $do$
declare d text; arr text; rarr text;
begin
  if exists (select 1 from mg.econ_done where id = 1) then return; end if;

  -- Lưu số cũ để khôi phục nếu cần.
  create table if not exists mg.econ_bak (kind text not null, id text not null, v bigint, primary key (kind, id));
  alter table mg.econ_bak enable row level security;
  insert into mg.econ_bak select 'gift', k, price from mg.gift_items on conflict do nothing;
  insert into mg.econ_bak select 'charm', user_id::text, points from mg.charm on conflict do nothing;
  insert into mg.econ_bak select 'room', id::text, charm from public.user_rooms on conflict do nothing;
  insert into mg.econ_bak select 'xu_gift', id::text, charm from public.xu_gifts where charm is not null on conflict do nothing;

  -- Giá quà (cả quà VIP và Sao Tân Binh).
  update mg.gift_items set price = mg.px(price);

  -- Giá VIP: giữ công thức cũ làm gốc rồi đổi qua đường cong.
  alter function mg.vip_price(int) rename to vip_price_old;
  create function mg.vip_price(n int) returns bigint language sql immutable set search_path = '' as $f$ select mg.px(mg.vip_price_old(n)) $f$;

  -- Mốc cấp quyến rũ: lấy dãy mốc cũ đang chạy, đổi từng mốc (không làm tròn đẹp, để khớp đúng với điểm đã quy đổi).
  d := pg_get_functiondef('mg.charm_lv(bigint)'::regprocedure);
  arr := substring(d from 'array\[([0-9, ]+)\]');
  if arr is null then raise exception 'charm_lv: không đọc được mốc'; end if;
  select string_agg(floor(mg.sq(t::double precision))::bigint::text, ', ' order by ord) into arr from unnest(string_to_array(replace(arr, ' ', ''), ',')::bigint[]) with ordinality u(t, ord);
  execute format('create or replace function mg.charm_lv(p bigint) returns int language sql immutable set search_path = '''' as $f$ select count(*)::int from unnest(array[%s]::bigint[]) t where p >= t $f$', arr);

  -- Mốc cấp phòng 1–1000 (cũ: cấp 1 từ 2 tỷ, tới cấp 10 thêm 50 tỷ/cấp, tới cấp 100 thêm 500 tỷ/cấp, sau đó thêm 10.000 tỷ/cấp).
  select string_agg(floor(mg.sq(case when lv <= 10 then 2e9 + (lv - 1) * 50e9 when lv <= 100 then 452e9 + (lv - 10) * 500e9 else 45452e9 + (lv - 100) * 10000e9 end))::bigint::text, ', ' order by lv)
    into rarr from generate_series(1, 1000) lv;
  execute format('create or replace function mg.room_lv(p bigint) returns int language sql immutable set search_path = '''' as $f$ select count(*)::int from unnest(array[%s]::bigint[]) t where coalesce(p, 0) >= t $f$', rarr);

  -- Độ hiếm nổ quà theo giá: giữ nguyên mốc cũ sau khi đổi giá.
  execute format('create or replace function mg.gift_k(price bigint) returns int language sql immutable set search_path = '''' as $f$ select case when price >= %s then 3 when price >= %s then 2 when price >= %s then 1 else 0 end $f$',
    mg.px(1e9), mg.px(1e8), mg.px(12e6));

  -- Điểm đang có: quy đổi cùng đường cong để cấp giữ nguyên.
  update mg.charm set points = floor(mg.sq(points))::bigint where points > 0;
  update public.user_rooms set charm = floor(mg.sq(charm))::bigint where charm > 0;
  update public.xu_gifts set charm = floor(mg.sq(charm))::bigint where charm > 0;

  insert into mg.econ_done (id) values (1);
end $do$;
