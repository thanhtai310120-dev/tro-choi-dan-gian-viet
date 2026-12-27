-- 0041: Rồng Hổ: bỏ cách chia lại hàng trăm nghìn lần khi ô tới hạn (gây quá thời gian, ván treo, không hiện bài).
-- Ô tới hạn được chia thẳng một ván chắc chắn có ô đó; các ô khác tới hạn cùng lúc sẽ ra ở các ván kế tiếp.

-- Chia bài với một số lá đặt sẵn (p[i] >= 0 là lá cố định ở vị trí i, -1 là chia ngẫu nhiên). Vị trí: 1–2 Rồng, 3–4 Hổ, 5–9 bài chung.
create or replace function mg.rh_deal_fix(p int[]) returns jsonb language plpgsql set search_path = '' as $$
declare deck int[]; rest int[]; i int; j int; tmp int; n int; rv bigint; hv bigint; rc int; hc int; wc int; win text; hole jsonb; wkeys text[];
begin
  rest := array(select g from generate_series(0, 51) g where g <> all (array(select x from unnest(p) x where x >= 0)));
  n := cardinality(rest);
  for i in 1..9 loop
    j := i + floor(mg.rand() * (n + 1 - i))::int;
    tmp := rest[i]; rest[i] := rest[j]; rest[j] := tmp;
  end loop;
  deck := array[]::int[]; j := 1;
  for i in 1..9 loop
    if p[i] >= 0 then deck := deck || p[i]; else deck := deck || rest[j]; j := j + 1; end if;
  end loop;
  rv := mg.eval7(array[deck[1], deck[2], deck[5], deck[6], deck[7], deck[8], deck[9]]);
  hv := mg.eval7(array[deck[3], deck[4], deck[5], deck[6], deck[7], deck[8], deck[9]]);
  rc := (rv >> 20)::int; hc := (hv >> 20)::int; wc := greatest(rc, hc);
  win := case when rv > hv then 'r' when hv > rv then 'h' else 'd' end;
  hole := jsonb_build_object(
    'sc', (deck[1] % 4 = deck[2] % 4 or abs(deck[1] / 4 - deck[2] / 4) in (1, 12) or deck[3] % 4 = deck[4] % 4 or abs(deck[3] / 4 - deck[4] / 4) in (1, 12)),
    'pr', (deck[1] / 4 = deck[2] / 4 or deck[3] / 4 = deck[4] / 4),
    'aa', ((deck[1] / 4 = 12 and deck[2] / 4 = 12) or (deck[3] / 4 = 12 and deck[4] / 4 = 12)));
  wkeys := array[win];
  if (hole ->> 'sc')::boolean then wkeys := wkeys || 'sc'::text; end if;
  if (hole ->> 'pr')::boolean then wkeys := wkeys || 'pr'::text; end if;
  if (hole ->> 'aa')::boolean then wkeys := wkeys || 'aa'::text; end if;
  wkeys := wkeys || (case when wc <= 1 then 'w1' when wc = 2 then 'w2' when wc <= 5 then 'w3' when wc = 6 then 'w4' else 'w5' end)::text;
  return jsonb_build_object('r', to_jsonb(deck[1:2]), 'h', to_jsonb(deck[3:4]), 'b', to_jsonb(deck[5:9]),
    'rc', rc, 'hc', hc, 'win', win, 'hole', hole, 'keys', to_jsonb(wkeys));
end $$;

create or replace function mg.rh_deal() returns jsonb language sql set search_path = '' as $$
  select mg.rh_deal_fix(array[-1, -1, -1, -1, -1, -1, -1, -1, -1])
$$;

-- Một ván chắc chắn có ô k (tối đa vài trăm lần chia, luôn xong trong tích tắc).
create or replace function mg.rh_deal_for(k text) returns jsonb language plpgsql set search_path = '' as $$
declare p int[]; s int; x int; y int; b int[]; res jsonb; i int; su int[];
begin
  for i in 1..300 loop
    p := array[-1, -1, -1, -1, -1, -1, -1, -1, -1];
    s := case when mg.rand() < .5 then 1 else 3 end;               -- bên nhận bài đặt sẵn: Rồng (1) hoặc Hổ (3)
    b := array(select g from generate_series(5, 9) g order by mg.rand());  -- vị trí bài chung xáo ngẫu nhiên
    su := array(select g from generate_series(0, 3) g order by mg.rand()); -- chất xáo ngẫu nhiên
    if k = 'aa' then
      p[s] := 48 + su[1]; p[s + 1] := 48 + su[2];
    elsif k = 'w5' then                                            -- tứ quý: đôi trên tay + đôi cùng số trên bài chung
      x := floor(mg.rand() * 13)::int;
      p[s] := 4 * x + su[1]; p[s + 1] := 4 * x + su[2]; p[b[1]] := 4 * x + su[3]; p[b[2]] := 4 * x + su[4];
    elsif k = 'w4' then                                            -- cù lũ: đôi trên tay + 1 lá cùng số + đôi khác số trên bài chung
      x := floor(mg.rand() * 13)::int; y := (x + 1 + floor(mg.rand() * 12)::int) % 13;
      p[s] := 4 * x + su[1]; p[s + 1] := 4 * x + su[2]; p[b[1]] := 4 * x + su[3];
      su := array(select g from generate_series(0, 3) g order by mg.rand());
      p[b[2]] := 4 * y + su[1]; p[b[3]] := 4 * y + su[2];
    elsif k = 'd' and i > 60 then                                 -- hòa: bài chung là sảnh A-K-Q-J-10 không thể đồng chất, hai bên cùng điểm
      p[b[1]] := 48 + su[1]; p[b[2]] := 44 + su[2]; p[b[3]] := 40 + su[3]; p[b[4]] := 36 + su[4]; p[b[5]] := 32 + su[1];
    end if;
    res := mg.rh_deal_fix(p);
    if (res -> 'keys') ? k then return res; end if;
  end loop;
  return res;
end $$;

create or replace function mg.resolve(p_game text, p_start bigint) returns jsonb language plpgsql set search_path = '' as $$
declare cfg mg.config; res jsonb; rr mg.rounds; x double precision; acc int := 0; e jsonb; i int;
  win text; wag bigint; pot_add bigint; b record;
  pay bigint; wkeys text[]; d1 int; d2 int; d3 int; tot int; due text[]; rec jsonb[]; kk text; m int; cap int; try jsonb;
begin
  select * into rr from mg.rounds where game = p_game and start_s = p_start;
  if found then return rr.result; end if;
  perform pg_advisory_xact_lock(hashtext('mg:' || p_game || ':' || p_start));
  select * into rr from mg.rounds where game = p_game and start_s = p_start;
  if found then return rr.result; end if;
  select * into cfg from mg.config where game = p_game for update;

  if p_game = 'dq' then
    x := mg.rand() * 10000;
    for e in select * from jsonb_array_elements(cfg.payload -> 'slots') loop
      acc := acc + (e ->> 'p')::int;
      if x < acc then exit; end if;
    end loop;
    res := jsonb_build_object('k', e ->> 'k', 'mul', (e ->> 'mul')::numeric);
  elsif p_game = 'tx' then
    d1 := 1 + floor(mg.rand() * 6)::int; d2 := 1 + floor(mg.rand() * 6)::int; d3 := 1 + floor(mg.rand() * 6)::int;
    tot := d1 + d2 + d3;
    win := case when d1 = d2 and d2 = d3 then 'b' when tot >= 11 then 't' else 'x' end;
    wkeys := case when win = 'b' then array[]::text[] else array[win] end;
    res := jsonb_build_object('d', jsonb_build_array(d1, d2, d3), 'sum', tot, 'win', win, 'keys', to_jsonb(wkeys));
  else
    -- Hạn số ván chưa ra: Hòa, Cù lũ 60; Đôi A, Tứ quý 150; còn lại 250. Trước hạn có thể được kéo ra sớm ngẫu nhiên.
    rec := array(select coalesce(r.result -> 'keys', '[]'::jsonb) from mg.rounds r where r.game = 'rh' and r.start_s < p_start order by r.start_s desc limit 250);
    due := array[]::text[];
    for kk in select jsonb_object_keys(cfg.payload -> 'mul') loop
      m := 0;
      while m < coalesce(cardinality(rec), 0) and not (rec[m + 1] ? kk) loop m := m + 1; end loop;
      cap := mg.rh_cap(kk);
      if m >= cap - 1 or (m >= 3 and mg.rand() < mg.rh_boost(kk) * power(m::numeric / cap, 2)) then due := due || kk; end if;
    end loop;
    if cardinality(due) > 0 then
      -- Ra ô hiếm nhất đang tới hạn ngay ván này; thử vài lần để ra luôn các ô tới hạn khác, không được thì để ván sau.
      due := array(select d from unnest(due) d order by array_position(array['w5','aa','w4','d','pr','w3','w2','w1','sc','h','r'], d));
      res := mg.rh_deal_for(due[1]);
      for i in 1..10 loop
        exit when (res -> 'keys') ?& due;
        try := mg.rh_deal_for(due[1]);
        if (try -> 'keys') ?& due then res := try; end if;
      end loop;
    else
      res := mg.rh_deal();
    end if;
    wkeys := array(select jsonb_array_elements_text(res -> 'keys'));
  end if;

  select coalesce(sum(amount), 0) into wag from mg.bets where game = p_game and start_s = p_start;
  pot_add := floor(wag * cfg.jackpot_rate);
  for b in select * from mg.bets where game = p_game and start_s = p_start for update loop
    pay := 0;
    if p_game = 'dq' then
      if b.choice = res ->> 'k' then pay := floor(b.amount * (res ->> 'mul')::numeric);
      else
        for e in select * from jsonb_array_elements(cfg.payload -> 'trays') loop
          if e ->> 'k' = res ->> 'k' and (e -> 'keys') ? b.choice then
            pay := floor(b.amount * (select (sl ->> 'mul')::numeric from jsonb_array_elements(cfg.payload -> 'slots') sl where sl ->> 'k' = b.choice));
          end if;
        end loop;
      end if;
    else
      if b.choice = any (wkeys) then pay := floor(b.amount * (cfg.payload -> 'mul' ->> b.choice)::numeric); end if;
    end if;
    update mg.bets set payout = pay where id = b.id;
  end loop;
  update mg.config set jackpot = jackpot + pot_add where game = p_game;
  for b in select user_id, sum(payout) as won from mg.bets where game = p_game and start_s = p_start group by user_id loop
    pay := b.won;
    if pay > 0 then perform mg.credit(b.user_id, pay, 'win', 'win:' || p_game || ':' || p_start); end if;
    update public.wallets set won = won + pay where user_id = b.user_id;
  end loop;

  res := res || jsonb_build_object('jackpot_paid', 0);
  insert into mg.rounds (game, start_s, result, wagered, paid, jackpot_paid)
  values (p_game, p_start, res, wag, coalesce((select sum(payout) from mg.bets where game = p_game and start_s = p_start), 0), 0);
  return res;
end $$;

revoke all on all functions in schema mg from public, anon, authenticated;
