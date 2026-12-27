-- 0030: Rồng Hổ: không ô nào quá 250 ván chưa ra (ván thứ 250 chắc chắn ra). Mức cược bỏ 500.000, thêm 5.000.000.
create or replace function mg.rh_deal() returns jsonb language plpgsql set search_path = '' as $$
declare deck int[]; i int; j int; tmp int; rv bigint; hv bigint; rc int; hc int; wc int; win text; hole jsonb; wkeys text[]; res jsonb;
begin
    deck := array(select g from generate_series(0, 51) g);
    for i in 1..9 loop
      j := i + floor(mg.rand() * (53 - i))::int;
      tmp := deck[i]; deck[i] := deck[j]; deck[j] := tmp;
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
    res := jsonb_build_object('r', to_jsonb(deck[1:2]), 'h', to_jsonb(deck[3:4]), 'b', to_jsonb(deck[5:9]),
      'rc', rc, 'hc', hc, 'win', win, 'hole', hole, 'keys', to_jsonb(wkeys));
  return res;
end $$;

create or replace function mg.resolve(p_game text, p_start bigint) returns jsonb language plpgsql set search_path = '' as $$
declare cfg mg.config; res jsonb; rr mg.rounds; x double precision; acc int := 0; e jsonb; deck int[]; i int; j int; tmp int;
  rv bigint; hv bigint; rc int; hc int; wc int; win text; hole jsonb; wag bigint; pot_add bigint; b record;
  pay bigint; wkeys text[]; d1 int; d2 int; d3 int; tot int; due text[];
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
    -- Ba hột: tổng 11–17 là Tài, 4–10 là Xỉu; ba hột giống nhau (bão) thì cả Tài lẫn Xỉu đều thua.
    d1 := 1 + floor(mg.rand() * 6)::int; d2 := 1 + floor(mg.rand() * 6)::int; d3 := 1 + floor(mg.rand() * 6)::int;
    tot := d1 + d2 + d3;
    win := case when d1 = d2 and d2 = d3 then 'b' when tot >= 11 then 't' else 'x' end;
    wkeys := case when win = 'b' then array[]::text[] else array[win] end;
    res := jsonb_build_object('d', jsonb_build_array(d1, d2, d3), 'sum', tot, 'win', win, 'keys', to_jsonb(wkeys));
  else
    -- Mỗi ô không được quá 250 ván chưa ra: ô nào đã 249 ván liên tiếp chưa ra thì ván này chia lại tới khi ô đó ra.
    select coalesce(array_agg(k.key order by k.key), array[]::text[]) into due
      from (select jsonb_object_keys(cfg.payload -> 'mul') as key) k
     where (select count(*) from (select 1 from mg.rounds r where r.game = 'rh' and r.start_s < p_start order by r.start_s desc limit 249) z) = 249
       and not exists (select 1 from (select result from mg.rounds r where r.game = 'rh' and r.start_s < p_start order by r.start_s desc limit 249) z where z.result -> 'keys' ? k.key);
    res := mg.rh_deal();
    if cardinality(due) > 0 then
      -- Ưu tiên ra hết các ô tới hạn cùng lúc; khó quá thì ít nhất ô hiếm nhất (đứng đầu mảng ưu tiên) phải ra.
      due := array(select d from unnest(due) d order by array_position(array['w5','aa','w4','d','pr','w3','w2','w1','sc','h','r'], d));
      for i in 1..400000 loop
        exit when (res -> 'keys') ?& due or (i > 20000 and (res -> 'keys') ? due[1]);
        res := mg.rh_deal();
      end loop;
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
          if e ->> 'k' = b.choice and (e -> 'keys') ? (res ->> 'k') then pay := floor(b.amount * (e ->> 'mul')::numeric); end if;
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

update mg.config set bets = '{5000,50000,100000,1000000,5000000}' where game = 'rh';
revoke all on all functions in schema mg from public, anon, authenticated;
