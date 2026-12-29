-- Rồng Hổ: lật trước lá đầu của Rồng và lá đầu của Hổ ngay khi mở ván đặt cược.
-- Hai lá này được bốc lúc mở ván và lưu ở mg.rh_peek; hết giờ cược máy chủ chia nốt 7 lá còn lại quanh hai lá đó.
set lock_timeout = '40s';

create table if not exists mg.rh_peek (start_s bigint primary key, r1 int not null, h1 int not null);
alter table mg.rh_peek enable row level security;

create or replace function mg.rh_peek_get(p_start bigint) returns jsonb language plpgsql set search_path = '' as $$
declare a int; b int; rr mg.rh_peek;
begin
  select * into rr from mg.rh_peek where start_s = p_start;
  if not found then
    a := floor(mg.rand() * 52)::int;
    b := floor(mg.rand() * 51)::int;
    if b >= a then b := b + 1; end if;
    insert into mg.rh_peek values (p_start, a, b) on conflict do nothing;
    delete from mg.rh_peek where start_s < p_start - 86400;
    select * into rr from mg.rh_peek where start_s = p_start;
  end if;
  return jsonb_build_array(rr.r1, rr.h1);
end $$;

-- Như mg.rh_deal_for(k) nhưng giữ nguyên lá đầu của Rồng (r1) và của Hổ (h1) đã lật.
create or replace function mg.rh_deal_for(k text, r1 int, h1 int) returns jsonb language plpgsql set search_path = '' as $$
declare p int[]; s int; x int; y int; b int[]; res jsonb; i int; su int[]; c int;
begin
  for i in 1..300 loop
    p := array[r1, -1, h1, -1, -1, -1, -1, -1, -1];
    s := case when mg.rand() < .5 then 1 else 3 end;
    c := p[s]; x := c / 4;
    b := array(select g from generate_series(5, 9) g order by mg.rand());
    su := array(select g from generate_series(0, 3) g where g <> c % 4 order by mg.rand());
    if k = 'aa' then
      if x <> 12 then
        s := 4 - s; c := p[s]; x := c / 4;
        su := array(select g from generate_series(0, 3) g where g <> c % 4 order by mg.rand());
      end if;
      exit when x <> 12;
      p[s + 1] := 48 + su[1];
    elsif k = 'w5' then
      p[s + 1] := 4 * x + su[1]; p[b[1]] := 4 * x + su[2]; p[b[2]] := 4 * x + su[3];
    elsif k = 'w4' then
      y := (x + 1 + floor(mg.rand() * 12)::int) % 13;
      p[s + 1] := 4 * x + su[1]; p[b[1]] := 4 * x + su[2];
      su := array(select g from generate_series(0, 3) g order by mg.rand());
      p[b[2]] := 4 * y + su[1]; p[b[3]] := 4 * y + su[2];
    elsif k = 'd' and i > 60 then
      su := array(select g from generate_series(0, 3) g order by mg.rand());
      p[b[1]] := 48 + su[1]; p[b[2]] := 44 + su[2]; p[b[3]] := 40 + su[3]; p[b[4]] := 36 + su[4]; p[b[5]] := 32 + su[1];
    end if;
    continue when (select count(*) <> count(distinct v) from unnest(p) v where v >= 0);
    res := mg.rh_deal_fix(p);
    if (res -> 'keys') ? k then return res; end if;
  end loop;
  return coalesce(res, mg.rh_deal_fix(array[r1, -1, h1, -1, -1, -1, -1, -1, -1]));
end $$;

-- mg.resolve: chia bài Rồng Hổ quanh hai lá đã lật.
do $do$
declare d text := pg_get_functiondef('mg.resolve(text,bigint)'::regprocedure);
  pats text[] := array['try jsonb;', 'rec := array(select coalesce(r.result -> ''keys''', 'if cardinality(due) > 0 then', 'mg.rh_deal_for(due[1])', 'res := mg.rh_deal();'];
  p text;
begin
  if position('mg.rh_peek_get' in d) > 0 then return; end if;
  foreach p in array pats loop
    if position(p in d) = 0 then raise exception 'resolve: không thấy đoạn %', p; end if;
  end loop;
  d := replace(d, 'try jsonb;', 'try jsonb; pk jsonb; pk1 int; pk2 int;');
  d := replace(d, 'rec := array(select coalesce(r.result -> ''keys''', 'pk := mg.rh_peek_get(p_start); pk1 := (pk ->> 0)::int; pk2 := (pk ->> 1)::int;
rec := array(select coalesce(r.result -> ''keys''');
  d := replace(d, 'if cardinality(due) > 0 then', 'if pk1 / 4 <> 12 and pk2 / 4 <> 12 then due := array_remove(due, ''aa''); end if;
if cardinality(due) > 0 then');
  d := replace(d, 'mg.rh_deal_for(due[1])', 'mg.rh_deal_for(due[1], pk1, pk2)');
  d := replace(d, 'res := mg.rh_deal();', 'res := mg.rh_deal_fix(array[pk1, -1, pk2, -1, -1, -1, -1, -1, -1]);');
  execute d;
end $do$;

-- round_state: gửi hai lá đã lật của ván đang chạy.
do $do$
declare d text := pg_get_functiondef('public.round_state(text)'::regprocedure);
begin
  if position('rh_peek_get' in d) > 0 then return; end if;
  if position('|| mg.live(p_game, st);' in d) = 0 then raise exception 'round_state: không thấy mg.live'; end if;
  execute replace(d, '|| mg.live(p_game, st);', '|| case when p_game = ''rh'' then jsonb_build_object(''peek'', mg.rh_peek_get(st)) else ''{}''::jsonb end || mg.live(p_game, st);');
end $do$;
