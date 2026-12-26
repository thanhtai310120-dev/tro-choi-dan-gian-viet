-- 0012: Tặng xu cho người chơi khác (chỉ tài khoản đã đăng ký, tìm theo tên đăng nhập).
-- Mỗi lần tối đa 10.000.000 xu, mỗi ngày (giờ VN) tặng tối đa 50.000.000 xu. Trừ và cộng trong cùng một giao dịch,
-- mã lần tặng do máy người gửi tạo: gửi lại cùng mã thì không chuyển lần hai.

create table if not exists public.xu_gifts (
  id uuid primary key,
  from_id uuid not null references auth.users (id) on delete cascade,
  to_id uuid not null references auth.users (id) on delete cascade,
  amount bigint not null check (amount > 0),
  seen boolean not null default false,
  created_at timestamptz not null default now());
alter table public.xu_gifts enable row level security;
create index if not exists xu_gifts_from on public.xu_gifts (from_id, created_at desc);
create index if not exists xu_gifts_to on public.xu_gifts (to_id, created_at desc);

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
  select * into dest from public.profiles where username = lower(btrim(coalesce(p_to, '')));
  if not found then raise exception 'GIFT_NO_USER'; end if;
  if dest.id = u then raise exception 'GIFT_SELF'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 10000000 then raise exception 'GIFT_AMOUNT'; end if;
  -- Khóa hai ví theo thứ tự cố định để hai người tặng nhau cùng lúc không kẹt.
  if u < dest.id then perform mg.wallet_lock(u); perform mg.wallet_lock(dest.id);
  else perform mg.wallet_lock(dest.id); perform mg.wallet_lock(u); end if;
  if exists (select 1 from public.xu_gifts where id = p_id) then raise exception 'BAD_GIFT'; end if;
  today := date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
  select coalesce(sum(amount), 0) into sent from public.xu_gifts where from_id = u and created_at >= today;
  if sent + p_amount > 50000000 then raise exception 'GIFT_DAY_LIMIT'; end if;
  bal := mg.credit(u, -p_amount, 'gift_out', 'gift:' || p_id);
  perform mg.credit(dest.id, p_amount, 'gift_in', 'gift:' || p_id);
  insert into public.xu_gifts (id, from_id, to_id, amount) values (p_id, u, dest.id, p_amount);
  return jsonb_build_object('xu', bal, 'to', dest.display_name, 'amount', p_amount, 'left_today', 50000000 - sent - p_amount);
end $$;

/* Lịch sử tặng và nhận của mình (50 lần gần nhất) và số còn được tặng hôm nay. */
create or replace function public.gift_history() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); today timestamptz := date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
begin
  return jsonb_build_object(
    'left_today', 50000000 - (select coalesce(sum(amount), 0) from public.xu_gifts where from_id = u and created_at >= today),
    'items', (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
      select g.id, case when g.from_id = u then 'out' else 'in' end as dir, g.amount, extract(epoch from g.created_at) as t,
             case when g.from_id = u then pt.display_name else pf.display_name end as name,
             case when g.from_id = u then pt.username else pf.username end as username
        from public.xu_gifts g left join public.profiles pf on pf.id = g.from_id left join public.profiles pt on pt.id = g.to_id
       where g.from_id = u or g.to_id = u order by g.created_at desc limit 50) z));
end $$;

/* Quà mới nhận chưa xem: trả về rồi đánh dấu đã xem, để báo một lần. */
create or replace function public.gift_inbox() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); r jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('name', p.display_name, 'amount', g.amount) order by g.created_at), '[]') into r
    from public.xu_gifts g left join public.profiles p on p.id = g.from_id where g.to_id = u and not g.seen;
  update public.xu_gifts set seen = true where to_id = u and not seen;
  return r;
end $$;

/* Quản trị: mọi lần tặng xu gần đây. */
create or replace function public.admin_gifts(p_limit int default 200) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform mg.need_admin();
  return (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
    select g.id, pf.username as from_user, pf.display_name as from_name, pt.username as to_user, pt.display_name as to_name, g.amount,
           extract(epoch from g.created_at) as t
      from public.xu_gifts g left join public.profiles pf on pf.id = g.from_id left join public.profiles pt on pt.id = g.to_id
     order by g.created_at desc limit least(greatest(coalesce(p_limit, 200), 1), 1000)) z);
end $$;

revoke all on function public.gift_xu(uuid, text, bigint), public.gift_history(), public.gift_inbox(), public.admin_gifts(int) from public, anon;
grant execute on function public.gift_xu(uuid, text, bigint), public.gift_history(), public.gift_inbox(), public.admin_gifts(int) to authenticated;
