-- 0037: Rồng Hổ: hạn số ván chưa ra theo ô (Hòa, Cù lũ 60; Đôi A, Tứ quý 150; còn lại 250), kèm kéo sớm ngẫu nhiên tăng dần.

create or replace function mg.rh_cap(k text) returns int language sql immutable set search_path = '' as $$
  select case k when 'd' then 60 when 'w4' then 60 when 'aa' then 150 when 'w5' then 150 else 250 end
$$;
-- Tỉ lệ kéo sớm tối đa mỗi ván (khi gần tới hạn); 0 với các ô ra thường xuyên.
create or replace function mg.rh_boost(k text) returns numeric language sql immutable set search_path = '' as $$
  select case k when 'd' then .05 when 'w4' then .05 when 'aa' then .035 when 'w5' then .05 else 0 end
$$;

create or replace function mg.resolve(p_game text, p_start bigint) returns jsonb language plpgsql set search_path = '' as $$
declare cfg mg.config; res jsonb; rr mg.rounds; x double precision; acc int := 0; e jsonb; deck int[]; i int; j int; tmp int;
  rv bigint; hv bigint; rc int; hc int; wc int; win text; hole jsonb; wag bigint; pot_add bigint; b record;
  pay bigint; wkeys text[]; d1 int; d2 int; d3 int; tot int; due text[]; rec jsonb[]; kk text; m int; cap int;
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
    -- Mỗi ô có hạn tối đa số ván chưa ra: Hòa, Cù lũ 60; Đôi A, Tứ quý 150; các ô khác 250. Tới hạn thì ván đó chắc chắn ra.
    -- Trước hạn, ô càng lâu chưa ra càng dễ được kéo ra sớm (tỉ lệ tăng dần theo số ván chưa ra), nên có thể ra ở bất kỳ ván nào.
    rec := array(select coalesce(r.result -> 'keys', '[]'::jsonb) from mg.rounds r where r.game = 'rh' and r.start_s < p_start order by r.start_s desc limit 250);
    due := array[]::text[];
    for kk in select jsonb_object_keys(cfg.payload -> 'mul') loop
      m := 0;
      while m < coalesce(cardinality(rec), 0) and not (rec[m + 1] ? kk) loop m := m + 1; end loop;
      cap := mg.rh_cap(kk);
      if m >= cap - 1 or (m >= 3 and mg.rand() < mg.rh_boost(kk) * power(m::numeric / cap, 2)) then due := due || kk; end if;
    end loop;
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
        -- Nổ mâm: mọi ô thuộc mâm đó đều trúng, mỗi ô trả theo hệ số của chính ô đó.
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
