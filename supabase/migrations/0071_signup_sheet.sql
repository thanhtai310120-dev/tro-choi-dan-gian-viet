-- Báo tài khoản mới sang Google Sheet "Tài khoản đăng ký" ngay khi có người đăng ký (pg_net gửi sau khi đăng ký xong, không làm chậm đăng ký).
-- Địa chỉ ứng dụng web Apps Script và mã bí mật lưu trong mg.sheet_hook (đặt riêng trên máy chủ, không để trong mã nguồn).
-- Chỉ gửi tên tài khoản, mã nhận xu và giờ đăng ký; không gửi mật khẩu hay thông tin khác.
do $$ begin create extension if not exists pg_net with schema extensions; exception when others then raise notice 'pg_net không có ở máy này'; end $$;
create table if not exists mg.sheet_hook (id int primary key default 1 check (id = 1), url text not null, secret text not null);
alter table mg.sheet_hook enable row level security;

create or replace function mg.sheet_push(p_rows jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare h mg.sheet_hook;
begin
  select * into h from mg.sheet_hook where id = 1;
  if not found or jsonb_array_length(p_rows) = 0 then return; end if;
  perform net.http_post(url := h.url, body := jsonb_build_object('secret', h.secret, 'rows', p_rows),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 20000);
exception when others then null; -- lỗi gửi không được làm hỏng việc đăng ký
end $$;

create or replace function mg.sheet_row(p public.profiles) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('username', p.username, 'code', p.code,
    'at', to_char(coalesce(p.created_at, now()) at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI'))
$$;

create or replace function mg.sheet_on_signup() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform mg.sheet_push(jsonb_build_array(mg.sheet_row(new)));
  return new;
end $$;
drop trigger if exists sheet_on_signup on public.profiles;
create trigger sheet_on_signup after insert on public.profiles for each row execute function mg.sheet_on_signup();

-- Gửi lại toàn bộ (Sheet tự bỏ qua mã đã có): select mg.sheet_push((select jsonb_agg(mg.sheet_row(p) order by p.created_at) from public.profiles p));
revoke all on function mg.sheet_push(jsonb), mg.sheet_row(public.profiles), mg.sheet_on_signup() from public, anon, authenticated;
