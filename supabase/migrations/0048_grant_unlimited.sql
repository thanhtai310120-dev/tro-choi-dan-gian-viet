-- 0048: Admin cấp xu không giới hạn (mỗi lần tối đa 9.000.000 tỷ; số dư không vượt quá giới hạn số nguyên của máy chủ).
create or replace function public.admin_grant(p_id uuid, p_code text, p_amount bigint, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare dest public.profiles; bal bigint;
begin
  perform mg.need_admin();
  select * into dest from public.profiles where code = btrim(coalesce(p_code, ''));
  if not found then raise exception 'GIFT_NO_USER'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 9000000000000000 then raise exception 'GRANT_AMOUNT'; end if;
  if (select xu from public.wallets where user_id = dest.id) > 9000000000000000000 - p_amount then raise exception 'GRANT_AMOUNT'; end if;
  bal := mg.credit(dest.id, p_amount, 'admin', 'admin:' || p_id || coalesce(':' || left(nullif(btrim(p_note), ''), 60), ''));
  return jsonb_build_object('name', dest.display_name, 'code', dest.code, 'xu', bal, 'amount', p_amount);
end $$;
