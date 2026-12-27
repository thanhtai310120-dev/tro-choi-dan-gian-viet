-- 0034: Đu Quay: bỏ cược mâm riêng. Thêm hai ô trên vòng "Mâm ngọt" và "Mâm mặn": nổ mâm nào thì mọi cược vào các món
-- thuộc mâm đó đều trúng, mỗi món trả theo hệ số của chính món đó. Mức cược 100.000 · 500.000 · 1.000.000 · 5.000.000.

update mg.config set bets = '{100000,500000,1000000,5000000}', payload = jsonb_build_object(
  'slots', '[{"k":"bc","p":1780,"mul":5,"name":"Bánh chưng"},{"k":"dh","p":1780,"mul":5,"name":"Dưa hấu"},{"k":"mg","p":1780,"mul":5,"name":"Mứt gừng"},{"k":"hd","p":1780,"mul":5,"name":"Hạt dưa"},
    {"k":"gl","p":870,"mul":10,"name":"Giò lụa"},{"k":"tk","p":553,"mul":15,"name":"Thịt kho"},{"k":"ga","p":300,"mul":25,"name":"Gà luộc"},{"k":"ca","p":130,"mul":45,"name":"Cá chép"},
    {"k":"ngot","p":120,"mul":0,"name":"Mâm ngọt","tray":true},{"k":"man","p":80,"mul":0,"name":"Mâm mặn","tray":true},{"k":"ph","p":827,"mul":0,"name":"Pháo hoa"}]'::jsonb,
  'trays', '[{"k":"ngot","mul":0,"keys":["bc","dh","mg","hd"],"name":"Mâm ngọt"},{"k":"man","mul":0,"keys":["gl","tk","ga","ca"],"name":"Mâm mặn"}]'::jsonb,
  'jackpot_share', 0)
where game = 'dq';

create or replace function public.place_bet(p_game text, p_id uuid, p_choice text, p_amount integer, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := mg.uid(); cfg mg.config; per int; now_s double precision := mg.now_s(); st bigint; ok boolean; bal bigint; tot bigint; first boolean; mine jsonb;
begin
  select * into cfg from mg.config where game = p_game;
  if not found then raise exception 'NO_GAME'; end if;
  if not cfg.enabled then raise exception 'GAME_OFF'; end if;
  per := cfg.bet_secs + cfg.show_secs;
  st := floor(now_s / per)::bigint * per;
  if exists (select 1 from mg.bets where id = p_id) then
    if (select user_id from mg.bets where id = p_id) <> u then raise exception 'BAD_BET'; end if;
  else
    if not (p_amount = any (cfg.bets)) then raise exception 'BAD_AMOUNT'; end if;
    ok := case when p_game = 'dq' then exists (select 1 from jsonb_array_elements(cfg.payload -> 'slots') e where e ->> 'k' = p_choice and (e ->> 'mul')::numeric > 0)
               else (cfg.payload -> 'mul') ? p_choice end;
    if not ok then raise exception 'BAD_CHOICE'; end if;
    if now_s >= st + cfg.bet_secs then raise exception 'BETTING_CLOSED'; end if;
    perform pg_advisory_xact_lock(hashtext('mg:' || p_game || ':' || st));
    if exists (select 1 from mg.rounds where game = p_game and start_s = st) then raise exception 'BETTING_CLOSED'; end if;
    perform mg.wallet_lock(u);
    select coalesce(sum(amount), 0) into tot from mg.bets where user_id = u and game = p_game and start_s = st;
    first := tot = 0;
    perform mg.credit(u, -p_amount, 'bet', 'bet:' || p_id);
    insert into mg.bets (id, user_id, game, start_s, choice, amount, name) values (p_id, u, p_game, st, p_choice, p_amount, left(coalesce(nullif(btrim(p_name), ''), 'Khách'), 24));
    update public.wallets set wagered = wagered + p_amount, spins = spins + (case when first then 1 else 0 end) where user_id = u;
  end if;
  select xu into bal from public.wallets where user_id = u;
  select coalesce(jsonb_object_agg(choice, s), '{}') into mine from (select choice, sum(amount) s from mg.bets where user_id = u and game = p_game and start_s = st group by choice) z;
  return jsonb_build_object('xu', bal, 'mine', mine, 'start_s', st);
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
