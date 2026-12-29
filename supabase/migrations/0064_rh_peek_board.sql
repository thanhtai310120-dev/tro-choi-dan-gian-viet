-- Rồng Hổ: lá lật trước khi đặt cược là lá đầu của 5 lá chung (hàng trên), không phải lá của Rồng/Hổ.
-- mg.rh_peek.r1 giờ là lá chung đầu tiên; h1 không dùng nữa.
set lock_timeout = '40s';

create or replace function mg.rh_peek_get(p_start bigint) returns jsonb language plpgsql set search_path = '' as $$
declare rr mg.rh_peek;
begin
  select * into rr from mg.rh_peek where start_s = p_start;
  if not found then
    insert into mg.rh_peek values (p_start, floor(mg.rand() * 52)::int, -1) on conflict do nothing;
    delete from mg.rh_peek where start_s < p_start - 86400;
    select * into rr from mg.rh_peek where start_s = p_start;
  end if;
  return jsonb_build_array(rr.r1);
end $$;

-- Như mg.rh_deal_for(k) nhưng lá chung đầu tiên (vị trí 5) luôn là lá c đã lật.
create or replace function mg.rh_deal_for(k text, c int) returns jsonb language plpgsql set search_path = '' as $$
declare p int[]; s int; x int; y int; b int[]; res jsonb; i int; j int; su int[];
begin
  for i in 1..300 loop
    p := array[-1, -1, -1, -1, -1, -1, -1, -1, -1];
    s := case when mg.rand() < .5 then 1 else 3 end;
    b := array(select g from generate_series(5, 9) g order by mg.rand());
    su := array(select g from generate_series(0, 3) g order by mg.rand());
    if k = 'aa' then
      p[s] := 48 + su[1]; p[s + 1] := 48 + su[2];
    elsif k = 'w5' then
      x := floor(mg.rand() * 13)::int;
      p[s] := 4 * x + su[1]; p[s + 1] := 4 * x + su[2]; p[b[1]] := 4 * x + su[3]; p[b[2]] := 4 * x + su[4];
    elsif k = 'w4' then
      x := floor(mg.rand() * 13)::int; y := (x + 1 + floor(mg.rand() * 12)::int) % 13;
      p[s] := 4 * x + su[1]; p[s + 1] := 4 * x + su[2]; p[b[1]] := 4 * x + su[3];
      su := array(select g from generate_series(0, 3) g order by mg.rand());
      p[b[2]] := 4 * y + su[1]; p[b[3]] := 4 * y + su[2];
    elsif k = 'd' and i > 60 then
      p[b[1]] := 48 + su[1]; p[b[2]] := 44 + su[2]; p[b[3]] := 40 + su[3]; p[b[4]] := 36 + su[4]; p[b[5]] := 32 + su[1];
    end if;
    -- Lá c phải nằm ở vị trí 5; thứ tự 5 lá chung không ảnh hưởng kết quả nên đổi chỗ được.
    continue when c = any (p[1:4]);
    j := array_position(p[5:9], c);
    if j is not null then
      p[4 + j] := p[5]; p[5] := c;
    else
      if p[5] >= 0 then
        j := array_position(p[6:9], -1);
        continue when j is null;
        p[5 + j] := p[5];
      end if;
      p[5] := c;
    end if;
    res := mg.rh_deal_fix(p);
    if (res -> 'keys') ? k then return res; end if;
  end loop;
  return coalesce(res, mg.rh_deal_fix(array[-1, -1, -1, -1, c, -1, -1, -1, -1]));
end $$;

do $do$
declare d text := pg_get_functiondef('mg.resolve(text,bigint)'::regprocedure);
begin
  if position('mg.rh_deal_for(due[1], pk1)' in d) > 0 then return; end if;
  if position('mg.rh_deal_for(due[1], pk1, pk2)' in d) = 0 then raise exception 'resolve: chưa có bản lật lá'; end if;
  d := replace(d, 'if pk1 / 4 <> 12 and pk2 / 4 <> 12 then due := array_remove(due, ''aa''); end if;', '');
  d := replace(d, 'mg.rh_deal_for(due[1], pk1, pk2)', 'mg.rh_deal_for(due[1], pk1)');
  d := replace(d, 'res := mg.rh_deal_fix(array[pk1, -1, pk2, -1, -1, -1, -1, -1, -1]);', 'res := mg.rh_deal_fix(array[-1, -1, -1, -1, pk1, -1, -1, -1, -1]);');
  execute d;
end $do$;

drop function if exists mg.rh_deal_for(text, int, int);
