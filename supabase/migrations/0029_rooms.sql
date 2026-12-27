-- 0029: Phòng trò chuyện. Mỗi tài khoản mua được một phòng (5.000.000 xu, giữ mãi). Ai cũng vào được, chủ phòng có thể khoá bằng mật khẩu.
-- Trong phòng: 8 ghế + ghế chủ phòng, nhắn tin, tặng quà hên xui (người nhận được ngẫu nhiên 1%–500% giá quà), cấm chat, mời ra, danh sách đen, khoá ghế.
-- Tin nhắn và trạng thái phòng lấy bằng room_poll (máy chủ kiểm tra quyền vào phòng mỗi lần). Giọng nói đi thẳng giữa các máy, máy chủ chỉ cấp khoá kênh cho người được vào.

create table if not exists public.user_rooms (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null unique references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  notice text not null default '' check (char_length(notice) <= 200),
  color text not null default '#c8102e' check (color ~ '^#[0-9a-fA-F]{6}$'),
  pw_salt text, pw_hash text,
  chan_key text not null default replace(gen_random_uuid()::text, '-', ''),
  locked_seats int[] not null default '{}',
  created_at timestamptz not null default now());
create table if not exists public.room_seats (
  room_id uuid not null references public.user_rooms (id) on delete cascade,
  seat int not null check (seat between 0 and 8),
  user_id uuid not null references auth.users (id) on delete cascade,
  mic boolean not null default false,
  sat_at timestamptz not null default now(),
  primary key (room_id, seat), unique (room_id, user_id));
create table if not exists public.room_people (
  room_id uuid not null references public.user_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  passed boolean not null default false,
  banned boolean not null default false,
  muted boolean not null default false,
  kicked_at timestamptz,
  seen_at timestamptz not null default now(),
  last_msg timestamptz,
  primary key (room_id, user_id));
create index if not exists room_people_seen on public.room_people (room_id, seen_at desc);
create table if not exists public.room_messages (
  id bigserial primary key,
  room_id uuid not null references public.user_rooms (id) on delete cascade,
  user_id uuid,
  name text not null default '',
  kind text not null default 'text' check (kind in ('text', 'gift', 'system')),
  body text not null default '' check (char_length(body) <= 300),
  meta jsonb,
  created_at timestamptz not null default now());
create index if not exists room_messages_room on public.room_messages (room_id, id desc);
alter table public.user_rooms enable row level security;
alter table public.room_seats enable row level security;
alter table public.room_people enable row level security;
alter table public.room_messages enable row level security;
alter table public.xu_gifts add column if not exists room_id uuid;
alter table public.xu_gifts add column if not exists paid bigint;
alter table public.xu_gifts add column if not exists pct int;

create or replace function mg.pw(salt text, pw text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(salt || ':' || pw, 'UTF8')), 'hex')
$$;
create or replace function mg.me_profile() returns public.profiles language plpgsql stable set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = mg.uid();
  if not found then raise exception 'ROOM_NEED_ACCOUNT'; end if;
  return p;
end $$;
create or replace function mg.room_msg(p_room uuid, p_uid uuid, p_name text, p_kind text, p_body text, p_meta jsonb default null) returns void language sql set search_path = '' as $$
  insert into public.room_messages (room_id, user_id, name, kind, body, meta) values (p_room, p_uid, coalesce(p_name, ''), p_kind, left(coalesce(p_body, ''), 300), p_meta)
$$;
/* Người này có được ở trong phòng không: không bị chặn, và phòng không khoá hoặc đã nhập đúng mật khẩu (chủ phòng luôn được). */
create or replace function mg.room_access(p_room uuid, p_uid uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.user_rooms r where r.id = p_room and (r.owner = p_uid or (
    not exists (select 1 from public.room_people x where x.room_id = p_room and x.user_id = p_uid and x.banned)
    and (r.pw_hash is null or exists (select 1 from public.room_people x where x.room_id = p_room and x.user_id = p_uid and x.passed)))))
$$;

create or replace function public.room_buy(p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); rid uuid;
begin
  if exists (select 1 from public.user_rooms where owner = me.id) then raise exception 'ROOM_HAVE'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 40 then raise exception 'ROOM_NAME'; end if;
  perform mg.wallet_lock(me.id);
  perform mg.credit(me.id, -5000000, 'room', 'room-buy:' || me.id);
  insert into public.user_rooms (owner, name) values (me.id, btrim(p_name)) returning id into rid;
  perform mg.room_msg(rid, null, '', 'system', me.display_name || ' đã mở phòng.');
  return jsonb_build_object('id', rid);
end $$;

create or replace function public.room_update(p_name text, p_notice text, p_color text, p_password text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); r public.user_rooms; salt text;
begin
  select * into r from public.user_rooms where owner = me.id for update;
  if not found then raise exception 'ROOM_NONE'; end if;
  if p_name is not null then
    if char_length(btrim(p_name)) not between 1 and 40 then raise exception 'ROOM_NAME'; end if;
    update public.user_rooms set name = btrim(p_name) where id = r.id;
  end if;
  if p_notice is not null then update public.user_rooms set notice = left(btrim(p_notice), 200) where id = r.id; end if;
  if p_color is not null and p_color ~ '^#[0-9a-fA-F]{6}$' then update public.user_rooms set color = p_color where id = r.id; end if;
  if p_password is not null then
    if p_password = '' then
      update public.user_rooms set pw_salt = null, pw_hash = null where id = r.id;
    else
      if char_length(p_password) not between 4 and 32 then raise exception 'ROOM_PW'; end if;
      salt := replace(gen_random_uuid()::text, '-', '');
      -- Đổi mật khẩu: ai đang ở trong phòng (trừ chủ) phải nhập lại, khoá kênh giọng nói đổi mới.
      update public.user_rooms set pw_salt = salt, pw_hash = mg.pw(salt, p_password), chan_key = replace(gen_random_uuid()::text, '-', '') where id = r.id;
      update public.room_people set passed = false where room_id = r.id and user_id <> me.id;
      delete from public.room_seats where room_id = r.id and user_id <> me.id;
    end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

/* Danh sách phòng cho trang chủ: phòng đông người lên trước. */
create or replace function public.room_list() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(z order by z.online desc, z.created_at desc), '[]') from (
    select r.id, r.name, r.color, r.notice, r.owner, p.display_name as owner_name, r.pw_hash is not null as locked, r.created_at,
      (select count(*) from public.room_people x where x.room_id = r.id and x.seen_at > now() - interval '25 seconds') as online,
      (select coalesce(jsonb_agg(jsonb_build_object('uid', s.user_id, 'name', q.display_name, 'mic', s.mic) order by s.seat), '[]')
         from public.room_seats s join public.profiles q on q.id = s.user_id join public.room_people x on x.room_id = s.room_id and x.user_id = s.user_id
        where s.room_id = r.id and x.seen_at > now() - interval '25 seconds') as seated
    from public.user_rooms r join public.profiles p on p.id = r.owner limit 200) z
$$;

/* Trang cá nhân. */
create or replace function public.profile_get(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('uid', p.id, 'name', p.display_name, 'code', p.code, 'since', extract(epoch from p.created_at),
    'friends', (select count(*) from public.friend_links f where (f.lo = p.id or f.hi = p.id) and f.status = 'accepted'),
    'gifts_in', (select coalesce(sum(amount), 0) from public.xu_gifts g where g.to_id = p.id),
    'wagered', (select coalesce(w.wagered, 0) from public.wallets w where w.user_id = p.id),
    'room', (select jsonb_build_object('id', r.id, 'name', r.name, 'color', r.color, 'notice', r.notice, 'locked', r.pw_hash is not null,
        'online', (select count(*) from public.room_people x where x.room_id = r.id and x.seen_at > now() - interval '25 seconds'))
      from public.user_rooms r where r.owner = p.id))
  from public.profiles p where p.id = p_uid
$$;

create or replace function public.room_join(p_room uuid, p_password text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); r public.user_rooms; x public.room_people;
begin
  select * into r from public.user_rooms where id = p_room;
  if not found then raise exception 'ROOM_NONE'; end if;
  select * into x from public.room_people where room_id = p_room and user_id = me.id;
  if found and x.banned and r.owner <> me.id then raise exception 'ROOM_BANNED'; end if;
  if r.pw_hash is not null and r.owner <> me.id and not coalesce(x.passed, false) then
    if p_password is null or p_password = '' then raise exception 'ROOM_LOCKED'; end if;
    if mg.pw(r.pw_salt, p_password) <> r.pw_hash then raise exception 'ROOM_BAD_PW'; end if;
  end if;
  insert into public.room_people (room_id, user_id, name, passed, seen_at) values (p_room, me.id, me.display_name, true, now())
  on conflict (room_id, user_id) do update set name = excluded.name, passed = true, seen_at = now(), kicked_at = null;
  if r.owner = me.id then
    insert into public.room_seats (room_id, seat, user_id) values (p_room, 0, me.id) on conflict do nothing;
  end if;
  if x.user_id is null or x.seen_at < now() - interval '2 minutes' then perform mg.room_msg(p_room, null, '', 'system', me.display_name || ' vào phòng.'); end if;
  return public.room_poll(p_room, 0);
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
      'locked_seats', to_jsonb(r.locked_seats), 'owner_name', (select display_name from public.profiles where id = r.owner)),
    'me', jsonb_build_object('uid', u, 'owner', r.owner = u, 'muted', coalesce(x.muted, false)),
    'chan', r.chan_key,
    'seats', (select coalesce(jsonb_agg(jsonb_build_object('seat', s.seat, 'uid', s.user_id, 'name', p.display_name, 'mic', s.mic) order by s.seat), '[]')
       from public.room_seats s join public.profiles p on p.id = s.user_id where s.room_id = p_room),
    'people', (select coalesce(jsonb_agg(jsonb_build_object('uid', y.user_id, 'name', y.name, 'muted', y.muted) order by y.seen_at desc), '[]')
       from public.room_people y where y.room_id = p_room and y.seen_at > now() - interval '25 seconds' and y.kicked_at is null and not y.banned),
    'banned', case when r.owner = u then (select coalesce(jsonb_agg(jsonb_build_object('uid', y.user_id, 'name', y.name)), '[]') from public.room_people y where y.room_id = p_room and y.banned) end,
    'messages', (select coalesce(jsonb_agg(z order by z.id), '[]') from (
       select id, user_id as uid, name, kind, body, meta, extract(epoch from created_at) as t from public.room_messages
        where room_id = p_room and id > coalesce(p_after, 0) order by id desc limit case when coalesce(p_after, 0) = 0 then 80 else 200 end) z));
end $$;

create or replace function public.room_send(p_room uuid, p_body text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); x public.room_people; b text := btrim(coalesce(p_body, ''));
begin
  if not mg.room_access(p_room, me.id) then raise exception 'ROOM_NO_ACCESS'; end if;
  select * into x from public.room_people where room_id = p_room and user_id = me.id for update;
  if not found or x.kicked_at is not null then raise exception 'ROOM_NO_ACCESS'; end if;
  if x.muted then raise exception 'ROOM_MUTED'; end if;
  if b = '' then return jsonb_build_object('ok', false); end if;
  if char_length(b) > 300 then raise exception 'ROOM_LONG'; end if;
  if x.last_msg > now() - interval '700 milliseconds' then raise exception 'ROOM_SLOW'; end if;
  update public.room_people set last_msg = now(), seen_at = now() where room_id = p_room and user_id = me.id;
  perform mg.room_msg(p_room, me.id, me.display_name, 'text', b);
  -- Giữ 300 tin gần nhất mỗi phòng.
  delete from public.room_messages where room_id = p_room and id < (select min(id) from (select id from public.room_messages where room_id = p_room order by id desc limit 300) t);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.room_sit(p_room uuid, p_seat int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); r public.user_rooms;
begin
  select * into r from public.user_rooms where id = p_room for update;
  if not mg.room_access(p_room, me.id) or exists (select 1 from public.room_people where room_id = p_room and user_id = me.id and kicked_at is not null) then raise exception 'ROOM_NO_ACCESS'; end if;
  if p_seat is null then delete from public.room_seats where room_id = p_room and user_id = me.id and seat > 0; return jsonb_build_object('ok', true); end if;
  if p_seat = 0 and r.owner <> me.id then raise exception 'SEAT_OWNER'; end if;
  if p_seat not between 0 and 8 then raise exception 'SEAT_BAD'; end if;
  if p_seat = any (r.locked_seats) and r.owner <> me.id then raise exception 'SEAT_LOCKED'; end if;
  if exists (select 1 from public.room_seats where room_id = p_room and seat = p_seat and user_id <> me.id) then raise exception 'SEAT_TAKEN'; end if;
  delete from public.room_seats where room_id = p_room and user_id = me.id;
  insert into public.room_seats (room_id, seat, user_id) values (p_room, p_seat, me.id);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.room_mic(p_room uuid, p_on boolean) returns jsonb language sql security definer set search_path = '' as $$
  update public.room_seats set mic = coalesce(p_on, false) where room_id = p_room and user_id = mg.uid();
  select jsonb_build_object('ok', true)
$$;

create or replace function public.room_leave(p_room uuid) returns jsonb language sql security definer set search_path = '' as $$
  delete from public.room_seats where room_id = p_room and user_id = mg.uid() and seat > 0;
  update public.room_people set seen_at = now() - interval '1 hour' where room_id = p_room and user_id = mg.uid();
  select jsonb_build_object('ok', true)
$$;

/* Chủ phòng: mời ra, chặn (danh sách đen), bỏ chặn, cấm chat, cho chat lại, mời xuống ghế, khoá/mở ghế. */
create or replace function public.room_mod(p_room uuid, p_target uuid, p_action text, p_seat int default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); r public.user_rooms; tn text;
begin
  select * into r from public.user_rooms where id = p_room for update;
  if not found or r.owner <> me.id then raise exception 'ROOM_NOT_OWNER'; end if;
  if p_target = me.id then raise exception 'ROOM_SELF'; end if;
  select display_name into tn from public.profiles where id = p_target;
  if p_action = 'kick' then
    update public.room_people set kicked_at = now(), passed = false where room_id = p_room and user_id = p_target;
    delete from public.room_seats where room_id = p_room and user_id = p_target;
    perform mg.room_msg(p_room, null, '', 'system', coalesce(tn, 'Một người') || ' đã bị mời ra khỏi phòng.');
  elsif p_action = 'ban' then
    insert into public.room_people (room_id, user_id, name, banned, kicked_at) values (p_room, p_target, coalesce(tn, ''), true, now())
    on conflict (room_id, user_id) do update set banned = true, kicked_at = now(), passed = false;
    delete from public.room_seats where room_id = p_room and user_id = p_target;
    perform mg.room_msg(p_room, null, '', 'system', coalesce(tn, 'Một người') || ' đã bị chặn khỏi phòng.');
  elsif p_action = 'unban' then
    update public.room_people set banned = false, kicked_at = null where room_id = p_room and user_id = p_target;
  elsif p_action = 'mute' then
    update public.room_people set muted = true where room_id = p_room and user_id = p_target;
    perform mg.room_msg(p_room, null, '', 'system', coalesce(tn, 'Một người') || ' bị cấm chat.');
  elsif p_action = 'unmute' then
    update public.room_people set muted = false where room_id = p_room and user_id = p_target;
  elsif p_action = 'unseat' then
    delete from public.room_seats where room_id = p_room and user_id = p_target and seat > 0;
  elsif p_action = 'lock_seat' and p_seat between 1 and 8 then
    update public.user_rooms set locked_seats = array(select distinct unnest(locked_seats || p_seat) order by 1) where id = p_room;
    delete from public.room_seats where room_id = p_room and seat = p_seat;
  elsif p_action = 'unlock_seat' and p_seat between 1 and 8 then
    update public.user_rooms set locked_seats = array_remove(locked_seats, p_seat) where id = p_room;
  else raise exception 'ROOM_BAD_ACTION'; end if;
  return jsonb_build_object('ok', true);
end $$;

/* Quà hên xui: người tặng trả giá món × số lượng, người nhận được ngẫu nhiên 1%–500% số đó (chia đều). */
create or replace function mg.gift_luck(p_id uuid, u uuid, p_to uuid, p_item text, p_qty int, p_room uuid) returns jsonb language plpgsql set search_path = '' as $$
declare price bigint := mg.gift_price(p_item); paid bigint; got bigint; pct int; bal bigint; g public.xu_gifts; dn text;
begin
  select * into g from public.xu_gifts where id = p_id;
  if found then
    if g.from_id <> u then raise exception 'BAD_GIFT'; end if;
    return jsonb_build_object('xu', (select xu from public.wallets where user_id = u), 'paid', g.paid, 'amount', g.amount, 'pct', g.pct, 'item', g.item, 'qty', g.qty,
      'to', (select display_name from public.profiles where id = g.to_id));
  end if;
  if price is null then raise exception 'BAD_ITEM'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 99 then raise exception 'BAD_QTY'; end if;
  if p_to = u then raise exception 'GIFT_SELF'; end if;
  select display_name into dn from public.profiles where id = p_to;
  if dn is null then raise exception 'GIFT_NO_USER'; end if;
  paid := price * p_qty;
  pct := 1 + floor(mg.rand() * 500)::int;
  got := greatest(1, floor(paid::numeric * pct / 100))::bigint;
  if u < p_to then perform mg.wallet_lock(u); perform mg.wallet_lock(p_to); else perform mg.wallet_lock(p_to); perform mg.wallet_lock(u); end if;
  if exists (select 1 from public.xu_gifts where id = p_id) then raise exception 'BAD_GIFT'; end if;
  bal := mg.credit(u, -paid, 'gift_out', 'gift:' || p_id);
  perform mg.credit(p_to, got, 'gift_in', 'gift:' || p_id);
  insert into public.xu_gifts (id, from_id, to_id, amount, item, qty, paid, pct, room_id, seen) values (p_id, u, p_to, got, p_item, p_qty, paid, pct, p_room, p_room is not null);
  return jsonb_build_object('xu', bal, 'to', dn, 'paid', paid, 'amount', got, 'pct', pct, 'item', p_item, 'qty', p_qty);
end $$;

create or replace function public.send_gift(p_id uuid, p_to uuid, p_item text, p_qty int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid();
begin
  if not exists (select 1 from public.profiles where id = u) then raise exception 'FRIEND_NEED_ACCOUNT'; end if;
  if not exists (select 1 from public.xu_gifts where id = p_id) and not exists (select 1 from public.friend_links where lo = least(u, p_to) and hi = greatest(u, p_to) and status = 'accepted') then raise exception 'NOT_FRIENDS'; end if;
  return mg.gift_luck(p_id, u, p_to, p_item, p_qty, null);
end $$;

create or replace function public.room_gift(p_id uuid, p_room uuid, p_to uuid, p_item text, p_qty int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me public.profiles := mg.me_profile(); r jsonb; it text;
begin
  if not mg.room_access(p_room, me.id) then raise exception 'ROOM_NO_ACCESS'; end if;
  if not exists (select 1 from public.room_people where room_id = p_room and user_id = p_to and seen_at > now() - interval '25 seconds' and kicked_at is null) then raise exception 'ROOM_NOT_HERE'; end if;
  if exists (select 1 from public.xu_gifts where id = p_id) then return mg.gift_luck(p_id, me.id, p_to, p_item, p_qty, p_room); end if;
  r := mg.gift_luck(p_id, me.id, p_to, p_item, p_qty, p_room);
  it := case p_item when 'mai' then 'Hoa mai' when 'banh' then 'Bánh chưng' when 'lixi' then 'Bao lì xì' when 'phao' then 'Pháo hoa' else 'Rồng vàng' end;
  perform mg.room_msg(p_room, me.id, me.display_name, 'gift', me.display_name || ' tặng ' || (r ->> 'to') || ' ' || p_qty || ' ' || it,
    jsonb_build_object('item', p_item, 'qty', p_qty, 'pct', (r ->> 'pct')::int, 'amount', (r ->> 'amount')::bigint, 'paid', (r ->> 'paid')::bigint, 'to', p_to, 'to_name', r ->> 'to'));
  return r;
end $$;

create or replace function public.gift_inbox() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); r jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('name', p.display_name, 'amount', g.amount, 'item', g.item, 'qty', g.qty, 'pct', g.pct) order by g.created_at), '[]') into r
    from public.xu_gifts g left join public.profiles p on p.id = g.from_id where g.to_id = u and not g.seen;
  update public.xu_gifts set seen = true where to_id = u and not seen;
  return r;
end $$;

revoke all on all functions in schema mg from public, anon, authenticated;
revoke all on function public.room_buy(text), public.room_update(text, text, text, text), public.room_list(), public.profile_get(uuid), public.room_join(uuid, text),
  public.room_poll(uuid, bigint), public.room_send(uuid, text), public.room_sit(uuid, int), public.room_mic(uuid, boolean), public.room_leave(uuid),
  public.room_mod(uuid, uuid, text, int), public.room_gift(uuid, uuid, uuid, text, int) from public, anon;
grant execute on function public.room_buy(text), public.room_update(text, text, text, text), public.room_list(), public.profile_get(uuid), public.room_join(uuid, text),
  public.room_poll(uuid, bigint), public.room_send(uuid, text), public.room_sit(uuid, int), public.room_mic(uuid, boolean), public.room_leave(uuid),
  public.room_mod(uuid, uuid, text, int), public.room_gift(uuid, uuid, uuid, text, int) to authenticated;
