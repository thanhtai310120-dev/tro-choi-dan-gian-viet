-- 0049: Cấp phòng trò chuyện: mỗi món quà tặng trong phòng cộng điểm quyến rũ của món quà vào phòng.
-- 10 cấp: cấp 1 từ 2 tỷ điểm, mỗi cấp sau thêm 50 tỷ (cấp 10 = 452 tỷ). Quà đã tặng trước đây trong phòng cũng được tính.
alter table public.user_rooms add column if not exists charm bigint not null default 0;
create index if not exists xu_gifts_room_idx on public.xu_gifts (room_id) where room_id is not null;
update public.user_rooms r set charm = coalesce((select sum(coalesce(g.charm, 0)) from public.xu_gifts g where g.room_id = r.id), 0);

create or replace function mg.room_lv(p bigint) returns int language sql immutable set search_path = '' as $$
  select case when coalesce(p, 0) < 2000000000 then 0 else least(10, 1 + ((p - 2000000000) / 50000000000)::int) end
$$;

create or replace function public.room_gift(p_id uuid, p_room uuid, p_to uuid, p_item text, p_qty int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); r jsonb; it text; c0 bigint; c1 bigint;
begin
  if not mg.room_access(p_room, me.id) then raise exception 'ROOM_NO_ACCESS'; end if;
  if p_to <> me.id and not exists (select 1 from public.room_people where room_id = p_room and user_id = p_to and seen_at > now() - interval '25 seconds' and kicked_at is null) then raise exception 'ROOM_NOT_HERE'; end if;
  if exists (select 1 from public.xu_gifts where id = p_id) then return mg.gift_luck(p_id, me.id, p_to, p_item, p_qty, p_room); end if;
  r := mg.gift_luck(p_id, me.id, p_to, p_item, p_qty, p_room);
  select name into it from mg.gift_items where k = p_item;
  perform mg.room_msg(p_room, me.id, me.display_name, 'gift',
    me.display_name || case when p_to = me.id then ' tự tặng mình ' else ' tặng ' || (r ->> 'to') || ' ' end || p_qty || ' ' || it,
    jsonb_build_object('item', p_item, 'qty', p_qty, 'pct', (r ->> 'pct')::int, 'pcts', r -> 'pcts', 'amount', (r ->> 'amount')::bigint, 'paid', (r ->> 'paid')::bigint, 'to', p_to, 'to_name', r ->> 'to'));
  -- Điểm quyến rũ của món quà cũng cộng vào phòng; qua mốc thì báo phòng lên cấp.
  select charm into c0 from public.user_rooms where id = p_room for update;
  update public.user_rooms set charm = charm + coalesce((select g.charm from public.xu_gifts g where g.id = p_id), 0) where id = p_room returning charm into c1;
  if mg.room_lv(c1) > mg.room_lv(c0) then
    perform mg.room_msg(p_room, null, '', 'system', '🎉 Phòng đã lên cấp ' || mg.room_lv(c1) || '!', jsonb_build_object('room_lv', mg.room_lv(c1)));
  end if;
  return r;
end $$;

create or replace function public.room_poll(p_room uuid, p_after bigint default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); r public.user_rooms; x public.room_people;
begin
  select * into r from public.user_rooms where id = p_room;
  if not found then raise exception 'ROOM_NONE'; end if;
  select * into x from public.room_people where room_id = p_room and user_id = u;
  if x.kicked_at is not null and r.owner <> u then return jsonb_build_object('kicked', true, 'banned', x.banned); end if;
  if not mg.room_access(p_room, u) or x.user_id is null then return jsonb_build_object('need_join', true, 'locked', r.pw_hash is not null, 'banned', coalesce(x.banned, false)); end if;
  update public.room_people set seen_at = now() where room_id = p_room and user_id = u;
  -- Ai rời phòng quá 25 giây thì tự xuống ghế.
  delete from public.room_seats s where s.room_id = p_room and s.seat > 0 and not exists (select 1 from public.room_people y where y.room_id = p_room and y.user_id = s.user_id and y.seen_at > now() - interval '25 seconds');
  return jsonb_build_object(
    'room', jsonb_build_object('id', r.id, 'name', r.name, 'notice', r.notice, 'color', r.color, 'owner', r.owner, 'locked', r.pw_hash is not null,
      'locked_seats', to_jsonb(r.locked_seats), 'owner_name', (select display_name from public.profiles where id = r.owner),
      'bg', (mg.style_json(r.owner) ->> 'bg')::int, 'charm', r.charm),
    'me', jsonb_build_object('uid', u, 'owner', r.owner = u, 'muted', coalesce(x.muted, false)),
    'chan', r.chan_key,
    'seats', (select coalesce(jsonb_agg(jsonb_build_object('seat', s.seat, 'uid', s.user_id, 'name', p.display_name, 'mic', s.mic) order by s.seat), '[]')
       from public.room_seats s join public.profiles p on p.id = s.user_id where s.room_id = p_room),
    'people', (select coalesce(jsonb_agg(jsonb_build_object('uid', y.user_id, 'name', y.name, 'muted', y.muted) order by y.seen_at desc), '[]')
       from public.room_people y where y.room_id = p_room and y.seen_at > now() - interval '25 seconds' and y.kicked_at is null and not y.banned),
    'banned', case when r.owner = u then (select coalesce(jsonb_agg(jsonb_build_object('uid', y.user_id, 'name', y.name)), '[]') from public.room_people y where y.room_id = p_room and y.banned) end,
    'styles', (select coalesce(jsonb_object_agg(z.uid, mg.style_json(z.uid)), '{}') from (
       select y.user_id as uid from public.room_people y where y.room_id = p_room and y.seen_at > now() - interval '25 seconds'
       union select s.user_id from public.room_seats s where s.room_id = p_room
       union select distinct m.user_id from (select user_id from public.room_messages where room_id = p_room and id > coalesce(p_after, 0) and user_id is not null order by id desc limit 200) m) z),
    'messages', (select coalesce(jsonb_agg(z order by z.id), '[]') from (
       select id, user_id as uid, name, kind, body, meta, extract(epoch from created_at) as t from public.room_messages
        where room_id = p_room and id > coalesce(p_after, 0) order by id desc limit case when coalesce(p_after, 0) = 0 then 80 else 200 end) z));
end $$;

create or replace function public.room_list() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(z order by z.online desc, z.charm desc, z.created_at desc), '[]') from (
    select r.id, r.name, r.color, r.notice, r.owner, p.display_name as owner_name, r.pw_hash is not null as locked, r.created_at, r.charm,
      (select count(*) from public.room_people x where x.room_id = r.id and x.seen_at > now() - interval '25 seconds') as online,
      (select coalesce(jsonb_agg(jsonb_build_object('uid', s.user_id, 'name', q.display_name, 'mic', s.mic) order by s.seat), '[]')
         from public.room_seats s join public.profiles q on q.id = s.user_id join public.room_people x on x.room_id = s.room_id and x.user_id = s.user_id
        where s.room_id = r.id and x.seen_at > now() - interval '25 seconds') as seated
    from public.user_rooms r join public.profiles p on p.id = r.owner limit 200) z
$$;

create or replace function public.profile_get(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('uid', p.id, 'name', p.display_name, 'code', p.code, 'since', extract(epoch from p.created_at),
    'friends', (select count(*) from public.friend_links f where (f.lo = p.id or f.hi = p.id) and f.status = 'accepted'),
    'gifts_in', (select coalesce(sum(amount), 0) from public.xu_gifts g where g.to_id = p.id),
    'wagered', (select coalesce(w.wagered, 0) from public.wallets w where w.user_id = p.id),
    'style', mg.style_json(p.id),
    'room', (select jsonb_build_object('id', r.id, 'name', r.name, 'color', r.color, 'notice', r.notice, 'locked', r.pw_hash is not null, 'charm', r.charm,
        'online', (select count(*) from public.room_people x where x.room_id = r.id and x.seen_at > now() - interval '25 seconds'))
      from public.user_rooms r where r.owner = p.id))
  from public.profiles p where p.id = p_uid
$$;

revoke all on all functions in schema mg from public, anon, authenticated;
