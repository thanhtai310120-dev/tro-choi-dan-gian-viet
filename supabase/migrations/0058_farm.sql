-- Nông Trại Vui Vẻ: ruộng lưu trên máy chủ, cây lớn theo giờ thật. Mua hạt và bán nông sản bằng xu (xu chỉ để chơi vui).
create table if not exists public.farms (
  uid uuid primary key,
  exp int not null default 0,
  plots jsonb not null default '[]',
  inv jsonb not null default '{}',
  updated_at timestamptz not null default now());
alter table public.farms enable row level security;

-- Danh mục cây: giá hạt, thời gian lớn (giây), sản lượng, giá bán mỗi đơn vị, cấp mở khóa, kinh nghiệm.
create or replace function mg.farm_crops() returns jsonb language sql immutable set search_path = '' as $$
  select '{
    "ngo":   {"seed": 200,   "grow": 600,   "yield": 4, "sell": 120,  "lv": 1, "exp": 2},
    "carot": {"seed": 400,   "grow": 1800,  "yield": 5, "sell": 150,  "lv": 1, "exp": 4},
    "cachua":{"seed": 800,   "grow": 3600,  "yield": 6, "sell": 250,  "lv": 2, "exp": 6},
    "dau":   {"seed": 1500,  "grow": 7200,  "yield": 6, "sell": 450,  "lv": 3, "exp": 9},
    "dua":   {"seed": 3000,  "grow": 14400, "yield": 4, "sell": 1500, "lv": 4, "exp": 14},
    "bido":  {"seed": 6000,  "grow": 28800, "yield": 5, "sell": 2200, "lv": 6, "exp": 20},
    "hoa":   {"seed": 10000, "grow": 43200, "yield": 6, "sell": 3000, "lv": 8, "exp": 28}
  }'::jsonb
$$;
create or replace function mg.farm_lv(e int) returns int language sql immutable set search_path = '' as $$ select 1 + floor(sqrt(greatest(e, 0) / 30.0))::int $$;
create or replace function mg.farm_slots(e int) returns int language sql immutable set search_path = '' as $$ select least(12, 5 + mg.farm_lv(e)) $$;
create or replace function mg.farm_now() returns double precision language sql stable set search_path = '' as $$ select extract(epoch from now()) $$;

create or replace function mg.farm_lock(u uuid) returns public.farms language plpgsql set search_path = '' as $$
declare f public.farms;
begin
  insert into public.farms (uid, plots) values (u, (select jsonb_agg('{}'::jsonb) from generate_series(1, 12))) on conflict (uid) do nothing;
  select * into f from public.farms where uid = u for update;
  return f;
end $$;

create or replace function mg.farm_out(f public.farms, viewer uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('exp', f.exp, 'lv', mg.farm_lv(f.exp), 'slots', mg.farm_slots(f.exp), 'plots', f.plots,
    'inv', case when f.uid = viewer then f.inv else '{}'::jsonb end, 'now', mg.farm_now(),
    'name', (select display_name from public.profiles where id = f.uid), 'xu', (select xu from public.wallets where user_id = viewer))
$$;

create or replace function mg.farm_friend(a uuid, b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.friend_links where lo = least(a, b) and hi = greatest(a, b) and status = 'accepted')
$$;

create or replace function public.farm_get(p_uid uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); f public.farms;
begin
  if p_uid is null or p_uid = u then f := mg.farm_lock(u); return mg.farm_out(f, u); end if;
  if not mg.farm_friend(u, p_uid) then raise exception 'FARM_NOT_FRIEND'; end if;
  select * into f from public.farms where uid = p_uid;
  if not found then raise exception 'FARM_EMPTY'; end if;
  return mg.farm_out(f, u);
end $$;

create or replace function public.farm_plant(p_plot int, p_crop text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); f public.farms; c jsonb := mg.farm_crops() -> p_crop; p jsonb;
begin
  if c is null then raise exception 'FARM_BAD_CROP'; end if;
  f := mg.farm_lock(u);
  if p_plot < 0 or p_plot >= mg.farm_slots(f.exp) then raise exception 'FARM_LOCKED_PLOT'; end if;
  if mg.farm_lv(f.exp) < (c ->> 'lv')::int then raise exception 'FARM_LOW_LEVEL'; end if;
  p := f.plots -> p_plot;
  if p ? 'c' then raise exception 'FARM_PLOT_BUSY'; end if;
  perform mg.credit(u, -(c ->> 'seed')::bigint, 'farm_seed', 'farm:seed:' || gen_random_uuid());
  p := jsonb_build_object('c', p_crop, 'at', mg.farm_now(), 'stolen', 0, 'by', '[]'::jsonb);
  if random() < 0.4 then p := p || jsonb_build_object('iss', (array['sau', 'co', 'kho'])[1 + floor(random() * 3)::int], 'issAt', round((0.2 + random() * 0.5)::numeric, 2), 'fixed', false); end if;
  update public.farms set plots = jsonb_set(plots, array[p_plot::text], p), updated_at = now() where uid = u returning * into f;
  return mg.farm_out(f, u);
end $$;

create or replace function public.farm_fix(p_plot int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); f public.farms; p jsonb; c jsonb;
begin
  f := mg.farm_lock(u); p := f.plots -> p_plot;
  if not (p ? 'iss') or (p ->> 'fixed')::boolean then return mg.farm_out(f, u); end if;
  c := mg.farm_crops() -> (p ->> 'c');
  if mg.farm_now() < (p ->> 'at')::float8 + (p ->> 'issAt')::float8 * (c ->> 'grow')::float8 then raise exception 'FARM_NOT_YET'; end if;
  update public.farms set plots = jsonb_set(plots, array[p_plot::text, 'fixed'], 'true'), exp = exp + 1, updated_at = now() where uid = u returning * into f;
  return mg.farm_out(f, u);
end $$;

-- Thu hoạch các ô đã chín (p_plot = -1: thu hết). Sâu, cỏ, thiếu nước chưa xử lý thì mất 1/4 sản lượng.
create or replace function public.farm_harvest(p_plot int default -1) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); f public.farms; p jsonb; c jsonb; i int; q int; v_plots jsonb; v_inv jsonb; gain int := 0; got int := 0;
begin
  f := mg.farm_lock(u); v_plots := f.plots; v_inv := f.inv;
  for i in 0 .. jsonb_array_length(v_plots) - 1 loop
    if p_plot >= 0 and i <> p_plot then continue; end if;
    p := v_plots -> i;
    if not (p ? 'c') then continue; end if;
    c := mg.farm_crops() -> (p ->> 'c');
    if mg.farm_now() < (p ->> 'at')::float8 + (c ->> 'grow')::float8 then continue; end if;
    q := (c ->> 'yield')::int - (p ->> 'stolen')::int;
    if p ? 'iss' and not (p ->> 'fixed')::boolean then q := floor(q * 0.75); end if;
    q := greatest(q, 1);
    v_inv := jsonb_set(v_inv, array[p ->> 'c'], to_jsonb(coalesce((v_inv ->> (p ->> 'c'))::int, 0) + q));
    v_plots := jsonb_set(v_plots, array[i::text], '{}'::jsonb);
    gain := gain + (c ->> 'exp')::int; got := got + q;
  end loop;
  if got = 0 then raise exception 'FARM_NOTHING_RIPE'; end if;
  update public.farms set plots = v_plots, inv = v_inv, exp = exp + gain, updated_at = now() where uid = u returning * into f;
  return mg.farm_out(f, u) || jsonb_build_object('got', got, 'gainExp', gain);
end $$;

create or replace function public.farm_sell() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); f public.farms; k text; v jsonb; total bigint := 0;
begin
  f := mg.farm_lock(u);
  for k, v in select * from jsonb_each(f.inv) loop total := total + (v::text)::bigint * coalesce((mg.farm_crops() -> k ->> 'sell')::bigint, 0); end loop;
  if total <= 0 then raise exception 'FARM_NOTHING_TO_SELL'; end if;
  perform mg.credit(u, total, 'farm_sell', 'farm:sell:' || gen_random_uuid());
  update public.farms set inv = '{}', updated_at = now() where uid = u returning * into f;
  return mg.farm_out(f, u) || jsonb_build_object('sold', total);
end $$;

-- Hái trộm vườn bạn: mỗi ô chín mỗi người hái được 1 phần, tối đa 1/4 sản lượng của ô.
create or replace function public.farm_steal(p_owner uuid, p_plot int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); f public.farms; me public.farms; p jsonb; c jsonb;
begin
  if p_owner = u or not mg.farm_friend(u, p_owner) then raise exception 'FARM_NOT_FRIEND'; end if;
  me := mg.farm_lock(u);
  select * into f from public.farms where uid = p_owner for update;
  if not found then raise exception 'FARM_EMPTY'; end if;
  p := f.plots -> p_plot;
  if p is null or not (p ? 'c') then raise exception 'FARM_NOTHING_RIPE'; end if;
  c := mg.farm_crops() -> (p ->> 'c');
  if mg.farm_now() < (p ->> 'at')::float8 + (c ->> 'grow')::float8 then raise exception 'FARM_NOTHING_RIPE'; end if;
  if (p -> 'by') ? u::text then raise exception 'FARM_STOLEN_ALREADY'; end if;
  if (p ->> 'stolen')::int >= greatest(1, (c ->> 'yield')::int / 4) then raise exception 'FARM_GUARDED'; end if;
  p := jsonb_set(jsonb_set(p, '{stolen}', to_jsonb((p ->> 'stolen')::int + 1)), '{by}', (p -> 'by') || to_jsonb(u::text));
  update public.farms set plots = jsonb_set(plots, array[p_plot::text], p), updated_at = now() where uid = p_owner returning * into f;
  update public.farms set inv = jsonb_set(inv, array[p ->> 'c'], to_jsonb(coalesce((inv ->> (p ->> 'c'))::int, 0) + 1)), updated_at = now() where uid = u;
  return mg.farm_out(f, u) || jsonb_build_object('stole', p ->> 'c');
end $$;

-- Bạn bè và số ô đã chín ở vườn họ (để biết sang hái trộm vườn nào).
create or replace function public.farm_friends() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('uid', p.id, 'name', p.display_name, 'lv', mg.farm_lv(coalesce(f.exp, 0)),
      'ripe', coalesce((select count(*) from jsonb_array_elements(f.plots) e where e ? 'c'
        and mg.farm_now() >= (e ->> 'at')::float8 + (mg.farm_crops() -> (e ->> 'c') ->> 'grow')::float8 and not ((e -> 'by') ? u::text)), 0)) order by p.display_name)
    from public.friend_links l join public.profiles p on p.id = case when l.lo = u then l.hi else l.lo end
    left join public.farms f on f.uid = p.id
    where (l.lo = u or l.hi = u) and l.status = 'accepted'), '[]'::jsonb);
end $$;

revoke all on function public.farm_get(uuid), public.farm_plant(int, text), public.farm_fix(int), public.farm_harvest(int), public.farm_sell(), public.farm_steal(uuid, int), public.farm_friends() from public, anon;
grant execute on function public.farm_get(uuid), public.farm_plant(int, text), public.farm_fix(int), public.farm_harvest(int), public.farm_sell(), public.farm_steal(uuid, int), public.farm_friends() to authenticated;
