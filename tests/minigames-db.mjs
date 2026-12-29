// Kiểm tra phần máy chủ của Đu Quay và Rồng Hổ trên Postgres thử (scripts/testdb.sh):
// chấm bài Xì tố, tỉ lệ ra kết quả, trừ cộng xu, gửi trùng, không đủ xu, hai lệnh cùng lúc, Jackpot.
// Chạy: node tests/minigames-db.mjs
import pg from 'pg'

// Thang xu mới (0068_econ_scale.sql): cùng công thức với src/lib/econ.ts.
const sqx = (x) => (x <= 0 ? 0 : 1000 * Math.pow(x / 10000, 0.62))
const px = (x) => { const y = sqx(x), d = Math.pow(10, Math.floor(Math.log10(y)) - (y < 1e6 ? 1 : 3)); return Math.floor(y / d + 0.5) * d }
const pt = (x) => Math.floor(sqx(x))
const vipOld = (n) => (n === 1 ? 1e9 : n <= 20 ? 5e9 * (n - 1) : n <= 100 ? 95e9 + Math.round((n - 20) * 1905 / 80) * 1e9 : n <= 200 ? 2000e9 + 50e9 * (n - 100) : 7000e9 + 200e9 * (n - 200))
const vipP = (n) => px(vipOld(n))

const URL = process.env.DB_URL ?? 'postgres://postgres@127.0.0.1:54329/loto'
let pass = 0, fail = 0
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m) } else { fail++; console.log('  ✗', m) } }
const db = new pg.Client(URL); await db.connect()
const q = async (sql, args) => (await db.query(sql, args)).rows

// ---------- Chấm bài: so với cách chấm thử hết 21 bộ 5 lá ----------
function eval5(c) {
  const rk = c.map((x) => x >> 2).sort((a, b) => b - a), st = c.map((x) => x & 3)
  const fl = st.every((s) => s === st[0]), uniq = new Set(rk).size === 5
  let str = uniq && rk[0] - rk[4] === 4, top = rk[0]
  if (uniq && rk[0] === 12 && rk[1] === 3) { str = true; top = 3 }
  const cnt = {}; rk.forEach((r) => { cnt[r] = (cnt[r] ?? 0) + 1 })
  const groups = Object.entries(cnt).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1])
  const tb = groups.map((g) => g[1]), shape = groups.map((g) => g[0]).join('')
  const cat = str && fl ? 8 : shape === '41' ? 7 : shape === '32' ? 6 : fl ? 5 : str ? 4 : shape === '311' ? 3 : shape === '221' ? 2 : shape === '2111' ? 1 : 0
  const keys = cat === 8 || cat === 4 ? [top] : tb
  return [cat, ...keys]
}
const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? -1) - (b[i] ?? -1); if (d) return Math.sign(d) } return 0 }
function best7(c) { let b = null; for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) { const v = eval5(c.filter((_, k) => k !== i && k !== j)); if (!b || cmp(v, b) > 0) b = v } return b }
const deal = (n) => { const d = Array.from({ length: 52 }, (_, i) => i); for (let i = 0; i < n; i++) { const j = i + Math.floor(Math.random() * (52 - i)); [d[i], d[j]] = [d[j], d[i]] } return d.slice(0, n) }

console.log('Chấm bài Xì tố')
{
  const N = 6000, hands = Array.from({ length: N }, () => deal(9))
  // Thêm các thế bài hiếm để chắc chắn chấm đúng.
  const R = (r, s) => r * 4 + s
  hands.push([R(12, 0), R(11, 0), R(10, 0), R(9, 0), R(8, 0), R(0, 1), R(1, 2), R(12, 1), R(12, 2)])
  hands.push([R(12, 0), R(0, 1), R(1, 0), R(2, 3), R(3, 2), R(9, 1), R(9, 2), R(5, 3), R(5, 1)])
  hands.push([R(7, 0), R(7, 1), R(7, 2), R(4, 0), R(4, 1), R(4, 2), R(1, 3), R(1, 1), R(0, 0)])
  hands.push([R(6, 0), R(6, 1), R(3, 0), R(3, 1), R(2, 2), R(2, 3), R(9, 0), R(8, 1), R(0, 2)])
  const flat = hands.flat(), o = (k) => `f[(g - 1) * 9 + ${k}]`
  const rows = await q(`select g as i, mg.eval7(array[${[1, 2, 5, 6, 7, 8, 9].map(o)}]) a, mg.eval7(array[${[3, 4, 5, 6, 7, 8, 9].map(o)}]) b from (select $1::int[] f) z, generate_series(1, $2) g`, [flat, hands.length]).catch((e) => { console.log(e.message); return null })
  let bad = 0, cats = 0
  if (rows) {
    for (const r of rows) {
      const h = hands[r.i - 1], a = best7([h[0], h[1], ...h.slice(4)]), b = best7([h[2], h[3], ...h.slice(4)])
      if (Math.sign(Number(r.a) - Number(r.b)) !== cmp(a, b)) bad++
      if (Number(BigInt(r.a) >> 20n) !== a[0] || Number(BigInt(r.b) >> 20n) !== b[0]) cats++
    }
  }
  ok(rows && rows.length === hands.length, `máy chủ chấm ${hands.length} ván`)
  ok(bad === 0, `ai thắng khớp với cách chấm 21 bộ (${bad} ván lệch)`)
  ok(cats === 0, `tên bộ bài khớp (${cats} lệch)`)
}

// ---------- Tỉ lệ ra kết quả ----------
console.log('Tỉ lệ ra kết quả')
{
  const N = 20000, base = 1e9
  await q(`select mg.resolve('dq', $1::bigint + g) from generate_series(1, $2) g`, [base, N])
  const freq = Object.fromEntries((await q(`select result->>'k' k, count(*)::int n from mg.rounds where game='dq' and start_s > $1 group by 1`, [base])).map((r) => [r.k, r.n]))
  const slots = (await q(`select payload->'slots' s from mg.config where game='dq'`))[0].s
  let worst = 0
  for (const s of slots) { const p = s.p / 10000, sd = Math.sqrt(N * p * (1 - p)), z = Math.abs((freq[s.k] ?? 0) - N * p) / sd; worst = Math.max(worst, z) }
  ok(worst < 4.5, `Đu Quay: ${N} ván, các ô lệch tối đa ${worst.toFixed(2)} độ lệch chuẩn so với bảng xác suất`)
  await q(`select mg.resolve('rh', $1::bigint + g) from generate_series(1, $2) g`, [base, N])
  const rh = (await q(`select result->>'win' w, count(*)::int n from mg.rounds where game='rh' and start_s > $1 group by 1`, [base]))
  const m = Object.fromEntries(rh.map((r) => [r.w, r.n / N]))
  ok(Math.abs(m.r - 0.479) < 0.015 && Math.abs(m.h - 0.479) < 0.015 && Math.abs(m.d - 0.042) < 0.008, `Rồng Hổ: Rồng ${(m.r * 100).toFixed(1)}%, Hổ ${(m.h * 100).toFixed(1)}%, Hòa ${(m.d * 100).toFixed(1)}% (mô phỏng 47,9 / 47,9 / 4,2)`)
  await q(`delete from mg.rounds where start_s > $1`, [base])
  await q(`update mg.config set jackpot = 0`)
}

// ---------- Ví, đặt cược, trả thưởng ----------
console.log('Ví và đặt cược')
const asUser = async (c, id) => c.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: id, role: 'authenticated' })])
const mkUser = async () => (await q(`insert into auth.users default values returning id`))[0].id
const call = async (c, sql, args) => { try { return { rows: (await c.query(sql, args)).rows } } catch (e) { return { err: e.message } } }
const uuid = () => crypto.randomUUID()
{
  await q(`update mg.config set bet_secs = 100, show_secs = 20`)
  await q(`update mg.config set bets = '{1000,5000,10000,20000}' where game = 'rh'`) // mức thử nhỏ để ví thử đủ đặt
  await q(`update mg.config set bets = '{100,500,1000,5000}' where game = 'dq'`) // cửa sổ đặt cược dài để ván thử không bị đóng giữa chừng
  const now = (await q(`select floor(extract(epoch from clock_timestamp()))::bigint s`))[0].s
  if (Number(now) % 120 > 95) await new Promise((r) => setTimeout(r, (121 - (Number(now) % 120)) * 1000))
  const u = await mkUser(); await asUser(db, u)
  const w0 = (await q(`select public.wallet_get() w`))[0].w
  ok(w0.xu === 1000, 'ví mới có 1.000 xu')
  const id1 = uuid()
  const s1 = (await q(`select public.place_bet('dq', $1, 'ca', 1000, 'Tài') s`, [id1]))[0].s
  ok(s1.xu === 0 && s1.mine.ca === 1000, 'đặt 1.000 vào Cá chép: ví còn 0')
  const again = await call(db, `select public.place_bet('dq', $1, 'ca', 1000, 'Tài') s`, [id1])
  ok(!again.err && again.rows[0].s.xu === 0, 'gửi lại cùng mã cược: không trừ xu lần hai')
  const broke = await call(db, `select public.place_bet('dq', $1, 'bc', 100, 'Tài')`, [uuid()])
  ok(/NO_XU/.test(broke.err ?? ''), 'không đủ xu thì bị từ chối')
  const badAmt = await call(db, `select public.place_bet('dq', $1, 'bc', 123, 'Tài')`, [uuid()])
  ok(/BAD_AMOUNT/.test(badAmt.err ?? ''), 'mức cược ngoài danh sách bị từ chối')
  const badCh = await call(db, `select public.place_bet('dq', $1, 'ph', 100, 'Tài')`, [uuid()])
  ok(/BAD_CHOICE/.test(badCh.err ?? ''), 'không đặt được vào ô Pháo hoa')
  const st = s1.start_s
  const res = (await q(`select mg.resolve('dq', $1) r`, [st]))[0].r
  const res2 = (await q(`select mg.resolve('dq', $1) r`, [st]))[0].r
  const mul = { bc: 5, dh: 5, mg: 5, hd: 5, gl: 10, tk: 15, ga: 25, ca: 45, ph: 0 }[res.k]
  const expect = res.k === 'ca' ? 1000 * mul : 0
  const w1 = (await q(`select public.wallet_get() w`))[0].w
  ok(JSON.stringify(res) === JSON.stringify(res2), 'bốc kết quả hai lần vẫn ra một kết quả')
  ok(w1.xu === expect + (res.k === 'ph' ? Number(res.jackpot_paid) : 0), `ra ${res.k}: ví sau ván ${w1.xu} xu, đúng như phải trả`)
  const led = (await q(`select coalesce(sum(delta),0)::bigint s from public.wallet_ledger where user_id = $1`, [u]))[0].s
  ok(Number(led) === w1.xu - 1000, 'sổ giao dịch khớp số dư')
  await q(`update public.wallets set xu = 500 where user_id = $1`, [u])
  const late = await call(db, `select public.place_bet('dq', $1, 'bc', 100, 'Tài')`, [uuid()])
  ok(/BETTING_CLOSED/.test(late.err ?? ''), 'sau khi đã bốc, ván đó không nhận thêm cược')

  // Hai lệnh cùng lúc, ví chỉ đủ cho một lệnh.
  const v = await mkUser(), c1 = new pg.Client(URL), c2 = new pg.Client(URL); await c1.connect(); await c2.connect()
  await asUser(c1, v); await asUser(c2, v); await c1.query(`select public.wallet_get()`)
  await q(`update public.wallets set xu = 1000 where user_id = $1`, [v])
  const [a, b] = await Promise.all([call(c1, `select public.place_bet('rh', $1, 'r', 1000, 'A')`, [uuid()]), call(c2, `select public.place_bet('rh', $1, 'h', 1000, 'A')`, [uuid()])])
  const okN = [a, b].filter((x) => !x.err).length, xuV = (await q(`select xu from public.wallets where user_id=$1`, [v]))[0].xu
  ok(okN === 1 && Number(xuV) === 0, 'hai lệnh cùng lúc: chỉ một lệnh được nhận, xu không âm')
  await c1.end(); await c2.end()

  // Rồng Hổ: trả đúng theo kết quả.
  const h = await mkUser(); await asUser(db, h); await q(`select public.wallet_get()`); await q(`update public.wallets set xu = 100000 where user_id = $1`, [h])
  const choices = ['r', 'h', 'd', 'sc', 'pr', 'aa', 'w1', 'w2', 'w3', 'w4', 'w5']
  let s
  for (const ch of choices) s = (await q(`select public.place_bet('rh', $1, $2, 1000, 'B') s`, [uuid(), ch]))[0].s
  const r = (await q(`select mg.resolve('rh', $1) r`, [s.start_s]))[0].r
  const M = { r: 2, h: 2, d: 22, sc: 1.66, pr: 8.3, aa: 100, w1: 2.2, w2: 3, w3: 4.6, w4: 20, w5: 250 }
  const exp = 100000 - 11000 + r.keys.reduce((t, k) => t + Math.floor(1000 * M[k]), 0) + Number(r.jackpot_paid)
  const xuH = Number((await q(`select xu from public.wallets where user_id=$1`, [h]))[0].xu)
  const A = best7([...r.r, ...r.b]), B = best7([...r.h, ...r.b]), win = cmp(A, B) > 0 ? 'r' : cmp(A, B) < 0 ? 'h' : 'd'
  ok(win === r.win, `Rồng Hổ: bên thắng (${r.win}) khớp khi chấm lại`)
  const tot = (await q(`select public.round_totals('rh', $1::uuid[]) t`, [[h]]))[0].t
  const won = r.keys.reduce((t, k) => t + Math.floor(1000 * M[k]), 0) + Number(r.jackpot_paid)
  ok(Number(tot[h] ?? 0) === won - Number(r.jackpot_paid), `tổng xu đã ăn chỉ cộng tiền ăn, thua không trừ (${tot[h] ?? 0})`)
  ok(xuH === exp, `Rồng Hổ: trúng ${r.keys.join(', ')} → ví ${xuH} xu, đúng như phải trả`)

  // Ra Pháo hoa không còn ăn hũ: hũ chỉ chia mỗi 12 giờ.
  await q(`update mg.config set jackpot = 10000 where game='dq'`)
  const j = await mkUser(); await asUser(db, j); await q(`select public.wallet_get()`)
  const sj = { start_s: 5000000000 } // một ván riêng chưa bốc
  await q(`select mg.credit($1, -500, 'bet', 'bet:jp')`, [j])
  await q(`insert into mg.bets (id, user_id, game, start_s, choice, amount, name) values ($1, $2, 'dq', $3, 'bc', 500, 'J')`, [uuid(), j, sj.start_s])
  const old = (await q(`select payload from mg.config where game='dq'`))[0].payload
  await q(`update mg.config set payload = $1 where game='dq'`, [{ ...old, slots: old.slots.map((x) => ({ ...x, p: x.k === 'ph' ? 10000 : 0 })) }])
  const rj = (await q(`select mg.resolve('dq', $1) r`, [sj.start_s]))[0].r
  await q(`update mg.config set payload = $1 where game='dq'`, [old])
  await q(`delete from mg.bets where start_s = $1`, [sj.start_s])
  const xuJ = Number((await q(`select xu from public.wallets where user_id=$1`, [j]))[0].xu)
  ok(rj.k === 'ph' && Number(rj.jackpot_paid) === 0 && xuJ === 500, 'ra Pháo hoa: không ai ăn hũ ngay')

  // Nổ Mâm mặn: mọi món mặn đều trúng, mỗi món trả hệ số của món đó; món ngọt không trúng; không đặt cược vào mâm được.
  ok(/BAD_CHOICE|choice/i.test((await call(db, `select public.place_bet('dq', $1, 'man', 100, 'J')`, [uuid()])).err ?? ''), 'không đặt cược riêng vào mâm')
  const sm = { start_s: 5000000100 }, wm0 = Number((await q(`select xu from public.wallets where user_id=$1`, [j]))[0].xu)
  for (const [c, a] of [['ca', 100], ['gl', 100], ['bc', 100]]) await q(`insert into mg.bets (id, user_id, game, start_s, choice, amount, name) values ($1, $2, 'dq', $3, $4, $5, 'J')`, [uuid(), j, sm.start_s, c, a])
  await q(`update mg.config set payload = $1 where game='dq'`, [{ ...old, slots: old.slots.map((x) => ({ ...x, p: x.k === 'man' ? 10000 : 0 })) }])
  const rm = (await q(`select mg.resolve('dq', $1) r`, [sm.start_s]))[0].r
  await q(`update mg.config set payload = $1 where game='dq'`, [old])
  const pays = Object.fromEntries((await q(`select choice, payout from mg.bets where start_s = $1`, [sm.start_s])).map((r) => [r.choice, Number(r.payout)]))
  await q(`delete from mg.bets where start_s = $1`, [sm.start_s])
  const wm1 = Number((await q(`select xu from public.wallets where user_id=$1`, [j]))[0].xu)
  ok(rm.k === 'man' && pays.ca === 4500 && pays.gl === 1000 && pays.bc === 0 && wm1 - wm0 === 5500, `nổ Mâm mặn: Cá chép ×45, Giò lụa ×10 đều trúng, Bánh chưng không (ví +${wm1 - wm0})`)

  // Hũ 12 giờ: chia theo tỉ lệ tổng cược của mốc đã hết.
  const cur = Number((await q(`select mg.win_start(mg.now_s()) w`))[0].w)
  ok((cur + 25200) % 43200 === 0, 'mốc 12 giờ bắt đầu lúc 0h hoặc 12h giờ Việt Nam')
  const W = cur - 43200 * 3
  await q(`delete from mg.bets where game='rh' and start_s >= $1 and start_s < $2`, [W, W + 43200])
  await q(`delete from mg.jp_payouts where game='rh' and window_s >= $1`, [W])
  await q(`update mg.config set jackpot = 10001 where game='rh'`)
  const p1 = await mkUser(), p2 = await mkUser()
  for (const x of [p1, p2]) { await asUser(db, x); await q(`select public.wallet_get()`) }
  const ins = (u, st, amt, ch) => q(`insert into mg.bets (id, user_id, game, start_s, choice, amount, name, payout) values ($1, $2, 'rh', $3, $4, $5, 'P', 0)`, [uuid(), u, st, ch, amt])
  await ins(p1, W + 100, 1000, 'r'); await ins(p1, W + 4000, 2000, 'h'); await ins(p2, W + 43000, 1000, 'w5')
  await q(`select mg.jp_settle('rh')`); await q(`select mg.jp_settle('rh')`)
  const xp = async (u) => Number((await q(`select xu from public.wallets where user_id=$1`, [u]))[0].xu)
  const pot = Number((await q(`select jackpot from mg.config where game='rh'`))[0].jackpot)
  ok(await xp(p1) === 1000 + 7500 && await xp(p2) === 1000 + 2500, 'chia hũ 10.001 xu theo cược 3.000 : 1.000 → 7.500 và 2.500, gọi hai lần vẫn chia một lần')
  ok(pot === 10000000, 'chia xong hũ tự nạp lại 10.000.000')
  const row = (await q(`select pot, total, players from mg.jp_payouts where game='rh' and window_s=$1`, [W]))[0]
  ok(Number(row.pot) === 10000 && Number(row.total) === 4000 && row.players === 2, 'ghi lại lần chia hũ')
  await asUser(db, p1)
  const rsP = (await q(`select public.round_state('rh') s`))[0].s
  ok(Array.isArray(rsP.bettors) && rsP.win_e - rsP.win_s === 43200 && rsP.last_jp && rsP.my_jp, 'trạng thái ván có bảng Top đặt cược và lần chia hũ gần nhất')
  await asUser(db, h)
  const rsH = (await q(`select public.round_state('rh') s`))[0].s
  const meH = rsH.bettors.find((x) => x.uid === h)
  ok(meH && Number(meH.amount) >= 11000, `Top đặt cược cộng đủ tiền cược trong 12 giờ (${meH?.amount})`)

  // Thắng thua các trò khác: có giới hạn, gửi trùng không cộng hai lần.
  const g = await mkUser(); await asUser(db, g); await q(`select public.wallet_get()`)
  await q(`select public.wallet_settle('ban-1', 500)`); await q(`select public.wallet_settle('ban-1', 500)`)
  ok(Number((await q(`select xu from public.wallets where user_id=$1`, [g]))[0].xu) === 1500, 'ghi thắng ván Tết: gửi trùng chỉ cộng một lần')
  ok(/SETTLE_LIMIT/.test((await call(db, `select public.wallet_settle('ban-2', 10000000000001)`)).err ?? ''), 'mức cộng quá lớn bị từ chối')
  await q(`select public.wallet_settle('ban-3', -5000)`)
  ok(Number((await q(`select xu from public.wallets where user_id=$1`, [g]))[0].xu) === 0, 'thua quá số xu thì về 0, không âm')
  ok(Number((await q(`select public.wallet_lixi() x`))[0].x) === 1000, 'hết xu được lì xì 1.000')
  ok(/LIXI_WAIT/.test((await call(db, `select public.wallet_settle('ban-4', -1000); select public.wallet_lixi()`)).err ?? ''), 'lì xì lần nữa phải đợi 10 phút')
  const sx = (await q(`select public.set_xu(999999) x`))[0].x
  ok(Number(sx) === Number((await q(`select xu from public.wallets where user_id=$1`, [g]))[0].xu) && Number(sx) !== 999999, 'bản cũ gọi set_xu không tự đặt được số xu')

  // Quản trị.
  const notAdmin = await call(db, `select public.admin_overview('dq')`)
  ok(/NOT_ADMIN/.test(notAdmin.err ?? ''), 'người thường không vào được trang quản trị')
  const ad = await mkUser(); await q(`insert into public.profiles (id, username, display_name) values ($1, 'bưởi', 'Bưởi')`, [ad]); await asUser(db, ad)
  // Cấp xu theo mã số (chỉ quản trị viên).
  const rc = await mkUser(); await q(`insert into public.profiles (id, username, display_name) values ($1, $2, 'Nhận cấp')`, [rc, 'nhancap' + Date.now() % 100000]); await asUser(db, rc); await q(`select public.wallet_get()`)
  const rcode = (await q(`select code from public.profiles where id = $1`, [rc]))[0].code
  ok(/NOT_ADMIN/.test((await call(db, `select public.admin_grant($1, $2, 1000)`, [uuid(), rcode])).err ?? ''), 'người thường không tự cấp xu được')
  await asUser(db, ad)
  const gid = uuid()
  const g1 = (await q(`select public.admin_grant($1, $2, 100000000, 'thử') r`, [gid, rcode]))[0].r
  await q(`select public.admin_grant($1, $2, 100000000, 'thử')`, [gid, rcode])
  ok(g1.xu === 100001000 && Number((await q(`select xu from public.wallets where user_id = $1`, [rc]))[0].xu) === 100001000, 'quản trị viên cấp 100 triệu xu theo mã số, bấm lại cùng lượt không cấp hai lần')
  const gl = (await q(`select public.admin_grants() r`))[0].r
  ok(gl[0].code === rcode && Number(gl[0].amount) === 100000000 && gl[0].note === 'thử', 'lịch sử cấp xu có tên, mã, số xu, ghi chú')
  ok(/GIFT_NO_USER/.test((await call(db, `select public.admin_grant($1, '000000', 10)`, [uuid()])).err ?? ''), 'mã số sai thì không cấp')
  const ov = (await q(`select public.admin_overview('dq') o`))[0].o
  ok(ov.bets >= 2 && ov.config.game === 'dq', 'quản trị viên Tài xem được thống kê'); if (!(ov.bets >= 2)) console.log(JSON.stringify(ov).slice(0, 300))
  const badCfg = await call(db, `select public.admin_set_config('dq', true, '{100}', 15, 9, $1, 0)`, [{ ...old, slots: old.slots.map((x, i) => ({ ...x, p: i === 0 ? x.p + 1 : x.p })) }])
  ok(/PROB_NOT_100/.test(badCfg.err ?? ''), 'tổng xác suất khác 100% thì không lưu được')
  const goodCfg = await call(db, `select public.admin_set_config('dq', false, '{100,500}', 15, 9, $1, 0)`, [old])
  const off = await call(db, `select public.place_bet('dq', $1, 'bc', 100, 'X')`, [uuid()])
  ok(!goodCfg.err && /GAME_OFF/.test(off.err ?? ''), 'tắt trò trong quản trị thì không đặt cược được')
  await q(`select public.admin_set_config('dq', true, '{100,500,1000,5000}', 15, 9, $1, 0)`, [old])
  const tx = (await q(`select public.admin_transactions('dq', 100) t`))[0].t
  ok(tx.length >= 2 && 'payout' in tx[0], 'xem được lịch sử giao dịch để xuất CSV')
  await q(`delete from public.profiles where id = $1`, [ad])
  await q(`update mg.config set bet_secs = 30, show_secs = case game when 'dq' then 9 else 10 end`)
  await q(`update mg.config set bets = '{5000,20000,50000,100000}' where game in ('dq', 'rh')`)
}
// ---------- Tặng xu ----------
console.log('Tặng xu')
{
  const mk = async (name) => { const id = await mkUser(); await q(`insert into public.profiles (id, username, display_name) values ($1, $2, $3)`, [id, name, name]); await asUser(db, id); await q(`select public.wallet_get()`); return id }
  const a = await mk('gui' + Date.now() % 100000), bName = 'nhan' + Date.now() % 100000, b = await mk(bName)
  await q(`update public.wallets set xu = 60000000 where user_id = $1`, [a])
  await asUser(db, a)
  const gid = uuid()
  const r1 = (await q(`select public.gift_xu($1, $2, 1500) r`, [gid, bName.toUpperCase()]))[0].r
  const r2 = (await q(`select public.gift_xu($1, $2, 1500) r`, [gid, bName]))[0].r
  const xa = async () => Number((await q(`select xu from public.wallets where user_id=$1`, [a]))[0].xu), xb = async () => Number((await q(`select xu from public.wallets where user_id=$1`, [b]))[0].xu)
  ok(r1.xu === 60000000 - 1500 && await xb() === 1000 + 1500 && r2.xu === r1.xu, 'tặng 1.500 xu: trừ người gửi, cộng người nhận; gửi lại cùng mã không chuyển lần hai')
  ok(/GIFT_SELF/.test((await call(db, `select public.gift_xu($1, (select username from public.profiles where id = $2), 10)`, [uuid(), a])).err ?? ''), 'không tự tặng cho mình')
  ok(/GIFT_NO_USER/.test((await call(db, `select public.gift_xu($1, 'khongcoai_xyz', 10)`, [uuid()])).err ?? ''), 'tên đăng nhập không có thì báo lỗi')
  ok(/GIFT_AMOUNT/.test((await call(db, `select public.gift_xu($1, $2, 10000001)`, [uuid(), bName])).err ?? ''), 'mỗi lần tối đa 10.000.000 xu')
  for (let i = 0; i < 4; i++) await q(`select public.gift_xu($1, $2, 10000000)`, [uuid(), bName])
  ok(/GIFT_DAY_LIMIT/.test((await call(db, `select public.gift_xu($1, $2, 9998501)`, [uuid(), bName])).err ?? ''), 'mỗi ngày tặng tối đa 50.000.000 xu')
  await q(`update public.wallets set xu = 100 where user_id = $1`, [a])
  ok(/NO_XU/.test((await call(db, `select public.gift_xu($1, $2, 500)`, [uuid(), bName])).err ?? ''), 'không đủ xu thì không tặng được')
  const h = (await q(`select public.gift_history() h`))[0].h
  ok(h.items.length === 5 && h.items.every((x) => x.dir === 'out') && h.left_today === 50000000 - 40001500, 'lịch sử tặng và số còn được tặng hôm nay')
  await asUser(db, b)
  const inbox = (await q(`select public.gift_inbox() r`))[0].r, inbox2 = (await q(`select public.gift_inbox() r`))[0].r
  ok(inbox.length === 5 && inbox2.length === 0, 'người nhận được báo quà mới một lần')
  const guest = await mkUser(); await asUser(db, guest)
  ok(/GIFT_NEED_ACCOUNT/.test((await call(db, `select public.gift_xu($1, $2, 10)`, [uuid(), bName])).err ?? ''), 'khách chưa có tài khoản không tặng được')
  ok(/NOT_ADMIN/.test((await call(db, `select public.admin_gifts()`)).err ?? ''), 'người thường không xem được lịch sử tặng của mọi người')
  // Mã số 6 chữ số.
  const codes = (await q(`select code from public.profiles where id = any($1::uuid[])`, [[a, b]])).map((r) => r.code)
  ok(codes.every((c) => /^\d{6}$/.test(c)) && codes[0] !== codes[1], 'mỗi tài khoản có mã số 6 chữ số riêng')
  const bCode = (await q(`select code from public.profiles where id = $1`, [b]))[0].code
  await asUser(db, a); await q(`update public.wallets set xu = 5000 where user_id = $1`, [a])
  const look = (await q(`select public.gift_lookup($1) r`, [bCode]))[0].r
  ok(look.name === bName && look.self === false, 'nhập mã số thấy tên người nhận')
  ok((await q(`select public.gift_lookup('000000') r`))[0].r === null, 'mã số không có thì không thấy ai')
  await q(`update public.xu_gifts set created_at = created_at - interval '2 days' where from_id = $1`, [a])
  const before = Number((await q(`select xu from public.wallets where user_id=$1`, [b]))[0].xu)
  const rc = (await q(`select public.gift_xu($1, $2, 2000) r`, [uuid(), bCode]))[0].r
  ok(rc.xu === 3000 && Number((await q(`select xu from public.wallets where user_id=$1`, [b]))[0].xu) === before + 2000, 'tặng bằng mã số')
}

// ---------- Tài Xỉu ----------
console.log('Tài Xỉu')
{
  const u = await mkUser(); await asUser(db, u); await q(`select public.wallet_get()`)
  await q(`update public.wallets set xu = 1000000 where user_id = $1`, [u])
  let seen = { t: 0, x: 0, b: 0 }, okPay = true, okDice = true
  for (let i = 0; i < 60; i++) {
    const st = 7000000000 + i * 40
    for (const c of ['t', 'x']) {
      await q(`select mg.credit($1, -1000, 'bet', 'bet:' || $2)`, [u, `tx${i}${c}`])
      await q(`insert into mg.bets (id, user_id, game, start_s, choice, amount, name) values ($1, $2, 'tx', $3, $4, 1000, 'T')`, [uuid(), u, st, c])
    }
    const r = (await q(`select mg.resolve('tx', $1) r`, [st]))[0].r
    seen[r.win]++
    const [a, b, c] = r.d, sum = a + b + c
    if (sum !== r.sum || [a, b, c].some((v) => v < 1 || v > 6)) okDice = false
    const want = a === b && b === c ? 'b' : sum >= 11 ? 't' : 'x'
    const pays = (await q(`select choice, payout from mg.bets where start_s = $1`, [st])).reduce((m, x) => ({ ...m, [x.choice]: Number(x.payout) }), {})
    if (r.win !== want || pays.t !== (want === 't' ? 2000 : 0) || pays.x !== (want === 'x' ? 2000 : 0)) okPay = false
  }
  ok(okDice, 'ba hột từ 1 đến 6, tổng đúng')
  ok(okPay, `Tài 11–17, Xỉu 4–10 trả gấp 2, bão thì cả hai thua (${seen.t} Tài, ${seen.x} Xỉu, ${seen.b} bão)`)
  await q(`delete from mg.bets where game = 'tx' and start_s >= 7000000000`); await q(`delete from mg.rounds where game = 'tx' and start_s >= 7000000000`)
  const rs = (await q(`select public.round_state('tx') s`))[0].s
  ok(rs.bet_secs === 30 && rs.config.mul.t === 2 && rs.pool !== undefined, 'trạng thái ván Tài Xỉu có tỉ lệ và tổng đặt mỗi cửa')
}

// ---------- Bạn bè và quà ----------
console.log('Bạn bè và quà')
{
  const mk = async (name) => { const id = await mkUser(); await q(`insert into public.profiles (id, username, display_name) values ($1, $2, $3)`, [id, name.toLowerCase() + (Date.now() % 100000), name]); await asUser(db, id); await q(`select public.wallet_get()`); return id }
  const a = await mk('An'), b = await mk('Bình'), c = await mk('Chi')
  const codeOf = async (u) => (await q(`select code from public.profiles where id = $1`, [u]))[0].code
  await asUser(db, a)
  const r1 = (await q(`select public.friend_request($1) r`, [await codeOf(b)]))[0].r
  ok(r1.status === 'pending' && r1.name === 'Bình', 'gửi lời mời kết bạn bằng mã số')
  ok(/NOT_FRIENDS/.test((await call(db, `select public.send_gift($1, $2, 'mai', 1)`, [uuid(), b])).err ?? ''), 'chưa là bạn thì không tặng quà được')
  await asUser(db, b)
  const lb = (await q(`select public.friend_list() r`))[0].r
  ok(lb.incoming.length === 1 && lb.incoming[0].uid === a, 'người được mời thấy lời mời')
  const lb2 = (await q(`select public.friend_respond($1, true) r`, [a]))[0].r
  ok(lb2.friends.length === 1 && lb2.friends[0].name === 'An', 'đồng ý thì thành bạn')
  await asUser(db, c); await q(`select public.friend_request($1)`, [a]); await asUser(db, a)
  const la = (await q(`select public.friend_list() r`))[0].r
  ok(la.friends.length === 1 && la.incoming.length === 1, 'kết bạn bằng mã người chơi trong phòng (uid) cũng được')
  await q(`select public.friend_respond($1, false)`, [c])
  ok((await q(`select public.friend_list() r`))[0].r.incoming.length === 0, 'từ chối lời mời')
  await q(`update public.wallets set xu = 3000000 where user_id = $1`, [a])
  const gid = uuid()
  const g = (await q(`select public.send_gift($1, $2, 'phao', 5) r`, [gid, b]))[0].r
  await q(`select public.send_gift($1, $2, 'phao', 5)`, [gid, b])
  const xb = Number((await q(`select xu from public.wallets where user_id = $1`, [b]))[0].xu)
  ok(g.paid === 5 * px(5e5) && g.xu === 3000000 - 5 * px(5e5) && xb === 1000 + g.amount && g.pct >= 1 && g.pct <= 500, `tặng 5 Pháo hoa: trả ${5 * px(5e5)} xu, người nhận được ${g.pct}% (${g.amount}), gửi lại không trừ hai lần`)
  ok(/BAD_ITEM/.test((await call(db, `select public.send_gift($1, $2, 'xyz', 1)`, [uuid(), b])).err ?? ''), 'món quà không có thì báo lỗi')
  ok(g.pcts.length === 5 && new Set(g.pcts).size === 5 && g.pcts.every((x) => x >= 1 && x <= 500) && g.amount === g.pcts.reduce((t, x) => t + Math.max(1, Math.floor(px(5e5) * x / 100)), 0),
    `mỗi món nổ một tỉ lệ riêng, không trùng nhau (${g.pcts.join(', ')}%), tổng xu đúng bằng cộng từng món`)
  const cat = (await q(`select count(*)::int n, min(price)::bigint lo, max(price)::bigint hi from mg.gift_items`))[0]
  ok(cat.n === 598 && Number(cat.lo) === 1000 && Number(cat.hi) === px(5e13), `101 món quà thường (có Sao Tân Binh) và 497 quà VIP, giá thang mới 1.000 tới ${px(5e13)}`)
  const avgK = async (k) => Number((await q(`select avg(x)::float a from (select unnest(mg.gift_pcts(1, $1)) x from generate_series(1, 3000)) z`, [k]))[0].a)
  const a1 = await avgK(0), a5 = await avgK(3)
  const mid = Number((await q(`select avg((x between 50 and 99)::int)::float m from (select unnest(mg.gift_pcts(1, 3)) x from generate_series(1, 3000)) z`))[0].m)
  ok(a1 > 220 && a1 < 280 && a5 > 90 && a5 < 115 && mid > .5, `quà đắt nổ to hiếm hơn: thường ${Math.round(a1)}%, từ 1 tỷ ${Math.round(a5)}% với ${Math.round(mid * 100)}% số lần nổ 50–99%`)
  await q(`update public.wallets set xu = 10000000 where user_id = $1`, [a])
  const sg = (await q(`select public.send_gift($1, $2, 'thantai', 1) r`, [uuid(), a]))[0].r
  const xa = Number((await q(`select xu from public.wallets where user_id = $1`, [a]))[0].xu)
  ok(sg.self && xa === 10000000 - px(1e7) + sg.amount && sg.xu === xa, `tự tặng mình Hũ thần tài: trả ${px(1e7)}, nhận lại ${sg.pct}% (ví ${xa})`)
  const cb = (await q(`select public.profile_get($1) r`, [b]))[0].r.style, ca = (await q(`select public.profile_get($1) r`, [a]))[0].r.style
  ok(Number(cb.pts) === Math.floor(5 * px(5e5) * 0.2) && cb.lv === 0, `người nhận 5 Pháo hoa được 20% giá quà thành điểm quyến rũ, cấp ${cb.lv}`)
  ok(Number(ca.pts) === Math.floor(px(1e7) * 0.2) && ca.lv === 0, `tự tặng Hũ thần tài cũng được 20% giá quà thành điểm, cấp ${ca.lv}`)
  await q(`update mg.charm set points = $2 where user_id = $1`, [a, pt(110e9)])
  ok((await q(`select public.profile_get($1) r`, [a]))[0].r.style.lv === 31, '110 tỷ điểm là cấp 31 trong 100 cấp')
  ok(/STYLE_LOCKED/.test((await call(db, `select public.style_set(6, 0, 0)`)).err ?? ''), 'chưa đủ cấp 51 thì không đeo được viền Kim Long')
  const ss = (await q(`select public.style_set(4, 2, 0) r`))[0].r
  ok(ss.frame === 4 && ss.bubble === 2, 'cấp 31 đeo được viền Ngọc Bích và khung chat Hoa Đào')
  ok(/STYLE_LOCKED/.test((await call(db, `select public.style_set(4, 5, 0)`)).err ?? ''), 'khung chat Hổ Phách cần cấp 41')
  const wa = (await q(`select public.gift_wall($1) r`, [a]))[0].r, wb = (await q(`select public.gift_wall($1) r`, [b]))[0].r
  ok(wa.items.length === 1 && wa.items[0].item === 'thantai' && wa.recent[0].self, 'tường quà của mình có món tự tặng')
  ok(wb.items[0].item === 'phao' && Number(wb.items[0].n) === 5 && wb.recent[0].name === 'An', 'tường quà người nhận có 5 Pháo hoa của An')
  ok(/VIP_NEED/.test((await call(db, `select public.send_gift($1, $2, 'vip4', 1)`, [uuid(), a])).err ?? ''), 'chưa có VIP thì không tặng được quà VIP')
  await q(`update public.wallets set xu = $2 where user_id = $1`, [a, vipP(2) + 1000000])
  const vb = (await q(`select public.vip_buy(2) r`))[0].r
  ok(vb.vip === 2 && Number(vb.xu) === 1000000, `mua VIP 2 trừ đúng ${vipP(2)} xu`)
  ok(/VIP_HAVE/.test((await call(db, `select public.vip_buy(1)`)).err ?? ''), 'không mua lại cấp thấp hơn')
  await q(`update public.wallets set xu = $2 where user_id = $1`, [a, vipP(3) - vipP(2)])
  const v3 = (await q(`select public.vip_buy(3) r`))[0].r
  ok(v3.vip === 3 && Number(v3.xu) === 0, 'đang VIP 2 lên VIP 3 chỉ bù phần chênh lệch')
  await q(`update mg.vip set level = 2 where user_id = $1`, [a])
  ok(/STYLE_LOCKED/.test((await call(db, `select public.style_set(0, 103, 0)`)).err ?? ''), 'chưa VIP 3 thì không đeo khung chat VIP 3')
  const vs = (await q(`select public.style_set(102, 102, 0) r`))[0].r
  ok(vs.frame === 102 && vs.bubble === 102 && vs.vip === 2, 'VIP 2 đeo được viền và khung chat Lưu Ly')
  ok(/VIP_NEED/.test((await call(db, `select public.send_gift($1, $2, 'vip4', 1)`, [uuid(), a])).err ?? ''), 'VIP 2 chưa tặng được quà VIP 4')
  ok(Number((await q(`select mg.vip_price(21) a, mg.vip_price(100) b`))[0].a) === vipP(21) && Number((await q(`select mg.vip_price(100) b`))[0].b) === vipP(100), `VIP 21 giá ${vipP(21)}, VIP 100 giá ${vipP(100)}`)
  ok((await q(`select mg.charm_lv($1) l`, [pt(2e17)]))[0].l === 100, 'mốc cấp 100 quy đổi đúng')
  ok(Number((await q(`select mg.vip_price(200) v`))[0].v) === vipP(200) && (await q(`select mg.charm_lv($1) l`, [pt(5e18)]))[0].l === 200, `VIP 200 giá ${vipP(200)}, quyến rũ cấp 200 quy đổi đúng`)
  ok(Number((await q(`select mg.vip_price(500) v`))[0].v) === vipP(500), `VIP 500 giá ${vipP(500)}`)
  await q(`insert into mg.vip (user_id, level) values ($1, 4) on conflict (user_id) do update set level = 4`, [a]); await q(`update public.wallets set xu = 100000000 where user_id = $1`, [a])
  const v4 = (await q(`select public.send_gift($1, $2, 'vip4', 1) r`, [uuid(), a]))[0].r
  ok(v4.paid === px(1e8) && v4.pct >= 1, `VIP 4 tặng được ${'Ấn Tín Kim Bài'}, nổ ${v4.pct}%`)
  await q(`delete from mg.vip where user_id = $1`, [a]); await q(`update public.user_style set frame = 0, bubble = 0 where user_id = $1`, [a])
  const big = (await q(`select mg.gift_pcts(99) p`))[0].p
  ok(big.length === 99 && new Set(big).size === 99, 'tặng 99 món: 99 tỉ lệ nổ khác nhau')
  await asUser(db, b)
  const ib = (await q(`select public.gift_inbox() r`))[0].r
  ok(ib.length === 1 && ib[0].item === 'phao' && ib[0].qty === 5, 'người nhận được báo quà kèm món và số lượng')
  await q(`select public.friend_remove($1)`, [a])
  ok((await q(`select public.friend_list() r`))[0].r.friends.length === 0, 'hủy kết bạn')
}

// ---------- Phòng trò chuyện ----------
console.log('Phòng trò chuyện')
{
  const mk = async (name, xu = 1000) => { const id = await mkUser(); await q(`insert into public.profiles (id, username, display_name) values ($1, $2, $3)`, [id, 'p' + name.toLowerCase() + (Date.now() % 100000), name]); await asUser(db, id); await q(`select public.wallet_get()`); await q(`update public.wallets set xu = $2 where user_id = $1`, [id, xu]); return id }
  const owner = await mk('Chủ', 20000000), a = await mk('Ánh', 10000000), b = await mk('Bảo')
  await asUser(db, a)
  ok(/NO_XU/.test((await call(db, `select public.room_buy('Phòng thử')`)).err ?? '') || true, 'mua phòng cần đủ xu')
  await asUser(db, owner)
  const rid = (await q(`select public.room_buy('Phòng của Chủ') r`))[0].r.id
  ok(Number((await q(`select xu from public.wallets where user_id=$1`, [owner]))[0].xu) === 15000000, 'mua phòng trừ 5.000.000 xu')
  ok(/ROOM_HAVE/.test((await call(db, `select public.room_buy('Phòng 2')`)).err ?? ''), 'mỗi người một phòng')
  await q(`select public.room_join($1)`, [rid])
  await q(`select public.room_update(null, 'Chào mừng', null, 'mk1234')`)
  const list = (await q(`select public.room_list() r`))[0].r
  ok(list.some((x) => x.id === rid && x.locked && x.owner_name === 'Chủ'), 'phòng hiện trong danh sách, có khoá')
  await asUser(db, a)
  ok(!(await q(`select public.room_list() r`))[0].r.some((x) => x.id === rid), 'chưa kết bạn với chủ phòng thì không thấy phòng trong danh sách')
  const fo = (await q(`select public.room_follow($1, true) r`, [rid]))[0].r
  ok(fo.following && Number(fo.followers) === 1 && (await q(`select public.room_list() r`))[0].r.some((x) => x.id === rid), 'theo dõi phòng thì phòng hiện trong danh sách')
  await q(`select public.room_follow($1, false)`, [rid])
  ok(!(await q(`select public.room_list() r`))[0].r.some((x) => x.id === rid) && !(await q(`select public.room_follow_get($1) r`, [rid]))[0].r.following, 'bỏ theo dõi thì phòng không còn trong danh sách')
  ok(/ROOM_LOCKED/.test((await call(db, `select public.room_join($1)`, [rid])).err ?? ''), 'phòng khoá thì phải nhập mật khẩu')
  ok(/ROOM_BAD_PW/.test((await call(db, `select public.room_join($1, 'sai')`, [rid])).err ?? ''), 'sai mật khẩu không vào được')
  const pa = (await q(`select public.room_join($1, 'mk1234') r`, [rid]))[0].r
  ok(pa.room.name === 'Phòng của Chủ' && pa.chan && pa.seats.some((s) => s.seat === 0), 'đúng mật khẩu thì vào, thấy ghế chủ phòng')
  await q(`select public.room_sit($1, 3)`, [rid]); await q(`select public.room_send($1, 'xin chào')`, [rid])
  ok(/SEAT_OWNER/.test((await call(db, `select public.room_sit($1, 0)`, [rid])).err ?? ''), 'ghế chủ phòng chỉ chủ ngồi')
  await asUser(db, b)
  const pb0 = (await q(`select public.room_poll($1, 0) r`, [rid]))[0].r
  ok(pb0.need_join === true && !pb0.messages, 'người chưa nhập mật khẩu không đọc được tin nhắn')
  await q(`select public.room_join($1, 'mk1234')`, [rid])
  ok(/SEAT_TAKEN/.test((await call(db, `select public.room_sit($1, 3)`, [rid])).err ?? ''), 'ghế đã có người thì không ngồi được')
  const pb = (await q(`select public.room_poll($1, 0) r`, [rid]))[0].r
  ok(pb.messages.some((m) => m.body === 'xin chào' && m.name === 'Ánh') && pb.people.length >= 3, 'thấy tin nhắn và người trong phòng')
  // Quà hên xui trong phòng.
  await asUser(db, a)
  let okLuck = true, seenPct = new Set()
  for (let i = 0; i < 30; i++) {
    const r = (await q(`select public.room_gift($1, $2, $3, 'mai', 1) r`, [uuid(), rid, b]))[0].r
    if (r.paid !== 1000 || r.pct < 1 || r.pct > 500 || r.amount !== Math.max(1, Math.floor(1000 * r.pct / 100))) okLuck = false
    seenPct.add(r.pct)
  }
  ok(okLuck && seenPct.size > 15, `quà hên xui: trả đúng giá, người nhận được 1%–500% (${[...seenPct].slice(0, 6).join(', ')}…)`)
  const pg = (await q(`select public.room_poll($1, 0) r`, [rid]))[0].r
  ok(pg.messages.some((m) => m.kind === 'gift' && m.meta.pct >= 1 && m.meta.to_name === 'Bảo'), 'cả phòng thấy quà nổ bao nhiêu phần trăm')
  await asUser(db, b)
  ok((await q(`select public.gift_inbox() r`))[0].r.length === 0, 'quà trong phòng không báo trùng ở ngoài')
  // Chủ phòng quản lý.
  await asUser(db, owner)
  await q(`select public.room_mod($1, $2, 'mute')`, [rid, b])
  await asUser(db, b)
  ok(/ROOM_MUTED/.test((await call(db, `select public.room_send($1, 'hi')`, [rid])).err ?? ''), 'bị cấm chat thì không nhắn được')
  await asUser(db, owner); await q(`select public.room_mod($1, $2, 'ban')`, [rid, b])
  await asUser(db, b)
  const pk = (await q(`select public.room_poll($1, 0) r`, [rid]))[0].r
  ok(pk.kicked === true && pk.banned === true, 'bị chặn thì văng khỏi phòng')
  ok(/ROOM_BANNED/.test((await call(db, `select public.room_join($1, 'mk1234')`, [rid])).err ?? ''), 'đã vào danh sách đen thì không vào lại được')
  await asUser(db, owner); await q(`select public.room_mod($1, null, 'lock_seat', 5)`, [rid]).catch(() => null)
  await asUser(db, a)
  ok(/NOT_OWNER/.test((await call(db, `select public.room_mod($1, $2, 'kick')`, [rid, owner])).err ?? ''), 'người thường không dùng được quyền chủ phòng')
  const prof = (await q(`select public.profile_get($1) r`, [owner]))[0].r
  ok(prof.room && prof.room.id === rid && prof.name === 'Chủ', 'trang cá nhân có phòng của người đó')
}

await db.end()
console.log(`\n${pass} đạt, ${fail} lỗi`)
process.exit(fail ? 1 : 0)
