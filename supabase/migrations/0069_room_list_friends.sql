-- Danh sách phòng: mỗi người chỉ thấy phòng của mình và phòng của bạn bè (đã kết bạn). Không có thì chỉ thấy nút mua phòng.
set lock_timeout = '40s';
do $do$
declare d text := pg_get_functiondef('public.room_list()'::regprocedure);
  a text := 'from public.user_rooms r join public.profiles p on p.id = r.owner limit 200) z';
begin
  if position('friend_links' in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'room_list: không khớp'; end if;
  execute replace(d, a, 'from public.user_rooms r join public.profiles p on p.id = r.owner
    where r.owner = mg.uid() or exists (select 1 from public.friend_links f where f.status = ''accepted''
      and f.lo = least(r.owner, mg.uid()) and f.hi = greatest(r.owner, mg.uid())) limit 200) z');
end $do$;
