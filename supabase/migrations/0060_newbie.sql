-- Gói quà tân thủ (29/12/2026): 1.000.000 xu + viền avatar Tân Thủ 7 ngày + khung chat Tân Thủ 7 ngày + 1 Sao Tân Binh (tặng miễn phí).
-- Mỗi tài khoản (cả người cũ) nhận một lần, tự nhận khi đăng nhập.
set lock_timeout = '10s';
create table if not exists public.newbie_claims (user_id uuid primary key, at timestamptz not null default now());
create table if not exists public.user_perks (user_id uuid not null, kind text not null, code int not null, until timestamptz not null, primary key (user_id, kind, code));
create table if not exists public.gift_bag (user_id uuid not null, k text not null, qty int not null default 0 check (qty >= 0), primary key (user_id, k));
alter table public.newbie_claims enable row level security;
alter table public.user_perks enable row level security;
alter table public.gift_bag enable row level security;

insert into mg.gift_items (k, name, price, sort) values ('tanbinh', 'Sao Tân Binh', 10000, 9999) on conflict (k) do nothing;

create or replace function mg.perk_ok(u uuid, kind text, code int) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.user_perks p where p.user_id = u and p.kind = $2 and p.code = $3 and p.until > now())
$$;
create or replace function mg.perks_json(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'code', code, 'until', until)), '[]'::jsonb) from public.user_perks where user_id = u and until > now()
$$;

-- Đồ mã 900 trở lên là đồ có hạn (gói quà), còn hạn thì dùng được.
create or replace function mg.style_json(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('pts', mg.charm_pts(u), 'lv', mg.charm_lv(mg.charm_pts(u)), 'vip', mg.vip_lv(u), 'perks', mg.perks_json(u),
    'frame', case when coalesce(s.frame, 0) >= 900 then (case when mg.perk_ok(u, 'frame', s.frame) then s.frame else 0 end)
      when mg.style_ok(coalesce(s.frame, 0), 'frame', mg.charm_lv(mg.charm_pts(u)), mg.vip_lv(u)) then coalesce(s.frame, 0) else 0 end,
    'bubble', case when coalesce(s.bubble, 0) >= 900 then (case when mg.perk_ok(u, 'bubble', s.bubble) then s.bubble else 0 end)
      when mg.style_ok(coalesce(s.bubble, 0), 'bubble', mg.charm_lv(mg.charm_pts(u)), mg.vip_lv(u)) then coalesce(s.bubble, 0) else 0 end,
    'bg', case when mg.style_ok(coalesce(s.bg, 0), 'bg', mg.charm_lv(mg.charm_pts(u)), mg.vip_lv(u)) then coalesce(s.bg, 0) else 0 end)
  from (select 1) x left join public.user_style s on s.user_id = u
$$;

create or replace function public.style_set(p_frame int, p_bubble int, p_bg int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); clv int := mg.charm_lv(mg.charm_pts(me.id)); vlv int := mg.vip_lv(me.id);
begin
  if not ((case when p_frame >= 900 then mg.perk_ok(me.id, 'frame', p_frame) else mg.style_ok(p_frame, 'frame', clv, vlv) end)
      and (case when p_bubble >= 900 then mg.perk_ok(me.id, 'bubble', p_bubble) else mg.style_ok(p_bubble, 'bubble', clv, vlv) end)
      and mg.style_ok(p_bg, 'bg', clv, vlv)) then raise exception 'STYLE_LOCKED'; end if;
  insert into public.user_style (user_id, frame, bubble, bg) values (me.id, p_frame, p_bubble, p_bg)
  on conflict (user_id) do update set frame = excluded.frame, bubble = excluded.bubble, bg = excluded.bg;
  return mg.style_json(me.id);
end $$;

-- Nhận gói tân thủ (gọi mỗi lần đăng nhập, chỉ có tác dụng lần đầu).
create or replace function public.newbie_claim() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); until timestamptz := now() + interval '7 days';
begin
  insert into public.newbie_claims (user_id) values (me.id) on conflict do nothing;
  if not found then return jsonb_build_object('claimed', false); end if;
  perform mg.credit(me.id, 1000000, 'tanthu', 'tanthu:' || me.id);
  insert into public.user_perks values (me.id, 'frame', 901, until), (me.id, 'bubble', 901, until)
    on conflict (user_id, kind, code) do update set until = excluded.until;
  insert into public.gift_bag (user_id, k, qty) values (me.id, 'tanbinh', 1) on conflict (user_id, k) do update set qty = public.gift_bag.qty + 1;
  insert into public.user_style (user_id, frame, bubble, bg) values (me.id, 901, 901, 0)
    on conflict (user_id) do update set frame = 901, bubble = 901;
  return jsonb_build_object('claimed', true, 'until', until, 'xu', (select xu from public.wallets where user_id = me.id));
end $$;

create or replace function public.bag_get() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, qty), '{}'::jsonb) from public.gift_bag where user_id = mg.uid() and qty > 0
$$;

-- Quà trong túi: tặng không mất xu (trừ túi, hoàn lại đúng giá quà trước khi tính như quà thường).
create or replace function mg.bag_take(u uuid, p_item text, p_qty int, p_id uuid) returns void language plpgsql set search_path = '' as $$
begin
  if p_item <> 'tanbinh' then return; end if;
  if p_qty <> 1 then raise exception 'BAG_ONE'; end if;
  update public.gift_bag set qty = qty - 1 where user_id = u and k = p_item and qty > 0;
  if not found then raise exception 'NO_BAG'; end if;
  perform mg.credit(u, mg.gift_price(p_item), 'bag', 'bag:' || p_id);
end $$;

do $do$ begin
  execute replace(pg_get_functiondef('public.send_gift(uuid,uuid,text,int)'::regprocedure), '  return mg.gift_luck(p_id, u, p_to, p_item, p_qty, null);',
    '  if not exists (select 1 from public.xu_gifts where id = p_id) then perform mg.bag_take(u, p_item, p_qty, p_id); end if;
  return mg.gift_luck(p_id, u, p_to, p_item, p_qty, null);');
  execute replace(pg_get_functiondef('public.room_gift(uuid,uuid,uuid,text,int)'::regprocedure), '  r := mg.gift_luck(p_id, me.id', '  perform mg.bag_take(me.id, p_item, p_qty, p_id);
  r := mg.gift_luck(p_id, me.id');
end $do$;

revoke all on function public.newbie_claim(), public.bag_get() from public, anon;
grant execute on function public.newbie_claim(), public.bag_get() to authenticated;
select position('bag_take' in pg_get_functiondef('public.send_gift(uuid,uuid,text,int)'::regprocedure)) > 0 send_ok,
  position('bag_take' in pg_get_functiondef('public.room_gift(uuid,uuid,uuid,text,int)'::regprocedure)) > 0 room_ok;
