-- 0035: Quản trị cấp xu tối đa 100 tỷ mỗi lần. Lên VIP chỉ bù phần chênh lệch so với giá cấp đang có (VIP 7 lên VIP 8 bù 5 tỷ).

create or replace function public.admin_grant(p_id uuid, p_code text, p_amount bigint, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare dest public.profiles; bal bigint;
begin
  perform mg.need_admin();
  select * into dest from public.profiles where code = btrim(coalesce(p_code, ''));
  if not found then raise exception 'GIFT_NO_USER'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 100000000000 then raise exception 'GRANT_AMOUNT'; end if;
  bal := mg.credit(dest.id, p_amount, 'admin', 'admin:' || p_id || coalesce(':' || left(nullif(btrim(p_note), ''), 60), ''));
  return jsonb_build_object('name', dest.display_name, 'code', dest.code, 'xu', bal, 'amount', p_amount);
end $$;


create or replace function public.vip_buy(p_level int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); cur int; bal bigint;
begin
  if p_level is null or p_level not between 1 and 20 then raise exception 'VIP_BAD'; end if;
  perform mg.wallet_lock(me.id);
  cur := mg.vip_lv(me.id);
  if p_level <= cur then raise exception 'VIP_HAVE'; end if;
  bal := mg.credit(me.id, -(mg.vip_price(p_level) - case when cur > 0 then mg.vip_price(cur) else 0 end), 'vip', 'vip:' || me.id || ':' || p_level);
  insert into mg.vip (user_id, level) values (me.id, p_level) on conflict (user_id) do update set level = excluded.level, updated_at = now();
  return jsonb_build_object('xu', bal, 'vip', p_level);
end $$;
revoke all on all functions in schema mg from public, anon, authenticated;
