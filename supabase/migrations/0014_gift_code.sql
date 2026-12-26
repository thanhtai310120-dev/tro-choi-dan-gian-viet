-- 0014: mỗi tài khoản có một mã số 6 chữ số để nhận xu. Người tặng nhập mã số thay cho tên đăng nhập.

create or replace function mg.new_code() returns text language plpgsql volatile set search_path = '' as $$
declare c text;
begin
  loop
    c := (100000 + floor(mg.rand() * 900000))::int::text;
    exit when not exists (select 1 from public.profiles where code = c);
  end loop;
  return c;
end $$;

alter table public.profiles add column if not exists code text;
update public.profiles set code = mg.new_code() where code is null;
create unique index if not exists profiles_code on public.profiles (code);

create or replace function mg.profile_code() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.code is null then new.code := mg.new_code(); end if;
  return new;
end $$;
drop trigger if exists profiles_code on public.profiles;
create trigger profiles_code before insert on public.profiles for each row execute function mg.profile_code();
alter table public.profiles alter column code set not null;

/* Xem tên người có mã số này trước khi tặng. */
create or replace function public.gift_lookup(p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', display_name, 'self', id = auth.uid()) from public.profiles where code = btrim(coalesce(p_code, ''))
$$;

/* Người nhận: mã số 6 chữ số (hoặc tên đăng nhập như bản trước). */
create or replace function mg.gift_target(p_to text) returns public.profiles language sql stable set search_path = '' as $$
  select * from public.profiles
   where case when btrim(coalesce(p_to, '')) ~ '^[0-9]{6}$' then code = btrim(p_to) else username = lower(btrim(coalesce(p_to, ''))) end
$$;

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
  select coalesce(sum(amount), 0) into sent from public.xu_gifts where from_id = u and created_at >= today;
  if sent + p_amount > 50000000 then raise exception 'GIFT_DAY_LIMIT'; end if;
  bal := mg.credit(u, -p_amount, 'gift_out', 'gift:' || p_id);
  perform mg.credit(dest.id, p_amount, 'gift_in', 'gift:' || p_id);
  insert into public.xu_gifts (id, from_id, to_id, amount) values (p_id, u, dest.id, p_amount);
  return jsonb_build_object('xu', bal, 'to', dest.display_name, 'amount', p_amount, 'left_today', 50000000 - sent - p_amount);
end $$;

revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.gift_lookup(text) from public, anon;
grant execute on function public.gift_lookup(text) to authenticated;
