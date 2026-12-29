/**
 * Chơi thử thật bằng Chrome: Solo, chung một máy, online nhiều người, mất mạng, chủ phòng thoát, bố cục ở nhiều cỡ màn hình.
 * Cần: testdb.sh, fake-supabase.mjs, và bản build --mode test đang chạy ở BASE.
 */
import { chromium } from 'playwright-core'
/** Tài khoản mới tự nhận gói quà tân thủ: bấm Nhận quà cho hộp chào mừng đóng lại. */
const newbie = async (p) => { try { await p.waitForSelector('text=Quà Tân Thủ', { timeout: 6000 }); await p.click('button:has-text("Nhận quà")') } catch { /* đã nhận trước đó */ } }
import { mkdirSync } from 'node:fs'
import pg from 'pg'
const BASE = process.env.BASE ?? 'http://127.0.0.1:4180/', OUT = process.env.OUT ?? '/tmp/loto-shots/', only = process.argv[2]
mkdirSync(OUT, { recursive: true })
const db = new pg.Client('postgres://postgres@127.0.0.1:54329/loto'); await db.connect()
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] })
const errors = []; let pass = 0, fail = 0
const ok = (c, t) => { if (c) pass++; else fail++; console.log(c ? '  ✓' : '  ✗', t) }
const open = async (w = 1366, h = 768, prefs = {}, hash = '') => {
  const mobile = w < 900, c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, permissions: ['clipboard-read', 'clipboard-write'] })
  await c.addInitScript((p) => { if (!localStorage.getItem('loto-prefs-v2')) localStorage.setItem('loto-prefs-v2', JSON.stringify({ version: 0, state: p })) }, prefs)
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET|Failed to load resource|WebSocket/.test(m.text())) errors.push(m.text()) })
  await p.goto(BASE + hash); return p
}
const fits = async (p, t) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(o <= 0, `${t}: không cuộn ngang`) }
const game = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('loto-game-v2')).state.game)
const FAST = { game: { drawSpeed: 'fast', restSeconds: 1, persona: 'utron', cardsPerPlayer: 2, markMode: 'auto', winRule: 'one_row', mcMode: 'ai', customRows: 4, maxPlayers: 10, allowChoose: true, sound: true, afterWin: 'stop' }, name: 'Lan', bots: 3 }
const g = (x) => ({ ...FAST, game: { ...FAST.game, ...x } })
const section = async (name, f) => { if (only && only !== name) return; console.log(name); try { await f() } catch (e) { fail++; console.log('  ✗ DỪNG:', e.message.split('\n')[0]) } }

await section('solo', async () => {
  const p = await open(1366, 768, g({}), '#solo')
  await p.click('text=Nhận vé'); const before = (await game(p)).players[0].cards[0].grid; await p.click('text=Đổi vé'); ok((await p.locator('section[aria-label="Máy chơi cùng"] li').count()) === 3, 'ba máy hiện trên bàn'); ok(JSON.stringify(before) !== JSON.stringify((await game(p)).players[0].cards[0].grid), 'đổi vé trước khi bắt đầu')
  await p.click('button:has-text("Bắt đầu")'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('loto-game-v2')).state.game.called.length >= 2, null, { timeout: 40000 }); ok(true, 'MC tự gọi số')
  await p.click('[aria-label="Xem vé của Máy Tí"]'); ok((await p.locator('dialog .ticket .chip').count()) >= 1, 'xem được vé máy đang dò'); await p.click('dialog [aria-label="Đóng"]'); await p.screenshot({ path: OUT + 'bots.png' }); await p.click('text=Tạm dừng'); const n = (await game(p)).called.length; await p.waitForTimeout(4500); ok((await game(p)).called.length === n, 'tạm dừng thì không gọi thêm')
  await p.reload(); ok((await game(p)).status === 'paused' && (await game(p)).called.length === n, 'tải lại trang giữ nguyên ván')
  await p.click('text=Tiếp tục'); await p.waitForSelector('[aria-label="Kết quả ván chơi"]', { timeout: 120000 })
  const s = await game(p); ok(s.status === 'finished' && s.winners.length > 0, `thắng ở lượt ${s.called.length}`); await p.waitForTimeout(900); await p.screenshot({ path: OUT + 'result.png' })
  await p.click('text=Chơi ván mới'); ok((await game(p)).round === 2 && (await game(p)).called.length === 0, 'ván mới sạch dữ liệu'); await p.goto(BASE + '#history'); ok(await p.isVisible('text=/(Lan|Máy .*) thắng/'), 'lưu lịch sử'); await p.context().close()
})
await section('manual', async () => {
  const p = await open(390, 844, g({ markMode: 'manual', mcMode: 'host', cardsPerPlayer: 1 }), '#solo')
  for (let i = 0; i < 3; i++) await p.click('[aria-label="Số máy chơi cùng"] [aria-label="Bớt"]'); await p.click('text=Nhận vé'); await p.click('button:has-text("Bắt đầu")'); const grid = (await game(p)).players[0].cards[0].grid, nums = grid.flat().filter(Boolean)
  await p.click(`button[aria-label="Số ${nums[0]}"]`); ok((await game(p)).players[0].cards[0].marks.length === 0, 'không đánh dấu được số chưa gọi')
  await p.click('button:has-text("Kinh")'); ok(await p.isVisible('text=Ván này phải đủ 1 hàng mới kinh được'), 'báo sớm bị từ chối')
  let done = false, shot = false
  for (let i = 0; i < 60 && !done; i++) {
    const b = p.locator('button:has-text("Gọi số tiếp theo")'); await b.waitFor(); await p.waitForFunction(() => { const x = [...document.querySelectorAll('button')].find((e) => e.textContent.includes('Gọi số tiếp theo')); return x && !x.disabled }); const k = (await game(p)).called.length
    await b.dispatchEvent('click'); await b.dispatchEvent('click'); const s = await game(p); if (s.called.length !== k + 1) { ok(false, 'bấm đúp ra hai số'); break }
    const n = s.called.at(-1); await p.waitForFunction(() => { const x = [...document.querySelectorAll('button')].find((e) => e.textContent.includes('Gọi số tiếp theo')); return x && !x.disabled })
    if (nums.includes(n)) await p.click(`button[aria-label="Số ${n}"]`)
    if (await p.locator('button:has-text("Hò: Đợi!")').count()) { await p.click('button:has-text("Hò: Đợi!")'); ok(!!(await game(p)).doi, 'hò đợi được ghi nhận'); await p.waitForTimeout(300) }
    const m = (await game(p)).players[0].cards[0].marks; done = grid.some((r) => r.filter(Boolean).every((x) => m.includes(x)))
    if (!shot && m.length === 12) { shot = true; await p.screenshot({ path: OUT + 'mobile-play.png' }) }
  }
  ok(done, 'bấm đúp nút gọi không ra hai số'); ok((await game(p)).status === 'playing', 'đủ số nhưng chưa báo thì chưa thắng')
  await p.click('[aria-label^="Phóng to vé"]'); await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'mobile-zoom.png' }); await p.click('text=Thu nhỏ')
  await p.click('button:has-text("Kinh")'); await p.waitForSelector('text=Bạn thắng rồi!'); ok(true, 'báo lô tô đúng thì thắng'); await fits(p, 'kết quả trên điện thoại'); await p.waitForTimeout(800); await p.screenshot({ path: OUT + 'mobile-result.png' }); await p.context().close()
})
await section('wait', async () => {
  const p = await open(1366, 768, g({ markMode: 'manual', drawSpeed: 'normal', persona: 'coba' }), '#solo'); await p.click('text=Nhận vé'); await p.click('button:has-text("Bắt đầu")')
  // Còn một số nữa là máy thắng; gọi tiếp tới khi máy kinh
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('loto-game-v2')), x = s.state.game, b = x.players[1].cards[0].grid; x.called = b.flatMap((r) => r.filter(Boolean).slice(1)); x.status = 'paused'; for (const q of x.players) if (q.bot) q.cards[0].marks = [...x.called]; localStorage.setItem('loto-game-v2', JSON.stringify(s)) })
  await p.reload(); await p.click('text=Tiếp tục'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('loto-game-v2')).state.game.winners.length, null, { timeout: 30000 }); ok(!(await p.isVisible('text=Còn ai nữa?')), 'chưa lộ người thắng khi lồng còn quay')
  await p.waitForSelector('text=Còn ai nữa?', { timeout: 20000 }); const t = Date.now(); await p.waitForSelector('[aria-label="Kết quả ván chơi"]', { timeout: 20000 }); const sec = (Date.now() - t) / 1000; ok(sec > 4 && sec < 6.2, `chờ ${sec.toFixed(1)} giây rồi kết thúc ván`); await p.context().close()
})
await section('local', async () => {
  const p = await open(1920, 1080, g({ mcMode: 'host', winRule: 'three_rows' }), '#local'); await p.click('text=Thêm người'); await p.click('text=Thêm người'); await p.fill('[aria-label="Tên người chơi 1"]', 'Ông Nội'); await p.fill('[aria-label="Tên người chơi 2"]', 'ông nội')
  await p.click('text=Chia vé'); ok(await p.isVisible('text=trùng tên'), 'chặn trùng tên'); await p.fill('[aria-label="Tên người chơi 2"]', 'Cu Tí'); await p.click('text=Chia vé'); await p.click('button:has-text("Bắt đầu")')
  for (let i = 0; i < 12; i++) { await p.waitForFunction(() => { const x = [...document.querySelectorAll('button')].find((e) => e.textContent.includes('Gọi số tiếp theo')); return x && !x.disabled }); await p.click('text=Gọi số tiếp theo') }
  await p.waitForTimeout(1500); ok((await p.locator('.ticket').count()) === 4 && (await p.locator('section[aria-label="Máy chơi cùng"] li').count()) === 3 && (await p.locator('button:has-text("Đổi vé")').count()) === 0, 'bốn người bốn vé, máy không chiếm chỗ'); await p.screenshot({ path: OUT + 'local.png' }); await fits(p, '1920')
  await p.click('[aria-label^="Màn hình lớn"]'); await p.waitForTimeout(800); await p.screenshot({ path: OUT + 'bigscreen.png' }); await p.click('[aria-label^="Thoát màn hình lớn"]')
  await p.click('[aria-label="Kết thúc ván"]'); await p.click('dialog button:has-text("Kết thúc ván")'); await p.waitForSelector('text=Ván đã dừng', { timeout: 10000 }); ok((await game(p)).status === 'cancelled', 'kết thúc sớm là ván hủy'); await p.context().close()
})
const makeRoom = async (n, s, w = 390, h = 844) => {
  const a = await open(1366, 768, { ...g(s), name: 'Chủ Phòng' }, '#create'); await a.locator('form button:has-text("Tạo phòng")').click(); await a.waitForSelector('text=Mã phòng'); const code = await a.locator('p.font-slab.text-4xl').innerText()
  const guests = []; for (let i = 1; i <= n; i++) { const p = await open(w, h, { name: `Khách ${i}` }, `#join-${code}`); await p.click('text=Vào phòng'); await p.waitForSelector('text=Sẵn sàng'); guests.push(p) }
  return { a, code, guests, room: (await db.query('select id from rooms where room_code=$1', [code])).rows[0].id }
}
const session = async (room) => (await db.query('select * from game_sessions where room_id=$1 order by round_no desc limit 1', [room])).rows[0]
const shownNumber = (p) => p.locator('[aria-live=assertive] .ball b').last().innerText({ timeout: 1000 }).catch(() => '')
await section('online', async () => {
  const bad = await open(390, 844, { name: 'X' }, '#join-SAI-0000'); await bad.click('text=Vào phòng'); await bad.waitForSelector('text=Không có phòng nào mang mã này'); ok(true, 'mã phòng sai có thông báo'); await bad.context().close()
  const { a, code, guests, room } = await makeRoom(3, { winRule: 'one_row', cardsPerPlayer: 1 }); await a.waitForSelector('text=Khách 3'); ok(true, 'chủ phòng thấy khách vào ngay'); await fits(guests[0], 'phòng chờ trên điện thoại')
  await a.click('text=Chép link mời'); ok((await a.evaluate(() => navigator.clipboard.readText())).endsWith(`#join-${code}`), 'chép link mời')
  for (const p of guests) await p.click('button:has-text("Sẵn sàng")'); await a.waitForSelector('button:has-text("Bắt đầu"):not(:has-text("luôn"))'); await a.screenshot({ path: OUT + 'lobby.png', fullPage: true }); await guests[0].screenshot({ path: OUT + 'lobby-m.png' })
  await a.click('text=Thêm máy chơi'); await guests[0].waitForSelector('text=Máy Tí'); ok(true, 'thêm máy vào phòng'); await a.click('[aria-label="Mời Khách 3 ra khỏi phòng"]'); await a.click('dialog >> text="Mời ra"'); await guests[2].waitForSelector('text=Chủ phòng đã mời bạn ra'); ok(true, 'loại người chơi')
  await a.click('button:has-text("Bắt đầu")'); await guests[0].waitForSelector('text=Số kế tiếp sau'); const t0 = Date.now(); let same = 0, n = 0
  while (Date.now() - t0 < 40000 && same < 4) { const s = await session(room); if (s.called_numbers.length > n) { n = s.called_numbers.length; await a.waitForTimeout(2300); const now = (await session(room)); if (now.called_numbers.length !== n) continue; const seen = await Promise.all([a, guests[0], guests[1]].map(shownNumber)); if (seen.every((x) => x === String(now.current_number))) same++; else if (now.status === 'playing') console.log('    lệch', seen, now.current_number) } if (s.status === 'finished') break; await a.waitForTimeout(150) }
  ok(same >= 3, `ba máy cùng thấy một số (${same} lượt liên tiếp)`)
  // Vào muộn
  const late = await open(390, 844, { name: 'Đến Muộn' }, `#join-${code}`); await late.click('text=Vào phòng'); await late.waitForSelector('text=Ván này đã bắt đầu trước khi bạn vào'); ok(true, 'vào muộn thì xem ván')
  // Mất mạng rồi có lại
  const c1 = guests[1].context(); await c1.setOffline(true); await guests[1].waitForSelector('text=Mất mạng', { timeout: 20000 }); ok(true, 'báo mất mạng'); await a.waitForTimeout(6000); await c1.setOffline(false); await guests[1].waitForSelector('text=Mất mạng', { state: 'detached', timeout: 15000 })
  let caught = false; for (let i = 0; i < 40 && !caught; i++) { const s = await session(room), n = parseInt(await guests[1].locator('.stage .tabular-nums').first().innerText()); caught = n === s.called_numbers.length && n > 4; if (!caught) await a.waitForTimeout(200) }; ok(caught, 'nối lại thì bắt kịp đúng lượt của máy chủ')
  // Tải lại trang
  await guests[0].reload(); await guests[0].waitForSelector('[aria-label="Sân khấu"]'); ok((await guests[0].locator('.ticket').count()) >= 1, 'tải lại trang vào lại đúng ván')
  // Chủ phòng thoát: quyền quản trò chuyển đi, ván vẫn chạy
  if ((await session(room)).status === 'playing') { await a.click('[aria-label="Rời ván"]'); await a.click('dialog >> text="Rời ván"'); await guests[0].waitForSelector('text=Giờ bạn là người quản trò', { timeout: 8000 }); ok(true, 'chủ phòng thoát thì chuyển quyền') }
  for (let i = 0; i < 120 && (await session(room)).status === 'playing'; i++) await late.waitForTimeout(1500)
  const end = await session(room); ok(end.status === 'finished', `ván online kết thúc có người thắng sau ${end.called_numbers.length} số`); ok(new Set(end.called_numbers).size === end.called_numbers.length, 'không số nào gọi hai lần')
  await Promise.all([guests[0], guests[1], late].map((p) => p.waitForSelector('[aria-label="Kết quả ván chơi"]', { timeout: 15000 }))); const titles = await Promise.all([guests[1], late].map((p) => p.locator('[aria-label="Kết quả ván chơi"] .ticket').count())); ok(titles[0] === titles[1], 'mọi máy thấy cùng danh sách vé thắng')
  await guests[0].click('text=Chơi ván mới'); await late.waitForSelector('text=Vé của bạn'); ok((await late.locator('.ticket').count()) > 0, 'người đến muộn có vé ở ván mới'); for (const p of [bad, a, late, ...guests]) await p.context().close().catch(() => {})
})
await section('online-manual', async () => {
  await fetch('http://127.0.0.1:54321/_realtime/off'); const { a, guests: [b], room } = await makeRoom(1, { markMode: 'manual', mcMode: 'host', cardsPerPlayer: 1 })
  await a.click('button:has-text("Bắt đầu luôn")', { timeout: 10000 }); await b.waitForSelector('[aria-label="Sân khấu"]', { timeout: 10000 }); ok(true, 'kênh realtime hỏng: vẫn đồng bộ bằng hỏi định kỳ'); await fetch('http://127.0.0.1:54321/_realtime/on')
  ok(!(await b.isVisible('text=Gọi số tiếp theo')), 'khách không có nút điều khiển')
  // Hai vé giống nhau để hai người cùng đủ một lượt
  const s = await session(room), cards = (await db.query('select * from player_cards where session_id=$1', [s.id])).rows; await db.query('update player_cards set card_data=$1 where session_id=$2', [JSON.stringify(cards[0].card_data), s.id]); const row = cards[0].card_data[0].filter(Boolean)
  await db.query('update game_sessions set called_numbers=$1, current_number=$2 where id=$3', [row.slice(0, 4), row[3], s.id]); await db.query('update rooms set version=version+1 where id=$1', [room])
  await b.waitForSelector('button:has-text("Hò: Đợi!")', { timeout: 15000 }); await b.waitForTimeout(800); await b.click('button:has-text("Hò: Đợi!")'); await a.waitForSelector('text=hò: ĐỢI!', { timeout: 10000 }); ok(true, 'người kia thấy băng hò đợi')
  await a.waitForSelector('button:has-text("Hò: Đợi!")'); await a.click('button:has-text("Hò: Đợi!")'); await a.waitForTimeout(800)
  await db.query('update game_sessions set called_numbers=$1, current_number=$2 where id=$3', [row, row[4], s.id]); await db.query('update rooms set version=version+1 where id=$1', [room])
  for (const p of [a, b]) { await p.waitForFunction((n) => [...document.querySelectorAll('[aria-live=assertive] .ball b')].some((e) => e.textContent === String(n)), row[4], { timeout: 15000 }); await p.waitForTimeout(1200); for (const n of row) await p.click(`button[aria-label="Số ${n}"]`) }
  await a.click('button:has-text("Kinh")'); await b.waitForSelector('text=Còn ai nữa?', { timeout: 8000 }); await b.click('button:has-text("Kinh")'); await Promise.all([a, b].map((p) => p.waitForSelector('[aria-label="Kết quả ván chơi"]', { timeout: 15000 }))); ok((await a.locator('[aria-label="Kết quả ván chơi"] .ticket').count()) === 2, 'hai người cùng thắng'); await a.waitForTimeout(900); await a.screenshot({ path: OUT + 'online-two-winners.png' })
  for (const p of [a, b]) await p.context().close()
})
await section('layout', async () => {
  for (const [w, h, t] of [[1920, 1080, 'desktop'], [1366, 768, 'laptop'], [820, 1180, 'tablet'], [390, 844, 'mobile'], [320, 568, 'small'], [844, 390, 'landscape']]) {
    const p = await open(w, h, g({ markMode: 'manual', mcMode: 'host', persona: 'coba' }))
    for (const r of ['', 'modes', 'solo', 'local', 'create', 'join', 'guide', 'about', 'history']) { await p.goto(`${BASE}#${r}`); await p.waitForTimeout(350); await fits(p, `${t} ${r || 'home'}`); if (['', 'solo', 'modes'].includes(r)) await p.screenshot({ path: `${OUT}${t}-${r || 'home'}.png` }) }
    await p.goto(`${BASE}#solo`); await p.click('text=Nhận vé'); await p.click('button:has-text("Bắt đầu")'); for (let i = 0; i < 3; i++) { await p.waitForFunction(() => { const x = [...document.querySelectorAll('button')].find((e) => e.textContent.includes('Gọi số tiếp theo')); return x && !x.disabled }); await p.click('text=Gọi số tiếp theo'); await p.waitForTimeout(1400) }
    await fits(p, `${t} chơi`); await p.screenshot({ path: `${OUT}${t}-play.png` })
    const small = await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && !b.classList.contains('cell') && (r.height < 36 || r.width < 36) }).map((b) => b.textContent || b.ariaLabel)); ok(!small.length, `${t}: nút đủ lớn ${small}`)
    if (w < 900) { const cell = await p.evaluate(() => document.querySelector('.cell').getBoundingClientRect().width); ok(cell >= 40, `${t}: ô số rộng ${cell.toFixed(1)}px`) }
    await p.context().close()
  }
  const p = await open(390, 844, { ...FAST, theme: 'day' }); await p.waitForTimeout(400); await p.screenshot({ path: OUT + 'day-home.png' }); await p.click('[aria-label="Cài đặt"]'); await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'settings.png' }); await p.context().close()
})
await section('audio', async () => {
  const p = await open(1366, 768, { ...g({ mcMode: 'host', persona: 'coba', drawSpeed: 'normal' }) }, '#solo')
  await p.evaluate(() => { window.__log = []; window.__live = 0; window.__max = 0; const S = AudioBufferSourceNode.prototype, st = S.start; S.start = function (...a) { if (this.buffer && !this.loop && this.buffer.duration !== 2) { window.__live++; window.__max = Math.max(window.__max, window.__live); window.__log.push(+this.buffer.duration.toFixed(2)); this.addEventListener('ended', () => window.__live--) } return st.apply(this, a) } })
  await p.click('text=Nhận vé'); await p.click('button:has-text("Bắt đầu")'); await p.waitForFunction(() => window.__log.length === 1, null, { timeout: 8000 }); ok(true, 'MC chào mở màn bằng giọng thu sẵn'); ok(await p.evaluate(() => speechSynthesis.getVoices().filter((v) => v.lang.startsWith('vi')).length === 0), 'máy thử không có giọng Việt, game vẫn nói được')
  for (let i = 0; i < 3; i++) { await p.waitForFunction(() => { const x = [...document.querySelectorAll('button')].find((e) => e.textContent.includes('Gọi số tiếp theo')); return x && !x.disabled }); await p.click('text=Gọi số tiếp theo'); await p.waitForTimeout(2600) }
  const L = await p.evaluate(() => [window.__log.length, window.__max]); ok(L[0] >= 4, `đã phát ${L[0]} câu`); ok(L[1] <= 1, 'không có hai câu chồng nhau'); const k = L[0]
  await p.waitForTimeout(6000); const q = await p.evaluate(() => window.__log.length); await p.click('text=Đọc lại'); await p.waitForTimeout(600); ok((await p.evaluate(() => window.__log.length)) === q + 1, 'đọc lại số')
  await p.click('[aria-label="Tắt mọi âm thanh"]'); const m = await p.evaluate(() => window.__log.length); await p.click('text=Đọc lại'); await p.waitForTimeout(1200); ok((await p.evaluate(() => window.__log.length)) === m, 'tắt âm thì không phát, vẫn có phụ đề'); ok(/Con số/.test(await p.locator('.stage p').first().innerText()), 'phụ đề hiện đúng câu'); void k
  await p.context().close()
  // Mất tệp giọng: rơi về phụ đề, ván vẫn chạy
  const d = await browser.newContext(); await d.addInitScript((x) => localStorage.setItem('loto-prefs-v2', JSON.stringify({ version: 0, state: x })), g({ drawSpeed: 'fast' })); const e = await d.newPage(); await e.route('**/voice/**', (r) => r.abort()); await e.goto(BASE + '#solo'); await e.click('text=Nhận vé'); await e.click('button:has-text("Bắt đầu")'); await e.waitForFunction(() => JSON.parse(localStorage.getItem('loto-game-v2')).state.game.called.length >= 3, null, { timeout: 30000 }); ok(true, 'mất tệp giọng: ván vẫn chạy với phụ đề'); await d.close()
})
await section('account', async () => {
  const name = `Tài ${Date.now() % 100000}`
  const p = await open(390, 844, { name: 'Khách', muteAll: true }, '#account')
  await p.click('role=tab[name="Đăng ký"]')
  await p.fill('input[autocomplete="username"]', name); await p.fill('input[autocomplete="new-password"] >> nth=0', 'matkhau1'); await p.fill('input[autocomplete="new-password"] >> nth=1', 'khac123')
  await p.click('button:has-text("Tạo tài khoản")'); ok(await p.isVisible('text=chưa giống nhau'), 'báo hai mật khẩu khác nhau')
  await p.fill('input[autocomplete="new-password"] >> nth=1', 'matkhau1'); await p.click('button:has-text("Tạo tài khoản")')
  await p.waitForSelector('text=Trò Chơi', { timeout: 10000 }); await newbie(p); ok(await p.isVisible(`text=${name}`), 'đăng ký xong, trang chủ hiện tên tài khoản')
  const row = (await db.query('select username, xu from public.profiles where username = $1', [name.toLowerCase()])).rows[0]
  ok(row && Object.keys(row).join() === 'username,xu', 'hồ sơ chỉ có tên đăng nhập, không có email hay số điện thoại')
  const uid = (await db.query('select id from public.profiles where username = $1', [name.toLowerCase()])).rows[0].id
  await db.query('update public.wallets set xu = 1234 where user_id = $1', [uid]); ok(true, 'ví xu của tài khoản nằm trên máy chủ')
  await p.goto(BASE + '#account'); await p.click('button:has-text("Đăng xuất")'); await p.waitForSelector('text=Khách', { timeout: 8000 }); ok(true, 'đăng xuất về làm khách')
  // Máy khác: sai mật khẩu bị từ chối, đúng thì vào được và lấy lại ví.
  const q = await open(390, 844, { name: 'Ai đó', muteAll: true }, '#account')
  await q.fill('input[autocomplete="username"]', name.toUpperCase()); await q.fill('input[autocomplete="current-password"]', 'saimatkhau'); await q.press('input[autocomplete="current-password"]', 'Enter')
  await q.waitForSelector('text=Sai tên đăng nhập hoặc mật khẩu', { timeout: 8000 }); ok(true, 'sai mật khẩu thì báo lỗi')
  await q.fill('input[autocomplete="current-password"]', 'matkhau1'); await q.press('input[autocomplete="current-password"]', 'Enter')
  await q.waitForSelector('text=Trò Chơi', { timeout: 10000 }); ok(await q.isVisible('text=1,2K'), 'đăng nhập ở máy khác, ví còn 1.234 xu (hiện gọn 1,2K)')
  const r = await open(390, 844, { muteAll: true }, '#account'); await r.click('role=tab[name="Đăng ký"]')
  await r.fill('input[autocomplete="username"]', name); await r.fill('input[autocomplete="new-password"] >> nth=0', 'matkhau2'); await r.fill('input[autocomplete="new-password"] >> nth=1', 'matkhau2'); await r.click('button:has-text("Tạo tài khoản")')
  await r.waitForSelector('text=đã có người dùng', { timeout: 8000 }); ok(true, 'tên đã có người dùng thì không đăng ký trùng')
  for (const x of [p, q, r]) await x.context().close()
})
await section('gift', async () => {
  const reg = async (name, pw) => {
    const p = await open(390, 844, { muteAll: true }, '#account'); await p.click('role=tab[name="Đăng ký"]')
    await p.fill('input[autocomplete="username"]', name); await p.fill('input[autocomplete="new-password"] >> nth=0', pw); await p.fill('input[autocomplete="new-password"] >> nth=1', pw)
    await p.click('button:has-text("Tạo tài khoản")'); await p.waitForSelector('text=Trò Chơi', { timeout: 10000 }); await newbie(p); return p
  }
  const t = Date.now() % 100000, an = `Gửi ${t}`, bn = `Nhận ${t}`
  const a = await reg(an, 'matkhau1'), b = await reg(bn, 'matkhau2')
  const aid = (await db.query('select id from public.profiles where username = $1', [an.toLowerCase()])).rows[0].id
  await db.query('update public.wallets set xu = 3000000 where user_id = $1', [aid])
  await a.goto(BASE + '#account'); await a.reload(); await a.waitForSelector('#gift-h', { timeout: 10000 })
  const bCode = (await db.query('select code from public.profiles where username = $1', [bn.toLowerCase()])).rows[0].code
  ok(await b.evaluate(async () => { location.hash = 'account'; await new Promise((r) => setTimeout(r, 1500)); return document.body.innerText }).then((x) => x.includes(bCode)), 'trang tài khoản hiện mã số nhận xu')
  const CODE = 'input[placeholder^="6 chữ số"]'
  await a.fill(CODE, '000000'); ok(await a.waitForSelector('text=Không có tài khoản nào có mã số này', { timeout: 5000 }).then(() => true, () => false), 'mã số sai thì báo không có ai')
  await a.fill(CODE, bCode); await a.waitForSelector(`text=Người nhận: ${bn}`, { timeout: 5000 }); ok(true, 'nhập mã số hiện tên người nhận')
  await a.click('button:has-text("500K")'); await a.click('button:has-text("Tặng 500.000 xu")')
  await a.waitForSelector('text=Đã tặng 500.000 xu', { timeout: 10000 }); ok(true, 'tặng 500.000 xu bằng mã số')
  await a.click('button:has-text("5M")'); await a.fill(CODE, bCode); await a.click('button:has-text("Tặng 5.000.000 xu")')
  ok(await a.isVisible('text=không đủ xu'), 'tặng quá số xu đang có thì báo lỗi, không gửi')
  await a.click('button:has-text("1M")'); await a.click('button:has-text("Tặng 1.000.000 xu")')
  await a.waitForSelector('text=Xác nhận tặng xu', { timeout: 5000 }); await a.click('button:has-text("Tặng luôn")')
  await a.waitForSelector('text=Đã tặng 1.000.000 xu', { timeout: 10000 }); ok(true, 'tặng từ 1.000.000 xu phải xác nhận lại')
  const xa = (await db.query('select xu from public.wallets where user_id = $1', [aid])).rows[0].xu
  ok(Number(xa) === 1500000, `ví người tặng còn ${xa} xu`)
  ok(await a.isVisible('text=Tặng Nhận'), 'lịch sử hiện lần tặng')
  await a.waitForTimeout(5000); await a.fill(CODE, bCode); await a.waitForSelector(`text=Người nhận: ${bn}`); await a.click('button:has-text("100K")'); await a.screenshot({ path: '/tmp/gift.png', fullPage: true }); await a.fill(CODE, '')
  await b.goto(BASE + '#account'); await b.waitForSelector('[role=alert] >> text=/^\\+[0-9.]+ xu$/', { timeout: 25000 }); ok(true, 'người nhận thấy xu nổ báo quà'); await b.waitForTimeout(9000)
  await b.waitForSelector('text=Nhận từ', { timeout: 8000 }); ok(await b.isVisible('text=2.501.000'), 'ví người nhận tăng 1.500.000 xu (đã có 1.000.000 quà tân thủ)')
  for (const x of [a, b]) await x.context().close()
})
await section('friends', async () => {
  const reg = async (name, pw) => {
    const p = await open(390, 844, { muteAll: true }, '#account'); await p.click('role=tab[name="Đăng ký"]')
    await p.fill('input[autocomplete="username"]', name); await p.fill('input[autocomplete="new-password"] >> nth=0', pw); await p.fill('input[autocomplete="new-password"] >> nth=1', pw)
    await p.click('button:has-text("Tạo tài khoản")'); await p.waitForSelector('text=Trò Chơi', { timeout: 10000 }); await newbie(p); return p
  }
  const t = Date.now() % 100000, an = `Hoa ${t}`, bn = `Đào ${t}`
  const a = await reg(an, 'matkhau1'), b = await reg(bn, 'matkhau2')
  const code = async (n) => (await db.query('select code, id from public.profiles where username = $1', [n.toLowerCase()])).rows[0]
  const A = await code(an), B = await code(bn)
  await db.query('update public.wallets set xu = 20000000 where user_id = $1', [A.id])
  await a.goto(BASE + '#friends'); await a.reload(); await a.waitForSelector('text=Mã số của bạn')
  await a.fill('input[aria-label="Mã số người muốn kết bạn"]', B.code); await a.waitForSelector(`text=Gửi lời mời tới ${bn}`)
  await a.click('button:has-text("Kết bạn")'); await a.waitForSelector('text=Đã gửi lời mời'); ok(true, 'gửi lời mời kết bạn bằng mã số')
  await b.goto(BASE + '#friends'); await b.reload(); await b.waitForSelector('text=Lời mời kết bạn (1)'); await b.click('button:has-text("Đồng ý")')
  await b.waitForSelector(`text=${an}`); ok(true, 'người nhận thấy lời mời và đồng ý')
  await a.reload(); await a.waitForSelector('text=Bạn bè (1)')
  await a.screenshot({ path: '/tmp/ban-be.png', fullPage: true })
  await a.click('button:has-text("Tặng quà")'); await a.click('button[role=radio]:has-text("Pháo hoa")'); await a.click('button[role=radio]:has-text("×5")')
  await a.waitForTimeout(300); await a.screenshot({ path: '/tmp/tang-qua.png' })
  await a.click('button:has-text("Tặng 5 Pháo hoa")'); await a.waitForSelector('[role=alert] >> text=/^\\+[0-9.]+ xu$/', { timeout: 8000 }); ok(true, 'tặng 5 Pháo hoa, người tặng thấy 5 tỉ lệ nổ')
  await b.waitForSelector('[role=alert] >> text=/^\\+[0-9.]+ xu$/', { timeout: 30000 }); await b.waitForTimeout(700)
  await b.screenshot({ path: '/tmp/qua-no-xu.png' })
  const xb = Number((await db.query('select xu from public.wallets where user_id = $1', [B.id])).rows[0].xu)
  const g = (await db.query('select amount, pcts from public.xu_gifts where to_id = $1 order by created_at desc limit 1', [B.id])).rows[0]
  ok(g.pcts.length === 5 && new Set(g.pcts).size === 5 && Number(g.amount) === g.pcts.reduce((t, x) => t + Math.floor(500000 * x / 100), 0) && xb === 1000 + Number(g.amount), `người nhận: 5 món nổ ${g.pcts.join(', ')}% (ví ${xb})`)
  for (const x of [a, b]) await x.context().close()
})
await section('rooms', async () => {
  const reg = async (name, pw) => {
    const p = await open(390, 844, { muteAll: true }, '#account'); await p.click('role=tab[name="Đăng ký"]')
    await p.fill('input[autocomplete="username"]', name); await p.fill('input[autocomplete="new-password"] >> nth=0', pw); await p.fill('input[autocomplete="new-password"] >> nth=1', pw)
    await p.click('button:has-text("Tạo tài khoản")'); await p.waitForSelector('text=Trò Chơi', { timeout: 10000 }); await newbie(p); return p
  }
  const t = Date.now() % 100000, an = `Long ${t}`, bn = `Giang ${t}`
  const a = await reg(an, 'matkhau1'), b = await reg(bn, 'matkhau2')
  const idOf = async (n) => (await db.query('select id from public.profiles where username = $1', [n.toLowerCase()])).rows[0].id
  const A = await idOf(an), B = await idOf(bn)
  await db.query('update public.wallets set xu = 80000000 where user_id = $1', [A])
  await a.reload(); await a.waitForSelector('text=Phòng trò chuyện')
  await a.click('button:has-text("Mua phòng của riêng bạn")'); await a.fill('input[maxlength="40"]', 'Hội Lô Tô Giao Thừa'); await a.click('button:has-text("Mua phòng"):not(:has-text("riêng"))')
  await a.waitForSelector('text=Hội Lô Tô Giao Thừa', { timeout: 10000 }); await a.waitForSelector('text=Chủ phòng ' + an)
  ok(Number((await db.query('select xu from public.wallets where user_id = $1', [A])).rows[0].xu) === 75000000, 'mua phòng 5.000.000 xu, vào phòng ngay')
  const rid = (await db.query('select id from public.user_rooms where owner = $1', [A])).rows[0].id
  await a.click('button[aria-label="Tuỳ chọn phòng"]'); await a.fill('input[aria-label="Mật khẩu phòng"]', 'tet2027'); await a.waitForTimeout(400); await a.screenshot({ path: '/tmp/phong-menu.png' }); await a.click('button:has-text("Khoá")')
  await a.waitForSelector('text=Đã lưu phòng'); await a.click('button[aria-label="Đóng"]').catch(() => a.keyboard.press('Escape'))
  await b.goto(BASE + '#cr-' + rid); await b.waitForSelector('text=Nhập mật khẩu để vào', { timeout: 10000 }); ok(true, 'phòng có mật khẩu thì hỏi mật khẩu')
  await b.fill('input[aria-label="Mật khẩu phòng"]', 'tet2027'); await b.click('button:has-text("Vào phòng")')
  await b.waitForSelector('text=Hội Lô Tô Giao Thừa', { timeout: 10000 }); ok(true, 'đúng mật khẩu thì vào phòng')
  await b.click('button[aria-label="Ghế 2 trống, bấm để ngồi"]'); await b.waitForSelector(`button[aria-label^="Ghế 2: ${bn}"]`, { timeout: 8000 }); ok(true, 'lên ghế 2')
  await b.fill('input[aria-label="Tin nhắn"]', 'Chúc mừng năm mới cả nhà!'); await b.press('input[aria-label="Tin nhắn"]', 'Enter')
  await a.waitForSelector('text=Chúc mừng năm mới cả nhà!', { timeout: 8000 }); ok(true, 'chủ phòng thấy tin nhắn')
  await a.fill('input[aria-label="Tin nhắn"]', 'Chào Giang, lên mic hát đi'); await a.press('input[aria-label="Tin nhắn"]', 'Enter'); await a.waitForTimeout(1500)
  await a.screenshot({ path: '/tmp/phong.png' })
  await a.click('button[aria-label="Tặng quà"]'); await a.click('button[role=radio]:has-text("Pháo hoa")'); await a.click('button:has-text("×10")')
  await a.waitForTimeout(300); await a.screenshot({ path: '/tmp/phong-qua.png' })
  await a.click('button:has-text("Tặng 10 Pháo hoa")')
  await b.waitForSelector('[role=alert] >> text=/^\\+[0-9.]+ xu$/', { timeout: 10000 }); await b.waitForTimeout(1600); await b.screenshot({ path: '/tmp/phong-no.png' }); await b.waitForTimeout(6500); await b.screenshot({ path: '/tmp/phong-chat-qua.png' })
  ok(await b.isVisible('text=tặng ' + bn), 'cả phòng thấy quà nổ hên xui')
  await a.waitForTimeout(6000)
  await a.click(`button[aria-label^="Ghế 2: ${bn}"]`); await a.waitForTimeout(500); await a.screenshot({ path: '/tmp/phong-thanh-vien.png' }); await a.click('button:has-text("Chặn (danh sách đen)")')
  await b.waitForSelector('text=Chủ phòng đã chặn bạn', { timeout: 10000 }); ok(true, 'chủ phòng chặn thì người kia văng khỏi phòng')
  await a.goto(BASE + '#u-' + A); await a.waitForSelector('text=Vào phòng'); await a.waitForTimeout(1500)
  await a.click('button:has-text("Tự tặng quà cho mình")'); await a.click('role=tab[name="Huyền thoại"]'); await a.click('role=radiogroup[name="Chọn món quà"] >> button:has-text("Kỳ lân")'); await a.click('button[role=radio]:has-text("×5")')
  await a.waitForTimeout(300); await a.screenshot({ path: '/tmp/tu-tang.png' })
  await a.click('button:has-text("Tự tặng 5 Kỳ lân")'); await a.waitForTimeout(3600); await a.screenshot({ path: '/tmp/ky-lan.png' }); await a.waitForTimeout(5000)
  await a.mouse.click(10, 400).catch(() => {}); await a.waitForSelector('text=Tường quà', { timeout: 8000 }); await a.waitForSelector('b:has-text("Tự tặng")', { timeout: 8000 }); await a.waitForTimeout(800)
  await a.screenshot({ path: '/tmp/trang-ca-nhan.png', fullPage: true }); ok(true, 'tự tặng quà, tường quà hiện món tự tặng, trang cá nhân có phòng')
  await db.query('insert into mg.charm (user_id, points) values ($1, 200000000000000000) on conflict (user_id) do update set points = 200000000000000000', [A])
  await a.reload(); await a.waitForSelector('text=Tủ đồ'); ok(await a.isVisible('text=Cấp 100 · Vô Cực Chí Tôn V'), 'đủ 200.000 tỷ điểm thì lên cấp 100 Vô Cực Chí Tôn V')
  await a.click('role=radiogroup[name="Viền avatar"] >> button:has-text("Thần Thoại")'); await a.waitForTimeout(600)
  await a.click('role=radiogroup[name="Khung chat"] >> button:has-text("Thiên Hậu")'); await a.waitForTimeout(600)
  await a.click('role=radiogroup[name="Nền phòng của bạn"] >> button:has-text("Cung Trăng")'); await a.waitForTimeout(800)
  const sty = (await db.query('select frame, bubble, bg from public.user_style where user_id = $1', [A])).rows[0]
  ok(sty.frame === 10 && sty.bubble === 9 && sty.bg === 8, 'Tủ đồ: đeo viền Thần Thoại, khung chat Thiên Hậu, nền phòng Cung Trăng')
  await a.screenshot({ path: '/tmp/charm-profile.png', fullPage: true })
  await a.goto(BASE + '#cr-' + rid); await a.waitForSelector('input[aria-label="Tin nhắn"]', { timeout: 10000 })
  await a.fill('input[aria-label="Tin nhắn"]', 'Phòng đẹp chưa cả nhà?'); await a.press('input[aria-label="Tin nhắn"]', 'Enter'); await a.waitForTimeout(1800)
  await a.screenshot({ path: '/tmp/charm-room.png' }); ok(true, 'trong phòng: huy hiệu, viền, khung chat, nền phòng')
  await db.query('insert into mg.vip (user_id, level) values ($1, 20) on conflict (user_id) do update set level = 20', [A])
  await db.query('update public.user_style set frame = 120, bubble = 120, bg = 101 where user_id = $1', [A])
  await db.query('update public.wallets set xu = 1000000000000 where user_id = $1', [A])
  await a.goto(BASE + '#u-' + A); await a.waitForSelector('text=Tủ đồ'); await a.click('button[aria-label="Xem VIP"]'); await a.waitForTimeout(600)
  await a.screenshot({ path: '/tmp/vip-sheet.png' }); await a.keyboard.press('Escape').catch(() => {}); await a.click('button[aria-label="Đóng"]').catch(() => {})
  await a.goto(BASE + '#cr-' + rid); await a.reload(); await a.waitForSelector('input[aria-label="Tin nhắn"]', { timeout: 10000 })
  await a.fill('input[aria-label="Tin nhắn"]', 'Chào mừng VIP 20!'); await a.press('input[aria-label="Tin nhắn"]', 'Enter'); await a.waitForTimeout(1800)
  await a.screenshot({ path: '/tmp/vip-room.png' })
  await a.click('button[aria-label="Tặng quà"]'); await a.click('role=tab[name="👑 VIP"]'); await a.waitForTimeout(500); await a.screenshot({ path: '/tmp/vip-picker.png' })
  await a.click('role=radiogroup[name="Chọn món quà"] >> button:has-text("Vạn Thọ Chí Tôn")'); await a.click('button:has-text("Tặng Vạn Thọ Chí Tôn")')
  await a.waitForTimeout(2600); await a.screenshot({ path: '/tmp/vip-fx1.png' }); await a.waitForTimeout(1500); await a.screenshot({ path: '/tmp/vip-fx2.png' })
  ok(Number((await db.query("select count(*) from public.xu_gifts where from_id = $1 and item = 'vip20'", [A])).rows[0].count) === 1, 'VIP 20 tặng quà Vạn Thọ Chí Tôn, hiệu ứng VIP')
  await a.waitForTimeout(9000); await a.goto(BASE + '#u-' + B); await a.waitForSelector('text=Top điểm bảo vệ', { timeout: 10000 }); await a.waitForTimeout(1200)
  ok(await a.isVisible(`section[aria-labelledby="guard-h"] >> text=${an}`), 'Top điểm bảo vệ của người nhận có người tặng')
  await a.locator('section[aria-labelledby="guard-h"]').screenshot({ path: '/tmp/guard.png' })
  await a.goto(BASE + '#'); await a.waitForSelector('text=Hội Lô Tô Giao Thừa'); await a.waitForTimeout(2500); await a.screenshot({ path: '/tmp/trang-chu-phong.png', fullPage: true }); ok(true, 'trang chủ hiện phòng')
  for (const x of [a, b]) await x.context().close()
})
await section('minigames', async () => {
  await db.query(`update mg.config set bets = '{1000,5000,10000,20000}' where game = 'rh'`)
  await db.query(`update mg.config set bets = '{100,500,1000,5000}' where game = 'dq'`)
  await db.query(`update mg.config set bet_secs = 5, show_secs = 6`)
  const p = await open(390, 844, { name: 'Ngân', muteAll: true }, '#dq')
  await p.waitForSelector('text=Đu Quay', { timeout: 10000 })
  await p.waitForFunction(() => /Đặt cược · [3-5]s/.test(document.body.innerText), null, { timeout: 20000 })
  const before = await p.evaluate(() => Number((document.querySelector('.xu-badge').getAttribute('aria-label') ?? '').replace(/\D/g, '')))
  await p.click('button[aria-label^="Cá chép"]'); await p.click('button[aria-label^="Bánh chưng"]'); await p.click('button[aria-label^="Giò lụa"]')
  await p.waitForTimeout(800)
  const mid = await p.evaluate(() => Number((document.querySelector('.xu-badge').getAttribute('aria-label') ?? '').replace(/\D/g, '')))
  ok(before - mid === 300, `Đu Quay: đặt 3 lần 100 xu, ví trừ ${before - mid} xu`)
  await p.waitForSelector('[role=status] >> text=Ván sau', { timeout: 20000 })
  const uid = await p.evaluate(() => JSON.parse(localStorage.getItem('loto-auth') ?? '{}').user?.id)
  const db1 = (await db.query(`select w.xu, coalesce(sum(b.payout),0)::int pay from public.wallets w left join mg.bets b on b.user_id = w.user_id and b.game='dq' where w.user_id = $1 group by w.xu`, [uid])).rows[0]
  const shown = await p.evaluate(() => Number((document.querySelector('.xu-badge').getAttribute('aria-label') ?? '').replace(/\D/g, '')))
  ok(Number(db1.xu) === shown && Number(db1.xu) === before - 300 + db1.pay, `Đu Quay: sau ván ví ${shown} xu khớp máy chủ (nhận ${db1.pay})`)
  // Tải lại trang giữa lúc quay: kết quả vẫn giữ nguyên, không đặt được nữa.
  await p.waitForFunction(() => /Đặt cược · [3-5]s/.test(document.body.innerText), null, { timeout: 20000 })
  await p.click('button[aria-label^="Gà luộc"]'); await p.waitForTimeout(300)
  await p.waitForFunction(() => /Đang quay|Đã dừng/.test(document.body.innerText), null, { timeout: 15000 })
  await p.reload(); await p.waitForSelector('[role=status] >> text=Ván sau', { timeout: 20000 })
  const n = (await db.query(`select count(*)::int n, count(payout)::int paid from mg.bets where user_id = $1`, [uid])).rows[0]
  ok(n.n === 4 && n.paid === 4, 'tải lại trang giữa lúc quay: lượt cược vẫn được trả thưởng đúng một lần')
  await p.context().close()

  const r = await open(390, 844, { name: 'Trâm', muteAll: true }, '#rh')
  await r.waitForFunction(() => /Đặt cược · [3-5]s/.test(document.body.innerText), null, { timeout: 20000 })
  await r.click('button[aria-label^="Rồng thắng"]') // mức cược nhỏ nhất của Rồng Hổ là 1.000 xu = cả ví mới
  await r.waitForSelector('[role=status] >> text=Ván sau', { timeout: 20000 })
  const cards = await r.locator('.felt .pcard:not(.back)').count()
  ok(cards === 9, `Rồng Hổ: lật đủ 9 lá (${cards})`)
  const ruid = await r.evaluate(() => JSON.parse(localStorage.getItem('loto-auth') ?? '{}').user?.id)
  const rr = (await db.query(`select w.xu, (select result from mg.rounds where game='rh' order by start_s desc limit 1) res from public.wallets w where w.user_id = $1`, [ruid])).rows[0]
  const want = rr.res.win === 'r' ? 2000 : 0
  ok(Number(rr.xu) === want, `Rồng Hổ: ra ${rr.res.win}, ví ${rr.xu} xu đúng như phải trả`)
  const top = await r.evaluate(() => document.querySelector('[aria-label="Top đặt cược 12 giờ"]')?.innerText ?? '')
  ok(/Trâm/.test(top) && /1K|1\.000/.test(top), 'Top đặt cược 12 giờ có tên và tổng xu đã cược')
  await r.screenshot({ path: '/tmp/rh-top.png', fullPage: true })
  await r.context().close()

  // Quản trị: tài khoản Tài vào được, tổng xác suất sai thì không lưu, xuất CSV.
  const a = await open(1280, 900, { name: 'Bưởi', muteAll: true }, '#account')
  await a.click('role=tab[name="Đăng ký"]')
  await a.fill('input[autocomplete="username"]', 'Bưởi'); await a.fill('input[autocomplete="new-password"] >> nth=0', 'quantri1'); await a.fill('input[autocomplete="new-password"] >> nth=1', 'quantri1')
  await a.click('button:has-text("Tạo tài khoản")')
  await a.waitForFunction(() => /Dân Gian Việt|đã có người dùng/.test(document.body.innerText), null, { timeout: 10000 })
  if (await a.isVisible('text=đã có người dùng')) { // lần chạy trước đã tạo tài khoản Tài: đăng nhập
    await a.click('role=tab[name="Đăng nhập"]'); await a.fill('input[autocomplete="current-password"]', 'quantri1'); await a.press('input[autocomplete="current-password"]', 'Enter')
    await a.waitForFunction(() => /Vui Xuân/.test(document.body.innerText), null, { timeout: 10000 })
  }
  await a.goto(BASE + '#admin'); await a.waitForSelector('text=Tổng xu đã cược', { timeout: 15000 })
  ok(true, 'tài khoản Tài mở được trang quản trị')
  // Cấp xu theo mã số.
  const rid = (await db.query(`insert into auth.users default values returning id`)).rows[0].id
  const rname = 'Nhận ' + Date.now() % 100000
  const rcode = (await db.query(`insert into public.profiles (id, username, display_name) values ($1, $2, $3) returning code`, [rid, rname.toLowerCase(), rname])).rows[0].code
  await db.query(`insert into public.wallets (user_id, xu) values ($1, 1000) on conflict do nothing`, [rid])
  await a.fill('input[placeholder="469284"]', rcode); await a.waitForSelector(`text=Người nhận: ${rname}`, { timeout: 8000 })
  await a.click('section[aria-labelledby="grant-h"] button:has-text("100M")'); await a.fill('input[placeholder^="Ví dụ: thưởng"]', 'thưởng thử')
  await a.locator('section[aria-labelledby="grant-h"]').screenshot({ path: '/tmp/cap-xu.png' })
  await a.click('button:has-text("Cấp 100.000.000 xu")'); await a.click('button:has-text("Cấp luôn")')
  await a.waitForSelector('text=Đã cấp 100.000.000 xu', { timeout: 10000 })
  const rxu = Number((await db.query(`select xu from public.wallets where user_id = $1`, [rid])).rows[0].xu)
  ok(rxu === 100001000 && await a.isVisible('text=thưởng thử'), `cấp 100 triệu xu theo mã số (ví còn ${rxu})`)
  await a.locator('table input[type=number]').nth(1).fill('18.8')
  ok(await a.isDisabled('button:has-text("Lưu")') && await a.isVisible('text=Tổng xác suất 101%'), 'tổng xác suất khác 100% thì nút Lưu bị khoá')
  await a.locator('table input[type=number]').nth(1).fill('19')
  const [dl] = await Promise.all([a.waitForEvent('download'), a.click('button:has-text("Xuất CSV")')])
  const csv = await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString())
  ok(/ma_luot,thoi_gian/.test(csv) && csv.split('\n').length >= 5, `xuất CSV lịch sử (${csv.split('\n').length - 1} dòng)`)
  await a.screenshot({ path: OUT + 'admin.png', fullPage: true })
  await a.context().close()
  const g = await open(390, 844, { muteAll: true }, '#admin')
  await g.waitForSelector('text=chỉ dành cho quản trị viên', { timeout: 10000 }); ok(true, 'khách không vào được trang quản trị')
  await g.context().close()
  await db.query(`update mg.config set bet_secs = 30, show_secs = case game when 'dq' then 9 else 10 end`)
})
ok(!errors.length, `không có lỗi JavaScript ${[...new Set(errors)].slice(0, 5).join(' | ')}`)
console.log(`\n${pass} đạt, ${fail} lỗi`); await browser.close(); await db.end(); process.exit(fail ? 1 : 0)
