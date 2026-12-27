-- 0023: quản trị viên cấp xu cho tài khoản theo mã số 6 chữ số. Mỗi lần tối đa 1.000.000.000 xu, ghi vào sổ ví (lý do 'admin').
create or replace function public.admin_grant(p_id uuid, p_code text, p_amount bigint, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare dest public.profiles; bal bigint;
begin
  perform mg.need_admin();
  select * into dest from public.profiles where code = btrim(coalesce(p_code, ''));
  if not found then raise exception 'GIFT_NO_USER'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 1000000000 then raise exception 'GRANT_AMOUNT'; end if;
  bal := mg.credit(dest.id, p_amount, 'admin', 'admin:' || p_id || coalesce(':' || left(nullif(btrim(p_note), ''), 60), ''));
  return jsonb_build_object('name', dest.display_name, 'code', dest.code, 'xu', bal, 'amount', p_amount);
end $$;

/* Các lần cấp xu gần đây. */
create or replace function public.admin_grants(p_limit int default 100) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform mg.need_admin();
  return (select coalesce(jsonb_agg(z order by z.t desc), '[]') from (
    select l.id, p.display_name as name, p.username, p.code, l.delta as amount, l.balance, extract(epoch from l.created_at) as t,
           nullif(split_part(l.ref, ':', 3), '') as note
      from public.wallet_ledger l join public.profiles p on p.id = l.user_id
     where l.reason = 'admin' order by l.created_at desc limit least(greatest(coalesce(p_limit, 100), 1), 500)) z);
end $$;

revoke all on function public.admin_grant(uuid, text, bigint, text), public.admin_grants(int) from public, anon;
grant execute on function public.admin_grant(uuid, text, bigint, text), public.admin_grants(int) to authenticated;
