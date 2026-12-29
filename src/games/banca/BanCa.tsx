/** Bắn Cá kiểu máy ăn xu: chơi xoay ngang, mỗi viên đạn tốn xu, trúng cá được trả theo hệ số. Không giới hạn tổng đạn, tùy số xu đang có. */
import { useEffect, useRef, useState } from 'react'
import { sfx } from '../../audio/sfx'
import { go, useUI } from '../../store/ui'
import { useWallet } from '../wallet'
import { vn } from '../solo/daily'

const LW = 1280, LH = 720, CAP = Number.MAX_SAFE_INTEGER, RTP = 0.95
const BETS = [100, 500, 1000, 5000, 10000, 50000, 100000]
interface Kind { name: string; mult: number; r: number; speed: number; body?: string; fin?: string; stripes?: number; emoji?: string; w: number }
const KINDS: Kind[] = [
  { name: 'Cá vàng', mult: 2, r: 20, speed: 1.6, body: '#ffb02a', fin: '#ffe08a', stripes: 0, w: 30 },
  { name: 'Cá hề', mult: 3, r: 22, speed: 1.5, body: '#ff7a2a', fin: '#fff', stripes: 2, w: 24 },
  { name: 'Cá xanh', mult: 4, r: 22, speed: 1.8, body: '#2ad0ff', fin: '#1a7ad0', stripes: 0, w: 18 },
  { name: 'Cá tím', mult: 5, r: 24, speed: 1.4, body: '#a85aff', fin: '#e0c8ff', stripes: 3, w: 14 },
  { name: 'Cá nóc', mult: 8, r: 30, speed: 1.1, emoji: '🐡', w: 8 },
  { name: 'Rùa biển', mult: 10, r: 34, speed: 0.9, emoji: '🐢', w: 7 },
  { name: 'Mực', mult: 12, r: 34, speed: 1.2, emoji: '🦑', w: 6 },
  { name: 'Cá mập', mult: 30, r: 62, speed: 0.9, body: '#6f8aa8', fin: '#4a6480', stripes: 0, w: 3 },
  { name: 'Cá voi', mult: 50, r: 80, speed: 0.6, emoji: '🐋', w: 1.6 },
  { name: 'Cá rồng vàng', mult: 100, r: 70, speed: 0.75, body: '#ffd200', fin: '#ff6a00', stripes: 4, w: 0.8 },
]
interface Fish { id: number; k: Kind; x: number; y: number; vx: number; vy: number; ph: number; hit: number; dead: number }
interface Shot { x: number; y: number; vx: number; vy: number; bet: number; me: boolean; life: number; seat: number }
interface Fx { x: number; y: number; t: number; text?: string; net?: boolean; coin?: boolean; tx?: number; ty?: number }
const SEATS = [{ x: LW * 0.5, me: true }, { x: LW * 0.17, me: false, name: 'Máy Tí' }, { x: LW * 0.83, me: false, name: 'Máy Sửu' }]

export function BanCa() {
  const xu = useWallet((w) => w.xu), toast = useUI((u) => u.toast)
  const cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null)
  const [portrait, setPortrait] = useState(() => innerHeight > innerWidth)
  const [betI, setBetI] = useState(2), [auto, setAuto] = useState(false), [lock, setLock] = useState(false), [, force] = useState(0)
  const st = useRef({ fish: [] as Fish[], shots: [] as Shot[], fx: [] as Fx[], aim: { x: LW / 2, y: LH / 2 }, angle: [-Math.PI / 2, -Math.PI / 2, -Math.PI / 2], id: 1, last: 0, spent: 0, won: 0, pend: 0, seq: 0, sid: `${Date.now().toString(36)}`, target: null as Fish | null, down: false })
  const bet = BETS[betI], cfg = useRef({ auto, lock, bet })
  cfg.current = { auto, lock, bet }

  useEffect(() => { const f = () => setPortrait(innerHeight > innerWidth); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  // Ghi xu theo đợt mỗi 3 giây, tránh gửi lên máy chủ từng viên đạn.
  const flush = () => { const s = st.current; if (!s.pend) return; const d = s.pend; s.pend = 0; useWallet.getState().settle(`bc:${s.sid}:${s.seq++}`, d) }
  useEffect(() => { const t = setInterval(flush, 8000); return () => { clearInterval(t); flush() } }, [])

  const spawn = (s: typeof st.current) => {
    const tot = KINDS.reduce((a, k) => a + k.w, 0); let r = Math.random() * tot, k = KINDS[0]
    for (const q of KINDS) { r -= q.w; if (r <= 0) { k = q; break } }
    const left = Math.random() < 0.5, y = 80 + Math.random() * (LH - 260)
    const sp = k.speed * (0.8 + Math.random() * 0.4)
    s.fish.push({ id: s.id++, k, x: left ? -k.r * 2 : LW + k.r * 2, y, vx: left ? sp : -sp, vy: (Math.random() - 0.5) * 0.4, ph: Math.random() * 6, hit: 0, dead: 0 })
  }
  const fire = (seat: number, tx: number, ty: number, b: number, me: boolean) => {
    const s = st.current, ox = SEATS[seat].x, oy = LH - 30, a = Math.atan2(ty - oy, tx - ox)
    s.angle[seat] = Math.min(-0.15, Math.max(-Math.PI + 0.15, a))
    const aa = s.angle[seat]
    s.shots.push({ x: ox + Math.cos(aa) * 60, y: oy + Math.sin(aa) * 60, vx: Math.cos(aa) * 14, vy: Math.sin(aa) * 14, bet: b, me, life: 220, seat })
  }
  const myFire = () => {
    const s = st.current, now = performance.now()
    if (now - s.last < 180) return
    if (s.spent + cfg.current.bet > CAP) { toast(`Lượt này đã bắn đủ ${vn(CAP)} xu. Bấm “Lượt mới” để chơi tiếp.`, 'error'); setAuto(false); return }
    if (useWallet.getState().xu + s.pend < cfg.current.bet) { toast('Không đủ xu để bắn.', 'error'); setAuto(false); return }
    s.last = now; s.spent += cfg.current.bet; s.pend -= cfg.current.bet
    const t = cfg.current.lock && s.target && !s.target.dead ? s.target : null
    fire(0, t ? t.x : s.aim.x, t ? t.y : s.aim.y, cfg.current.bet, true); force((x) => x + 1)
  }

  useEffect(() => {
    let raf = 0, frame = 0
    const s = st.current
    for (let i = 0; i < 8; i++) { spawn(s); s.fish[s.fish.length - 1].x = 100 + Math.random() * (LW - 200) }
    const loop = () => {
      frame++
      if (s.fish.length < 16 && frame % 40 === 0) spawn(s)
      for (const f of s.fish) { if (f.dead) { f.dead++; continue } f.x += f.vx; f.y += f.vy + Math.sin((frame + f.ph * 30) / 50) * 0.3; f.ph += 0.15; if (f.y < 60 || f.y > LH - 200) f.vy = -f.vy }
      s.fish = s.fish.filter((f) => f.dead < 40 && f.x > -260 && f.x < LW + 260)
      // Súng máy bắn vu vơ cho đông vui (chỉ là hình, không tính xu của bạn).
      for (let k = 1; k < SEATS.length; k++) if (frame % (24 + k * 9) === 0 && s.fish.length) { const f = s.fish[Math.floor(Math.random() * s.fish.length)]; fire(k, f.x, f.y, 500, false) }
      if (s.down || cfg.current.auto) myFire()
      for (const b of s.shots) {
        b.x += b.vx; b.y += b.vy; b.life--
        if (b.x < 0 || b.x > LW) { b.vx = -b.vx; b.x = Math.max(0, Math.min(LW, b.x)) }
        if (b.y < 0) { b.vy = -b.vy; b.y = 0 }
        for (const f of s.fish) {
          if (f.dead || (b.x - f.x) ** 2 + (b.y - f.y) ** 2 > (f.k.r * 0.9) ** 2) continue
          b.life = 0; f.hit = 8; s.fx.push({ x: b.x, y: b.y, t: 0, net: true })
          if (Math.random() < RTP / f.k.mult) {
            f.dead = 1
            if (b.me) {
              const win = b.bet * f.k.mult; s.pend += win; s.won += win
              s.fx.push({ x: f.x, y: f.y - 20, t: 0, text: `+${vn(win)}` })
              for (let c = 0; c < Math.min(12, 2 + f.k.mult / 5); c++) s.fx.push({ x: f.x + (Math.random() - 0.5) * 50, y: f.y + (Math.random() - 0.5) * 30, t: -c * 2, coin: true, tx: SEATS[0].x, ty: LH - 30 })
              if (f.k.mult >= 30) { sfx.win(); toast(`🎉 Bắt được ${f.k.name}! +${vn(win)} xu`, 'good') } else sfx.mark()
            }
          }
          break
        }
      }
      s.shots = s.shots.filter((b) => b.life > 0 && b.y < LH + 20)
      for (const e of s.fx) e.t++
      s.fx = s.fx.filter((e) => e.t < (e.coin ? 50 : 40))
      draw(s, frame); raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function draw(s: typeof st.current, frame: number) {
    const c = cv.current; if (!c) return
    const dpr = Math.min(2, devicePixelRatio || 1), cw = c.clientWidth, ch = c.clientHeight
    if (c.width !== Math.round(cw * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr) }
    const x = c.getContext('2d')!; x.setTransform(c.width / LW, 0, 0, c.height / LH, 0, 0)
    const sea = x.createLinearGradient(0, 0, 0, LH); sea.addColorStop(0, '#1aa0d8'); sea.addColorStop(0.6, '#0a5a9a'); sea.addColorStop(1, '#06305a')
    x.fillStyle = sea; x.fillRect(0, 0, LW, LH)
    x.fillStyle = '#ffffff0d'; for (const rx of [120, 520, 940]) { x.beginPath(); x.moveTo(rx + Math.sin(frame / 90) * 20, 0); x.lineTo(rx + 70, 0); x.lineTo(rx + 220, LH); x.lineTo(rx + 110, LH); x.fill() }
    x.fillStyle = '#d8b878'; x.beginPath(); x.moveTo(0, LH - 50); for (let i = 0; i <= 8; i++) x.quadraticCurveTo(i * 160 + 80, LH - 70 + (i % 2) * 30, (i + 1) * 160, LH - 52); x.lineTo(LW, LH); x.lineTo(0, LH); x.fill()
    x.fillStyle = '#2f9a6a'; for (const [sx, h] of [[60, 120], [90, 80], [1180, 140], [1210, 90]]) { x.beginPath(); x.moveTo(sx, LH - 50); x.quadraticCurveTo(sx - 20 + Math.sin(frame / 40 + sx) * 10, LH - 50 - h / 2, sx + 4, LH - 50 - h); x.quadraticCurveTo(sx + 8, LH - 50 - h / 2, sx + 12, LH - 50); x.fill() }
    x.strokeStyle = '#ffffff55'; x.lineWidth = 1.5; for (let i = 0; i < 18; i++) { const bx = (i * 173 + frame * 0.3) % LW, by = LH - ((i * 97 + frame * (0.6 + (i % 3) * 0.3)) % LH); x.beginPath(); x.arc(bx, by, 2 + (i % 4), 0, 7); x.stroke() }
    for (const f of s.fish) drawFish(x, f)
    for (const b of s.shots) { x.fillStyle = b.me ? '#ffd200' : '#9ad0ff'; x.beginPath(); x.ellipse(b.x, b.y, 9, 5, Math.atan2(b.vy, b.vx), 0, 7); x.fill(); x.strokeStyle = '#fff8'; x.stroke() }
    for (const e of s.fx) {
      if (e.net) { x.strokeStyle = `rgba(255,210,0,${1 - e.t / 40})`; x.lineWidth = 3; x.setLineDash([8, 5]); x.beginPath(); x.arc(e.x, e.y, 20 + e.t * 1.2, 0, 7); x.stroke(); x.setLineDash([]) }
      if (e.text) { x.fillStyle = '#ffd200'; x.strokeStyle = '#5a3a00'; x.lineWidth = 4; x.font = '900 34px sans-serif'; x.textAlign = 'center'; const yy = e.y - e.t; x.strokeText(e.text, e.x, yy); x.fillText(e.text, e.x, yy) }
      if (e.coin && e.t > 0) { const p = Math.min(1, e.t / 45), cx = e.x + (e.tx! - e.x) * p * p, cy = e.y + (e.ty! - e.y) * p * p - Math.sin(p * Math.PI) * 60; x.fillStyle = '#ffd200'; x.beginPath(); x.arc(cx, cy, 10, 0, 7); x.fill(); x.strokeStyle = '#b8862f'; x.lineWidth = 2; x.stroke() }
    }
    if (cfg.current.lock && s.target && !s.target.dead) { const t = s.target; x.strokeStyle = '#ff4d5e'; x.lineWidth = 3; x.beginPath(); x.arc(t.x, t.y, t.k.r + 10, 0, 7); x.moveTo(t.x - t.k.r - 18, t.y); x.lineTo(t.x - t.k.r, t.y); x.moveTo(t.x + t.k.r, t.y); x.lineTo(t.x + t.k.r + 18, t.y); x.stroke() }
    SEATS.forEach((p, k) => {
      x.save(); x.translate(p.x, LH - 30); x.rotate(s.angle[k] + Math.PI / 2)
      x.fillStyle = p.me ? '#ffd200' : '#9ad0ff'; x.strokeStyle = '#5a3a00'; x.lineWidth = 3; x.beginPath(); x.roundRect(-14, -70, 28, 62, 7); x.fill(); x.stroke()
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-18, -78, 36, 14, 5); x.fill(); x.stroke(); x.restore()
      x.fillStyle = '#2a3a5a'; x.strokeStyle = p.me ? '#ffd200' : '#9ad0ff'; x.lineWidth = 5; x.beginPath(); x.arc(p.x, LH - 30, 34, 0, 7); x.fill(); x.stroke()
      x.fillStyle = '#fff'; x.font = '900 18px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(p.me ? (cfg.current.bet >= 1000 ? `${cfg.current.bet / 1000}K` : String(cfg.current.bet)) : '500', p.x, LH - 29); x.textBaseline = 'alphabetic'
    })
  }
  function drawFish(x: CanvasRenderingContext2D, f: Fish) {
    const k = f.k, dir = f.vx >= 0 ? 1 : -1
    x.save(); x.translate(f.x, f.y); if (f.dead) { x.globalAlpha = 1 - f.dead / 40; x.rotate(f.dead * 0.3) }
    if (f.hit > 0) { f.hit--; x.filter = 'brightness(1.8)' }
    if (k.emoji) { x.scale(-dir, 1); x.font = `${k.r * 2}px serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k.emoji, 0, 0) }
    else {
      x.scale(dir * k.r / 22, k.r / 22); const tail = Math.sin(f.ph) * 4
      x.fillStyle = k.fin!; x.beginPath(); x.moveTo(-18, 0); x.lineTo(-34, -12 + tail); x.lineTo(-30, 0); x.lineTo(-34, 12 + tail); x.fill()
      x.beginPath(); x.moveTo(-4, -12); x.lineTo(6, -21); x.lineTo(10, -11); x.fill()
      x.fillStyle = k.body!; x.beginPath(); x.moveTo(-22, 0); x.quadraticCurveTo(0, -19, 23, 0); x.quadraticCurveTo(0, 19, -22, 0); x.fill()
      if (k.name === 'Cá mập') { x.fillStyle = '#dfe8f0'; x.beginPath(); x.moveTo(-18, 4); x.quadraticCurveTo(0, 15, 20, 3); x.quadraticCurveTo(0, 9, -18, 4); x.fill() }
      x.strokeStyle = '#ffffffcc'; x.lineWidth = 2.5; for (let i = 0; i < (k.stripes ?? 0); i++) { x.beginPath(); x.moveTo(-8 + i * 7, -11); x.quadraticCurveTo(-5 + i * 7, 0, -8 + i * 7, 11); x.stroke() }
      x.fillStyle = '#fff'; x.beginPath(); x.arc(13, -3, 3.4, 0, 7); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc(14, -3, 1.8, 0, 7); x.fill()
    }
    x.restore()
    if (k.mult >= 30 && !f.dead) { x.fillStyle = '#0009'; x.beginPath(); x.roundRect(f.x - 30, f.y - k.r - 30, 60, 22, 11); x.fill(); x.fillStyle = '#ffd200'; x.font = '900 15px sans-serif'; x.textAlign = 'center'; x.fillText(`×${k.mult}`, f.x, f.y - k.r - 14) }
  }

  const toLogical = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    return portrait ? { x: ((e.clientY - r.top) / r.height) * LW, y: ((r.right - e.clientX) / r.width) * LH } : { x: ((e.clientX - r.left) / r.width) * LW, y: ((e.clientY - r.top) / r.height) * LH }
  }
  const onDown = (e: React.PointerEvent) => {
    const s = st.current, p = toLogical(e); s.aim = p
    if (lock) { const f = s.fish.filter((q) => !q.dead).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (f) s.target = f }
    s.down = true; (e.target as Element).setPointerCapture?.(e.pointerId)
  }
  const s = st.current, shown = xu + s.pend
  const wrap = portrait ? { width: '100dvh', height: '100dvw', transform: 'rotate(90deg)', transformOrigin: 'top left', left: '100dvw', top: 0 } : { width: '100dvw', height: '100dvh', left: 0, top: 0 }
  const pill = 'rounded-xl bg-black/55 px-3 py-1.5 text-sm font-extrabold text-white shadow-[inset_0_0_0_1.5px_#ffd20066]'
  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#06305a]">
      <div ref={box} className="absolute" style={wrap}>
        <canvas ref={cv} className="absolute inset-0 size-full touch-none select-none" onPointerDown={onDown}
          onPointerMove={(e) => { st.current.aim = toLogical(e) }} onPointerUp={() => { st.current.down = false }} onPointerCancel={() => { st.current.down = false }} aria-label="Biển cá, chạm để bắn" />
        <div className="pointer-events-none absolute inset-x-3 top-2 flex items-center gap-2">
          <button className="pointer-events-auto grid size-10 place-items-center rounded-full bg-black/60 text-xl font-black text-[#ffd200]" onClick={() => { flush(); go('home') }} aria-label="Quay lại">‹</button>
          <span className={`${pill} !text-[#ffd200]`}>🪙 {vn(shown)}</span>
          <span className={pill}>Đã bắn {vn(s.spent)}</span>
          {s.won > 0 && <span className={pill}>Ăn {vn(s.won)}</span>}
          <span className="flex-1" />
          <button className={`${pill} pointer-events-auto ${lock ? '!bg-[#c8102e]' : ''}`} onClick={() => setLock(!lock)}>🎯 Tự ngắm</button>
          <button className={`${pill} pointer-events-auto ${auto ? '!bg-[#1f7a5a]' : ''}`} onClick={() => setAuto(!auto)}>🔁 Tự bắn</button>
        </div>
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-[118px]">
          <button className="grid size-10 place-items-center rounded-full bg-white text-2xl font-black text-[#3a0610] shadow-[0_3px_0_#0006]" onClick={() => setBetI(Math.max(0, betI - 1))} aria-label="Giảm mức đạn">−</button>
          <button className="grid size-10 place-items-center rounded-full bg-white text-2xl font-black text-[#3a0610] shadow-[0_3px_0_#0006]" onClick={() => setBetI(Math.min(BETS.length - 1, betI + 1))} aria-label="Tăng mức đạn">+</button>
        </div>
        <p className="pointer-events-none absolute left-1/2 top-14 -translate-x-1/2 whitespace-nowrap rounded-lg bg-black/50 px-3 py-1 text-xs text-white">Chạm hoặc giữ để bắn · {vn(bet)} xu/viên · cá nhỏ ×2–×5 · cá mập ×30 · cá voi ×50 · cá rồng vàng ×100</p>
        {s.spent + bet > CAP && (
          <div className="absolute inset-0 grid place-items-center bg-black/60">
            <div className="rounded-2xl bg-[#2a0308] p-6 text-center text-white shadow-[inset_0_0_0_2px_#b8862f]">
              <p className="font-slab text-2xl font-black text-[#f7d36b]">Hết lượt bắn</p>
              <p className="mt-1">Đã bắn {vn(s.spent)} xu · ăn {vn(s.won)} xu</p>
              <button className="btn btn-gold mt-4 w-full" onClick={() => { flush(); Object.assign(st.current, { spent: 0, won: 0, sid: Date.now().toString(36), seq: 0 }); force((v) => v + 1) }}>Lượt mới</button>
            </div>
          </div>)}
      </div>
    </div>
  )
}
