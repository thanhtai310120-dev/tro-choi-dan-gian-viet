-- 0038: Top điểm bảo vệ trên trang cá nhân: những người tặng quà cho mình nhiều nhất (không tính tự tặng).
-- Điểm bảo vệ = tổng điểm quyến rũ người đó đã mang lại cho mình (20% giá quà).
create or replace function public.gift_guard(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(z order by z.pts desc, z.last desc), '[]') from (
    select g.from_id as uid, p.display_name as name, sum(coalesce(g.charm, floor(g.paid * 0.2)))::bigint as pts, sum(g.paid)::bigint as xu,
      sum(g.qty)::int as n, max(extract(epoch from g.created_at)) as last, mg.style_json(g.from_id) as style
    from public.xu_gifts g join public.profiles p on p.id = g.from_id
    where g.to_id = p_uid and g.from_id <> p_uid and g.item is not null
    group by g.from_id, p.display_name order by 3 desc limit 30) z
$$;
revoke all on function public.gift_guard(uuid) from public, anon;
grant execute on function public.gift_guard(uuid) to authenticated;
