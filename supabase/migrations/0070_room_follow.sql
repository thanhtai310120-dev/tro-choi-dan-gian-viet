-- Theo dõi phòng: người có tài khoản bấm "Theo dõi" trong phòng; phòng đã theo dõi hiện trong danh sách phòng ở trang chủ
-- (cùng phòng của mình và phòng của bạn bè). Chỉ lưu cặp người – phòng, không lưu gì thêm.
set lock_timeout = '40s';
create table if not exists public.room_follows (
  user_id uuid not null references auth.users (id) on delete cascade,
  room_id uuid not null references public.user_rooms (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, room_id));
create index if not exists room_follows_room on public.room_follows (room_id);
alter table public.room_follows enable row level security;

create or replace function public.room_follow_get(p_room uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'following', exists (select 1 from public.room_follows where user_id = mg.uid() and room_id = p_room),
    'followers', (select count(*) from public.room_follows where room_id = p_room))
$$;

create or replace function public.room_follow(p_room uuid, p_on boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid();
begin
  if not exists (select 1 from public.profiles where id = u) then raise exception 'FRIEND_NEED_ACCOUNT'; end if;
  if not exists (select 1 from public.user_rooms where id = p_room) then raise exception 'ROOM_NOT_FOUND'; end if;
  if p_on then insert into public.room_follows (user_id, room_id) values (u, p_room) on conflict do nothing;
  else delete from public.room_follows where user_id = u and room_id = p_room; end if;
  return public.room_follow_get(p_room);
end $$;
revoke all on function public.room_follow_get(uuid), public.room_follow(uuid, boolean) from public, anon;
grant execute on function public.room_follow_get(uuid), public.room_follow(uuid, boolean) to authenticated;

do $do$
declare d text := pg_get_functiondef('public.room_list()'::regprocedure);
  a text := 'where r.owner = mg.uid() or exists';
begin
  if position('room_follows' in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'room_list: không khớp'; end if;
  execute replace(d, a, 'where r.owner = mg.uid() or exists (select 1 from public.room_follows rf where rf.user_id = mg.uid() and rf.room_id = r.id) or exists');
end $do$;
