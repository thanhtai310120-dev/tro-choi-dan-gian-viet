-- 0021: quyền quản trị chỉ thuộc tài khoản 'bưởi' (mã 469284). Bỏ tên 'tài' vì chưa ai đăng ký, ai đăng ký trước sẽ thành quản trị viên.
delete from mg.admins where username <> 'bưởi';
insert into mg.admins values ('bưởi') on conflict do nothing;
