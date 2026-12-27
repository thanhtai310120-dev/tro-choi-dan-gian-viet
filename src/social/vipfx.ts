// @ts-nocheck
/**
 * Hiệu ứng quà VIP: mỗi món một màn mở đầu riêng (đóng ấn, tụ sao, xa giá lăn, bình minh, tháp lưu ly, mây tách,
 * lốc xu, ngọc tỷ xoay, sen nở, sấm sét, hổ gầm, lửa thiêng, sóng triều, pha lê ghép, cánh phụng, chín ngọc, chí tôn),
 * rồi màn kết lộng lẫy: hào quang xoay, sóng sáng, pháo hoa, mưa vàng, dải chữ QUÀ VIP. Chỉ hiện món quà và tổng xu.
 */
import { VIP_GIFT, vipSvg } from './vip'

const R = (a, b) => a + Math.random() * (b - a)
const pick = (a) => a[Math.floor(Math.random() * a.length)]

export function runVipFx(root, k, amount, qty, done) {
  const g = VIP_GIFT[k]; if (!g) { done(); return () => {} }
  const [L, M, D] = g.c, n = g.n
  root.innerHTML = `
  <div class="vf-bg" style="position:absolute;inset:0;background:radial-gradient(70% 55% at 50% 45%,${M}66,#0000 70%),radial-gradient(130% 100% at 50% 100%,${D},#030108);transition:background 1.2s"></div>
  <div class="vf-rays" style="position:absolute;top:42%;left:50%;width:180vmax;height:180vmax;translate:-50% -50%;opacity:0;transition:opacity .8s;background:repeating-conic-gradient(${L}2a 0 6deg,#0000 6deg 15deg);-webkit-mask:radial-gradient(circle,#000 0 12%,#0000 46%);mask:radial-gradient(circle,#000 0 12%,#0000 46%);animation:charm-spin 14s linear infinite"></div>
  <canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas>
  <div class="vf-hero" style="position:absolute;left:0;top:0;width:220px;height:220px;opacity:0;filter:drop-shadow(0 0 30px ${M}) drop-shadow(0 0 60px ${L}88);will-change:transform">${vipSvg(k, 220)}</div>
  <div class="vf-ban" style="position:absolute;left:0;right:0;top:12%;text-align:center;opacity:0;transform:scale(1.15);transition:all .7s ease-out">
    <div style="display:inline-block;padding:6px 22px;border-radius:999px;background:linear-gradient(90deg,#0000,${D}dd 15%,${D}dd 85%,#0000);font:900 clamp(13px,3.6vw,17px) system-ui;letter-spacing:.06em;color:${L}">QUÀ VIP ${n}</div>
    <div style="margin-top:6px;font:900 clamp(26px,7.4vw,46px)/1.1 Georgia,serif;color:#fff;text-shadow:0 0 18px ${M},0 0 40px ${M},0 3px 0 #000">${g.name}</div></div>
  <div class="vf-amt fx-amt" style="top:70%"></div>${qty > 1 ? `<b class="fx-qty" style="top:30%;margin-left:80px">×${qty}</b>` : ''}`
  const bg = root.querySelector('.vf-bg'), rays = root.querySelector('.vf-rays'), cv = root.querySelector('canvas'), hero = root.querySelector('.vf-hero'), ban = root.querySelector('.vf-ban'), amt = root.querySelector('.vf-amt'), qb = root.querySelector('.fx-qty')
  amt.textContent = '+' + Number(amount).toLocaleString('vi-VN') + ' xu'
  const ctx = cv.getContext('2d'), W = innerWidth, H = innerHeight, dpr = Math.min(W < 600 ? 1.5 : 2, devicePixelRatio || 1)
  cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const CX = W / 2, CY = H * .42
  let parts = [], raf = 0, alive = true, shake = 0
  const timers = [], later = (ms, f) => timers.push(setTimeout(() => alive && f(), ms))
  const P = (o) => { if (parts.length > 700) parts.shift(); const p = Object.assign({ x: CX, y: CY, vx: 0, vy: 0, g: 0, dr: 1, life: 1, dec: .01, rot: 0, vr: 0, s: 4, t: 'spark', c: L, k: 0 }, o); parts.push(p); return p }
  const heroAt = (x, y, sc = 1, rot = 0, op = 1) => { hero.style.opacity = op; hero.style.transform = `translate(${x - 110}px,${y - 110}px) scale(${sc}) rotate(${rot}deg)` }
  const anim = (dur, f, end) => { const t0 = performance.now(); const st = (now) => { if (!alive) return; const q = Math.min(1, (now - t0) / dur); f(q); if (q < 1) requestAnimationFrame(st); else end && end() }; requestAnimationFrame(st) }
  const ease = (q) => 1 - (1 - q) ** 3
  const COLS = ['#ff4d6d', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff', '#ff9a3c', '#fff']
  const burst = (x, y, c, m = 70, sp = [2, 6]) => { for (let i = 0; i < m; i++) { const a = i / m * 6.283, v = R(sp[0], sp[1]); P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .04, dr: .985, c: Math.random() < .3 ? '#fff' : c, dec: R(.008, .014), s: R(1.6, 3) }) } }
  const shell = () => P({ x: R(W * .1, W * .9), y: H + 10, vy: -R(H / 72, H / 58), vx: R(-1, 1), g: .2, t: 'shell', dec: 0, c: pick(COLS) })
  const rain = (t, m, dur, cs = [L, M]) => { for (let i = 0; i < m; i++) later(R(0, dur), () => P({ x: R(0, W), y: -20, vx: R(-.8, .8), vy: R(1.5, 4.5), g: .05, rot: R(0, 6), vr: R(-.08, .08), s: R(5, 11), t, c: pick(cs), dec: .0035 })) }
  const ring = (c, d = .016) => P({ t: 'ring', c, dec: d })
  const draw = (p) => {
    ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5)); ctx.translate(p.x, p.y); ctx.rotate(p.rot); const s = p.s
    switch (p.t) {
      case 'coin': ctx.scale(Math.abs(Math.cos(p.rot * 2)) * .8 + .2, 1); ctx.fillStyle = '#c8901a'; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill(); ctx.fillStyle = '#ffd56a'; ctx.beginPath(); ctx.arc(0, 0, s * .78, 0, 7); ctx.fill(); ctx.fillStyle = '#8a5a10'; ctx.fillRect(-s * .22, -s * .22, s * .44, s * .44); break
      case 'petal': ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, s * .45, s, 0, 0, 7); ctx.fill(); break
      case 'feather': ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, s * .3, s * 1.4, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff8'; ctx.beginPath(); ctx.moveTo(0, -s * 1.3); ctx.lineTo(0, s * 1.3); ctx.stroke(); break
      case 'shard': ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(0, -s * 1.3); ctx.lineTo(s * .55, 0); ctx.lineTo(0, s * 1.3); ctx.lineTo(-s * .55, 0); ctx.fill(); ctx.fillStyle = '#fff8'; ctx.beginPath(); ctx.moveTo(0, -s * 1.3); ctx.lineTo(s * .55, 0); ctx.lineTo(0, 0); ctx.fill(); break
      case 'bead': ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill(); ctx.fillStyle = '#fff9'; ctx.beginPath(); ctx.arc(-s * .3, -s * .3, s * .3, 0, 7); ctx.fill(); break
      case 'bubble': ctx.strokeStyle = '#cfefff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.stroke(); break
      case 'cloud': ctx.fillStyle = '#ffffffcc'; for (const [dx, dy, r] of [[0, 0, 1], [-.9, .3, .7], [.9, .3, .7], [-.4, -.4, .65], [.45, -.35, .6]]) { ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, 7); ctx.fill() } break
      case 'star': ctx.fillStyle = p.c; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .42 : s; ctx.lineTo(Math.cos(i * .628 - 1.57) * r, Math.sin(i * .628 - 1.57) * r) } ctx.fill(); break
      case 'confetti': ctx.fillStyle = p.c; ctx.fillRect(-s * .6, -s * .25, s * 1.2, s * .5); break
      case 'drop': ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * .7, s * .3, 0, s * .8); ctx.quadraticCurveTo(-s * .7, s * .3, 0, -s); ctx.fill(); break
      case 'slash': ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * p.life;  ctx.beginPath(); ctx.moveTo(-s, -s * .2); ctx.quadraticCurveTo(0, s * .3, s, -s * .2); ctx.stroke(); break
      case 'bolt': ctx.strokeStyle = '#eaf8ff'; ctx.lineWidth = 3;  ctx.beginPath(); ctx.moveTo(0, 0); for (const [x, y] of p.path) ctx.lineTo(x, y); ctx.stroke(); break
      case 'ring': ctx.strokeStyle = p.c; ctx.lineWidth = 6 * p.life + 1;  ctx.beginPath(); ctx.arc(0, 0, (1 - p.life) * Math.max(W, H) * .75, 0, 7); ctx.stroke(); break
      case 'pillar': { ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createLinearGradient(0, -H, 0, 0); gr.addColorStop(0, '#0000'); gr.addColorStop(1, p.c); ctx.fillStyle = gr; ctx.globalAlpha = p.life * .8; ctx.fillRect(-s, -H, s * 2, H * 1.3); break }
      case 'shell': ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff2b8';  ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill(); if (p.vy > -1 && !p.k) { p.k = 1; p.life = 0; burst(p.x, p.y, p.c, 80, [2, 6.5]); if (Math.random() < .5) for (let i = 0; i < 10; i++) P({ x: p.x, y: p.y, vx: R(-3, 3), vy: R(-4, 1), g: .18, t: 'coin', s: R(6, 9), rot: R(0, 6), vr: .2, dec: .008 }) } break
      default: ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = p.c;  ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill()
    }
    ctx.restore()
  }
  const loop = () => {
    if (!alive) return
    ctx.clearRect(0, 0, W, H); parts = parts.filter((p) => p.life > 0 && p.y < H + 80 && p.y > -H)
    for (const p of parts) { if (p.home) { p.x += (p.home[0] - p.x) * .06; p.y += (p.home[1] - p.y) * .06 } else { p.vx *= p.dr; p.vy = p.vy * p.dr + p.g; p.x += p.vx; p.y += p.vy } p.rot += p.vr; p.life -= p.dec; draw(p) }
    if (shake > 0) shake-- // không rung màn hình
    raf = requestAnimationFrame(loop)
  }
  // ---- 17 màn mở đầu riêng ----
  const INTRO = {
    4: (end) => { heroAt(CX, CY, 2.2, 0, 0); anim(800, (q) => heroAt(CX, CY, 2.2 - 1.2 * ease(q), 0, q), () => { shake = 22; ring('#c8102e'); for (let i = 0; i < 40; i++) { const a = R(0, 6.28), v = R(2, 7); P({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 'drop', c: '#c8102e', s: R(4, 8), rot: a + 1.57, dec: .015, dr: .94 }) } end() }) },
    5: (end) => { const st = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.28; return P({ x: CX + Math.cos(a) * W, y: CY + Math.sin(a) * W, t: 'star', s: 16, c: L, home: [CX, CY], dec: .006, vr: .1 }) }); later(1300, () => { parts.forEach((p) => p.t === 'star' && (p.life = 0)); bg.style.filter = 'brightness(1.6)'; setTimeout(() => (bg.style.filter = ''), 140); heroAt(CX, CY); burst(CX, CY, L, 120); end() }) },
    6: (end) => { anim(1500, (q) => { const x = -140 + (CX + 140) * ease(q); heroAt(x, CY, 1, 0); P({ x: x - 60, y: CY + 70, vx: R(-2, -.5), vy: R(-1, .2), c: L, s: R(2, 4), dec: .02 }); if (Math.random() < .15) P({ x: x - 80, y: CY + R(-60, 60), vx: -2, t: 'confetti', c: '#c8102e', s: 10, vr: .1, dec: .012 }) }, () => { shake = 14; end() }) },
    7: (end) => { bg.style.background = `radial-gradient(60% 40% at 50% 100%,#ffd56a,#ff8a3c 40%,#5a1a0a 80%,#05020d)`; for (let i = 0; i < 7; i++) P({ x: CX + (i - 3) * W * .12, y: H, t: 'pillar', s: R(10, 22), c: i % 2 ? '#ffd56a' : '#ff8a3c', dec: .004 }); anim(1600, (q) => heroAt(CX, H + 120 - (H + 120 - CY) * ease(q), .6 + .4 * q), end) },
    8: (end) => { P({ x: CX, y: H, t: 'pillar', s: 70, c: '#6fb6ff', dec: .004 }); anim(1600, (q) => { heroAt(CX, H + 100 - (H + 100 - CY) * ease(q), 1); const a = q * 40; P({ x: CX + Math.cos(a) * 90, y: CY + 200 * (1 - q) + Math.sin(a) * 20, t: 'shard', c: pick(['#d6f4ff', '#2a8fe0', '#fff']), s: R(4, 8), vy: -3, rot: a, dec: .02 }) }, end) },
    9: (end) => { for (let i = 0; i < 26; i++) P({ x: R(0, W), y: R(H * .1, H * .7), t: 'cloud', s: R(26, 46), vx: 0, dec: .0045, side: i % 2 }); later(400, () => parts.forEach((p) => p.t === 'cloud' && (p.vx = p.x < CX ? -6 : 6))); anim(1500, (q) => heroAt(CX, CY, .3 + .7 * ease(q), 0, q), () => { for (let i = 0; i < 80; i++) later(R(0, 1500), () => P({ x: CX + R(-30, 30), y: CY + 100, vy: R(2, 5), g: .15, t: 'drop', c: '#9fe3ff', s: 4, dec: .012 })); end() }) },
    10: (end) => { anim(1700, (q) => { for (let i = 0; i < 3; i++) { const a = R(0, 6.28), r = (1 - q) * Math.min(W, H) * .6 + 20; P({ x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r, home: [CX, CY], t: 'coin', s: R(6, 10), rot: R(0, 6), vr: .3, dec: .03 }) } heroAt(CX, CY, .05 + ease(q) * .95, 0, q) }, () => { shake = 16; burst(CX, CY, '#ffd56a', 140); end() }) },
    11: (end) => { anim(1600, (q) => { heroAt(CX, -200 + (CY + 200) * ease(q), .5 + .5 * ease(q), 0, Math.min(1, q * 2)) }, () => { for (let i = 0; i < 36; i++) { const a = i / 36 * 6.28; P({ vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, dr: .95, t: 'bead', c: i % 2 ? '#f2fff9' : '#7fd1b3', s: 6, dec: .008 }) } heroAt(CX, CY); end() }) },
    12: (end) => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; P({ x: CX, y: CY, t: 'petal', c: i % 2 ? '#ffb3d1' : '#e8579a', s: 40, rot: a + 1.57, vx: 0, vy: 0, dec: .006, bloom: a }) } anim(1400, (q) => { parts.forEach((p) => { if (p.bloom != null) { p.x = CX + Math.cos(p.bloom) * 120 * ease(q); p.y = CY + Math.sin(p.bloom) * 120 * ease(q) } }); heroAt(CX, CY, ease(q), 0, q) }, end) },
    13: (end) => { const strike = () => { const x = R(W * .2, W * .8), path = []; let y = 0, px = 0; while (y < CY) { y += R(20, 50); px += R(-30, 30); path.push([px, y]) } P({ x, y: 0, t: 'bolt', path, dec: .05 }); bg.style.filter = 'brightness(1.5)'; setTimeout(() => (bg.style.filter = ''), 90); shake = 8 }; for (let i = 0; i < 5; i++) later(i * 260, strike); anim(1500, (q) => heroAt(CX, -150 + (CY + 150) * ease(q), 1, 0, q), end) },
    14: (end) => { for (let i = 0; i < 4; i++) later(i * 300, () => { ring('#ffffff', .02); shake = 10 }); for (let i = 0; i < 3; i++) later(600 + i * 180, () => P({ x: CX + (i - 1) * 50, y: CY, t: 'slash', s: 140, rot: -.6, dec: .03 })); anim(1500, (q) => heroAt(CX, CY, .2 + .8 * ease(q), 0, Math.min(1, q * 2)), end) },
    15: (end) => { anim(1700, (q) => { for (let i = 0; i < 6; i++) P({ x: CX + R(-70, 70) * (1 - q * .5), y: H, vy: -R(8, 16), vx: R(-1, 1), g: -.02, c: pick(['#ff3c1e', '#ff9a3c', '#ffd56a']), s: R(3, 7), dec: .02 }); heroAt(CX, H - (H - CY) * ease(q), .5 + .5 * q) }, () => { burst(CX, CY, '#ff6a00', 120, [3, 8]); end() }) },
    16: (end) => { bg.style.background = `linear-gradient(#030108 0 55%,#0d3a36 70%,#2a9d8a)`; for (let i = 0; i < 60; i++) later(R(0, 1500), () => P({ x: R(0, W), y: H, vy: -R(1, 3), t: 'bubble', s: R(3, 9), dec: .006 })); anim(1600, (q) => heroAt(CX, H + 100 - (H + 100 - CY) * ease(q), 1), () => { burst(CX, CY, '#5fd0c0', 90); end() }) },
    17: (end) => { for (let i = 0; i < 40; i++) { const a = R(0, 6.28); P({ x: CX + Math.cos(a) * W, y: CY + Math.sin(a) * W, home: [CX + R(-40, 40), CY + R(-40, 40)], t: 'shard', c: pick(['#f0e6ff', '#9b5cff', '#fff']), s: R(6, 12), vr: .2, dec: .008 }) } later(1400, () => { parts.forEach((p) => p.t === 'shard' && (p.home = null, p.vx = R(-6, 6), p.vy = R(-6, 6))); heroAt(CX, CY); bg.style.filter = 'brightness(1.5)'; setTimeout(() => (bg.style.filter = ''), 120); end() }) },
    18: (end) => { for (let s of [-1, 1]) for (let i = 0; i < 26; i++) later(i * 40, () => P({ x: s < 0 ? -20 : W + 20, y: CY + R(-120, 120), vx: s * -R(6, 10), vy: R(-1, 1), dr: .97, t: 'feather', c: pick(['#ffd56a', '#ff6a3c', '#fff2b8']), s: R(6, 10), rot: s * 1.2, dec: .009 })); anim(1500, (q) => heroAt(CX, CY - (1 - ease(q)) * 80, ease(q), 0, q), end) },
    19: (end) => { const orb = Array.from({ length: 9 }, (_, i) => P({ t: 'bead', c: COLS[i % 7], s: 12, dec: 0, orbit: i })); anim(1800, (q) => { orb.forEach((p, i) => { const a = q * 9 + i / 9 * 6.28, r = (1 - q) * 160; p.x = CX + Math.cos(a) * r; p.y = CY + Math.sin(a) * r * .6 }) }, () => { orb.forEach((p) => (p.life = 0)); heroAt(CX, CY); bg.style.filter = 'brightness(1.6)'; setTimeout(() => (bg.style.filter = ''), 150); burst(CX, CY, '#ffd56a', 160); end() }) },
    20: (end) => { bg.style.background = '#000'; later(300, () => { bg.style.background = 'radial-gradient(60% 50% at 50% 42%,#ff2e6366,#0000),conic-gradient(from 0deg at 50% 42%,#ff2e6333,#ffd56a33,#7ee2a833,#6fb6ff33,#d78bff33,#ff2e6333),#05020d'; for (let i = 0; i < 3; i++) later(i * 250, () => ring(COLS[i])) }); for (let i = 0; i < 9; i++) P({ x: W * (i + .5) / 9, y: H, t: 'pillar', s: 14, c: COLS[i % 7], dec: .003 }); anim(2000, (q) => heroAt(CX, -160 + (CY + 160) * ease(q), .6 + .4 * q, 0, Math.min(1, q * 1.5)), () => { shake = 30; burst(CX, CY, '#fff', 200, [3, 9]); end() }) },
  }
  const THEME_P = { 4: 'drop', 5: 'star', 6: 'confetti', 7: 'spark', 8: 'shard', 9: 'drop', 10: 'coin', 11: 'bead', 12: 'petal', 13: 'spark', 14: 'confetti', 15: 'spark', 16: 'bubble', 17: 'shard', 18: 'feather', 19: 'bead', 20: 'confetti' }
  loop()
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const finale = () => {
    rays.style.opacity = 1; ban.style.opacity = 1; ban.style.transform = 'none'
    ring(L); later(220, () => ring('#fff')); later(440, () => ring(M))
    const shells = 6 + Math.round(Math.min(n, 30) / 2); for (let i = 0; i < shells; i++) later(300 + i * 230, shell)
    rain('coin', 60 + Math.min(n, 30) * 5, 3600); rain(THEME_P[n] ?? ['drop', 'star', 'confetti', 'spark', 'shard', 'coin', 'bead', 'petal', 'bubble', 'feather', 'cloud', 'slash'][(n * 5) % 12], 40 + Math.min(n, 40) * 2, 3600, [L, M, '#fff'])
    if (n >= 15) rain('confetti', 80, 3000, COLS)
    // Cấp càng cao, màn kết càng nhiều lớp.
    if (n >= 30) for (let i = 0; i < Math.floor(n / 20); i++) later(700 + i * 260, () => ring(COLS[i % 7], .012))
    if (n >= 50) for (let i = 0; i < 90; i++) { const a = i * .4, r = i * 1.4; P({ vx: Math.cos(a) * r / 30, vy: Math.sin(a) * r / 30, c: COLS[i % 7], s: R(1.6, 3), dec: .008, dr: .99 }) }
    if (n >= 70) for (let i = 0; i < 7; i++) P({ x: W * (i + .5) / 7, y: H, t: 'pillar', s: 12, c: COLS[i], dec: .004 })
    if (n >= 90) for (let i = 0; i < 6; i++) later(1500 + i * 200, shell)
    later(500, () => { amt.classList.add('on'); qb?.classList.add('on') })
  }
  // Nếu màn mở đầu gặp lỗi thì vẫn hiện quà và màn kết, không bao giờ đứng hình.
  const safeFinale = () => { try { finale() } catch { amt.classList.add('on') } }
  const ik = n <= 20 ? n : 4 + ((n * 7) % 17)
  if (reduce) { heroAt(CX, CY); safeFinale() } else { try { INTRO[ik](() => { heroAt(CX, CY); safeFinale() }) } catch { heroAt(CX, CY); safeFinale() } }
  later((reduce ? 3000 : 2000) + 6000 + Math.min(n, 40) * 60, done)
  return () => { alive = false; cancelAnimationFrame(raf); timers.forEach(clearTimeout); parts = []; root.style.transform = '' }
}
