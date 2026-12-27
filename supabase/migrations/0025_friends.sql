-- 0025: Kết bạn (gửi lời mời, người kia đồng ý) và tặng quà theo món cho bạn bè. Người nhận được cộng xu bằng giá món quà.

create table if not exists public.friend_links (
  lo uuid not null references auth.users (id) on delete cascade,
  hi uuid not null references auth.users (id) on delete cascade,
  requester uuid not null,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (lo, hi), check (lo < hi));
alter table public.friend_links enable row level security;
create index if not exists friend_links_hi on public.friend_links (hi);

alter table public.xu_gifts add column if not exists item text;
alter table public.xu_gifts add column if not exists qty int not null default 1;

/* Bảng giá quà (xu một món). */
create or replace function mg.gift_price(p_item text) returns bigint language sql immutable set search_path = '' as $$
  select case p_item when 'mai' then 10000 when 'banh' then 50000 when 'lixi' then 100000 when 'phao' then 500000 when 'rong' then 2000000 end::bigint
$$;

create or replace function mg.find_player(p_target text) returns public.profiles language sql stable set search_path = '' as $$
  select * from public.profiles
   where case when btrim(coalesce(p_target, '')) ~ '^[0-9]{6}$' then code = btrim(p_target)
              when btrim(coalesce(p_target, '')) ~ '^[0-9a-f-]{36}$' then id = btrim(p_target)::uuid else false end
$$;

create or replace function public.friend_request(p_target text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); dest public.profiles; l public.friend_links; v_lo uuid; v_hi uuid;
begin
  if not exists (select 1 from public.profiles where id = u) then raise exception 'FRIEND_NEED_ACCOUNT'; end if;
  dest := mg.find_player(p_target);
  if dest.id is null then raise exception 'GIFT_NO_USER'; end if;
  if dest.id = u then raise exception 'FRIEND_SELF'; end if;
  v_lo := least(u, dest.id); v_hi := greatest(u, dest.id);
  select * into l from public.friend_links f where f.lo = v_lo and f.hi = v_hi for update;
  if found then
    if l.status = 'accepted' then return jsonb_build_object('status', 'friends', 'name', dest.display_name); end if;
    if l.requester <> u then
      update public.friend_links f set status = 'accepted' where f.lo = v_lo and f.hi = v_hi;
      return jsonb_build_object('status', 'friends', 'name', dest.display_name);
    end if;
    return jsonb_build_object('status', 'pending', 'name', dest.display_name);
  end if;
  if (select count(*) from public.friend_links f where f.requester = u and f.status = 'pending' and f.created_at > now() - interval '1 hour') >= 30 then raise exception 'FRIEND_TOO_MANY'; end if;
  insert into public.friend_links (lo, hi, requester) values (v_lo, v_hi, u);
  return jsonb_build_object('status', 'pending', 'name', dest.display_name);
end $$;

create or replace function public.friend_respond(p_other uuid, p_accept boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid();
begin
  if p_accept then
    update public.friend_links set status = 'accepted' where lo = least(u, p_other) and hi = greatest(u, p_other) and requester = p_other and status = 'pending';
  else
    delete from public.friend_links where lo = least(u, p_other) and hi = greatest(u, p_other) and status = 'pending';
  end if;
  return public.friend_list();
end $$;

create or replace function public.friend_remove(p_other uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid();
begin
  delete from public.friend_links where lo = least(u, p_other) and hi = greatest(u, p_other);
  return public.friend_list();
end $$;

create or replace function public.friend_list() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid();
begin
  return (select jsonb_build_object(
    'friends', coalesce(jsonb_agg(z order by z.name) filter (where z.status = 'accepted'), '[]'),
    'incoming', coalesce(jsonb_agg(z order by z.t desc) filter (where z.status = 'pending' and z.requester <> u), '[]'),
    'outgoing', coalesce(jsonb_agg(z order by z.t desc) filter (where z.status = 'pending' and z.requester = u), '[]'))
  from (select p.id as uid, p.display_name as name, p.code, f.status, f.requester, extract(epoch from f.created_at) as t
          from public.friend_links f join public.profiles p on p.id = case when f.lo = u then f.hi else f.lo end
         where f.lo = u or f.hi = u) z);
end $$;

/* Tặng quà cho bạn bè: trừ người tặng, cộng người nhận bằng giá món × số lượng. */
create or replace function public.send_gift(p_id uuid, p_to uuid, p_item text, p_qty int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); dest public.profiles; price bigint := mg.gift_price(p_item); amt bigint; bal bigint; g public.xu_gifts;
begin
  if not exists (select 1 from public.profiles where id = u) then raise exception 'FRIEND_NEED_ACCOUNT'; end if;
  select * into g from public.xu_gifts where id = p_id;
  if found then
    if g.from_id <> u then raise exception 'BAD_GIFT'; end if;
    return jsonb_build_object('xu', (select xu from public.wallets where user_id = u), 'amount', g.amount, 'item', g.item, 'qty', g.qty,
      'to', (select display_name from public.profiles where id = g.to_id));
  end if;
  select * into dest from public.profiles where id = p_to;
  if not found then raise exception 'GIFT_NO_USER'; end if;
  if not exists (select 1 from public.friend_links where lo = least(u, p_to) and hi = greatest(u, p_to) and status = 'accepted') then raise exception 'NOT_FRIENDS'; end if;
  if price is null then raise exception 'BAD_ITEM'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 99 then raise exception 'BAD_QTY'; end if;
  amt := price * p_qty;
  if u < p_to then perform mg.wallet_lock(u); perform mg.wallet_lock(p_to); else perform mg.wallet_lock(p_to); perform mg.wallet_lock(u); end if;
  if exists (select 1 from public.xu_gifts where id = p_id) then raise exception 'BAD_GIFT'; end if;
  bal := mg.credit(u, -amt, 'gift_out', 'gift:' || p_id);
  perform mg.credit(p_to, amt, 'gift_in', 'gift:' || p_id);
  insert into public.xu_gifts (id, from_id, to_id, amount, item, qty) values (p_id, u, p_to, amt, p_item, p_qty);
  return jsonb_build_object('xu', bal, 'to', dest.display_name, 'amount', amt, 'item', p_item, 'qty', p_qty);
end $$;

create or replace function public.gift_inbox() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); r jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('name', p.display_name, 'amount', g.amount, 'item', g.item, 'qty', g.qty) order by g.created_at), '[]') into r
    from public.xu_gifts g left join public.profiles p on p.id = g.from_id where g.to_id = u and not g.seen;
  update public.xu_gifts set seen = true where to_id = u and not seen;
  return r;
end $$;

create or replace function public.gift_history() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); today timestamptz := date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
begin
  return jsonb_build_object(
    'left_today', 50000000 - (select coalesce(sum(amount), 0) from public.xu_gifts where from_id = u and item is null and created_at >= today),
    'items', (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
      select g.id, case when g.from_id = u then 'out' else 'in' end as dir, g.amount, g.item, g.qty, extract(epoch from g.created_at) as t,
             case when g.from_id = u then pt.display_name else pf.display_name end as name,
             case when g.from_id = u then pt.username else pf.username end as username
        from public.xu_gifts g left join public.profiles pf on pf.id = g.from_id left join public.profiles pt on pt.id = g.to_id
       where g.from_id = u or g.to_id = u order by g.created_at desc limit 50) z));
end $$;

-- Hạn mức tặng xu mỗi ngày chỉ tính phần tặng xu trực tiếp, không tính quà.
create or replace function public.gift_xu(p_id uuid, p_to text, p_amount bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); me public.profiles; dest public.profiles; today timestamptz; sent bigint; bal bigint; g public.xu_gifts;
begin
  select * into me from public.profiles where id = u;
  if not found then raise exception 'GIFT_NEED_ACCOUNT'; end if;
  select * into g from public.xu_gifts where id = p_id;
  if found then
    if g.from_id <> u then raise exception 'BAD_GIFT'; end if;
    select * into dest from public.profiles where id = g.to_id;
    return jsonb_build_object('xu', (select xu from public.wallets where user_id = u), 'to', dest.display_name, 'amount', g.amount);
  end if;
  dest := mg.gift_target(p_to);
  if dest.id is null then raise exception 'GIFT_NO_USER'; end if;
  if dest.id = u then raise exception 'GIFT_SELF'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 10000000 then raise exception 'GIFT_AMOUNT'; end if;
  if u < dest.id then perform mg.wallet_lock(u); perform mg.wallet_lock(dest.id);
  else perform mg.wallet_lock(dest.id); perform mg.wallet_lock(u); end if;
  if exists (select 1 from public.xu_gifts where id = p_id) then raise exception 'BAD_GIFT'; end if;
  today := date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
  select coalesce(sum(amount), 0) into sent from public.xu_gifts where from_id = u and item is null and created_at >= today;
  if sent + p_amount > 50000000 then raise exception 'GIFT_DAY_LIMIT'; end if;
  bal := mg.credit(u, -p_amount, 'gift_out', 'gift:' || p_id);
  perform mg.credit(dest.id, p_amount, 'gift_in', 'gift:' || p_id);
  insert into public.xu_gifts (id, from_id, to_id, amount) values (p_id, u, dest.id, p_amount);
  return jsonb_build_object('xu', bal, 'to', dest.display_name, 'amount', p_amount, 'left_today', 50000000 - sent - p_amount);
end $$;

-- (Tên trong bảng cược có mã người chơi: đã có trong mg.live của 0028.)


revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.friend_request(text), public.friend_respond(uuid, boolean), public.friend_remove(uuid), public.friend_list(), public.send_gift(uuid, uuid, text, int) from public, anon;
grant execute on function public.friend_request(text), public.friend_respond(uuid, boolean), public.friend_remove(uuid), public.friend_list(), public.send_gift(uuid, uuid, text, int) to authenticated;
