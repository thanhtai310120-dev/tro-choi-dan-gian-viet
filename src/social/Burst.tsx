/**
 * Quà nổ xu: năm món có hiệu ứng riêng (cánh mai rơi, bánh chưng rơi nảy, lì xì bung, pháo hoa, rồng bay),
 * các món khác theo hạng (bình dân: mưa quà; sang: rơi nảy; quý: hào quang; huyền thoại: trời đêm pháo hoa và bay ngang).
 * Tặng nhiều món thì hiện tỉ lệ nổ của từng món. Bấm vào màn hình để tắt sớm.
 */
import { useEffect, useRef, useState } from 'react'
import { useBurst, type Burst } from './store'
import { ItemArt } from './art'
import { DragonArt } from '../games/rounds/art'
import { sfx, vipSound } from '../audio/sfx'
import { GIFT, tierOf } from './gifts'
import { runFx } from './fx'
import { runVipFx } from './vipfx'
import { VIP_GIFT } from './vip'

const pctCol = (p: number) => (p >= 300 ? '#ff6b86' : p >= 100 ? '#7ee2a8' : '#ffd9c2')
/** Tỉ lệ nổ của từng món; nhiều quá thì hiện 30 món đầu và cao nhất / thấp nhất. */
export function PctChips({ pcts, small }: { pcts: number[]; small?: boolean }) {
  if (pcts.length <= 1 && small) return <span className="ml-1"> · nổ <b style={{ color: pctCol(pcts[0] ?? 0) }}>{pcts[0]}%</b></span>
  const shown = pcts.slice(0, small ? 10 : 30)
  return (
    <span className={`flex flex-wrap items-center gap-1 ${small ? 'mt-0.5' : 'mt-2 max-w-[88vw] justify-center'}`}>
      {shown.map((p, i) => <b key={i} className={`rounded-md bg-[#0007] font-black tabular-nums ${small ? 'px-1 text-[10.5px]' : 'px-1.5 py-0.5 text-sm'}`} style={{ color: pctCol(p) }}>{p}%</b>)}
      {pcts.length > shown.length && <span className={small ? 'text-[10.5px] text-muted' : 'text-sm text-[#ffe9c2]'}>+{pcts.length - shown.length} món · cao nhất {Math.max(...pcts)}% · thấp nhất {Math.min(...pcts)}%</span>}
    </span>)
}

type Part = { x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; decay: number; rot: number; vr: number; s: number; type: string; color: string; sway: number; t: number; done?: boolean }
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

/** Rung điện thoại khi quà nổ từ 90% giá trị trở lên (máy không hỗ trợ thì bỏ qua). */
function buzz(b: Burst) {
  const g = b.item ? GIFT[b.item] : undefined
  if (!g || typeof navigator === 'undefined' || !('vibrate' in navigator)) return
  const r = b.amount / (g.price * Math.max(1, b.qty))
  if (r < .9) return
  try { navigator.vibrate(r >= 3.5 ? [180, 70, 180, 70, 400] : r >= 2 ? [120, 60, 120, 60, 220] : r >= 1 ? [100, 50, 160] : [90]) } catch { /* bỏ qua */ }
}

export function GiftBurst() {
  const b = useBurst((s) => s.queue[0]), pop = useBurst((s) => s.pop)
  useEffect(() => { if (b) buzz(b) }, [b])
  const [big, setBig] = useState<{ id: number; r: number } | null>(null)
  useEffect(() => {
    if (!b) return
    const g = b.item ? GIFT[b.item] : undefined, r = g ? b.amount / (g.price * Math.max(1, b.qty)) : 0
    if (r < .9) return
    const t = setTimeout(() => setBig({ id: b.id, r }), VIP_GIFT[b.item ?? ''] ? 3000 : 1900), t2 = setTimeout(() => setBig(null), (VIP_GIFT[b.item ?? ''] ? 3000 : 1900) + 1500)
    return () => { clearTimeout(t); clearTimeout(t2); setBig(null) }
  }, [b])
  if (!b) return null
  const flash = big && b && big.id === b.id ? <BigWin r={big.r} /> : null
  if (b.item && VIP_GIFT[b.item]) return <>{<RecipeView key={b.id} b={b} done={pop} vip />}{flash}</>
  return <>{CUSTOM.includes(b.item ?? '') || !b.item || !GIFT[b.item] ? <BurstView key={b.id} b={b} done={pop} /> : <RecipeView key={b.id} b={b} done={pop} />}{flash}</>
}

const CUSTOM = ['mai', 'banh', 'lixi', 'phao', 'rong']
/** Nổ to (từ 90% giá quà): loé sáng vàng, sóng sáng lan ra và chữ lớn; thay cho rung trên máy không rung được. */
function BigWin({ r }: { r: number }) {
  const text = r >= 3.5 ? 'SIÊU NỔ!!' : r >= 2 ? 'NỔ TO!' : r >= 1 ? 'NỔ ĐẸP!' : 'NỔ!'
  return (
    <div className="bigwin pointer-events-none fixed inset-0 z-[85]" aria-hidden>
      <div className="bigwin-flash" /><div className="bigwin-ring" /><div className="bigwin-ring bigwin-ring2" />
      <b className="bigwin-text" style={{ fontSize: r >= 3.5 ? 'clamp(46px,15vw,96px)' : r >= 2 ? 'clamp(40px,13vw,84px)' : 'clamp(34px,11vw,70px)' }}>{text}</b>
    </div>
  )
}
/** Các món còn lại: hiệu ứng riêng theo công thức của từng món. */
function RecipeView({ b, done, vip }: { b: Burst; done: () => void; vip?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (vip) vipSound(VIP_GIFT[b.item!].n); else sfx.win(); return (vip ? runVipFx : runFx)(box.current!, b.item!, b.amount, b.qty, done) }, [b, done, vip])
  return <div ref={box} className="fixed inset-0 z-[80] overflow-hidden" role="alert" aria-label={`+${b.amount.toLocaleString('vi-VN')} xu`} onClick={done} />
}

function BurstView({ b, done }: { b: Burst; done: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), drag = useRef<HTMLDivElement>(null)
  const g = b.item ? GIFT[b.item] : undefined, tier = g ? tierOf(g.price) : 1, custom = ['mai', 'banh', 'lixi', 'phao', 'rong'].includes(b.item ?? '')
  const [stage, setStage] = useState<'fx' | 'show'>(b.item === 'phao' || b.item === 'rong' || (!custom && tier === 4) ? 'fx' : 'show')
  const [rays, setRays] = useState(false)
  const [sky, setSky] = useState(false), [shake, setShake] = useState(false)
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const c = cv.current!, ctx = c.getContext('2d')!, W = innerWidth, H = innerHeight, dpr = Math.min(innerWidth < 600 ? 1.5 : 2, devicePixelRatio || 1)
    c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    let parts: Part[] = [], raf = 0, alive = true
    const timers: number[] = [], later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    const many = (n: number) => Math.round(n * (b.qty >= 99 ? 2.2 : b.qty >= 10 ? 1.4 : 1))
    const P = (o: Partial<Part>) => parts.push({ x: W / 2, y: H * .42, vx: 0, vy: 0, g: 0, drag: 1, life: 1, decay: .01, rot: 0, vr: 0, s: 10, type: 'coin', color: '#ffd56a', sway: 0, t: 0, ...o })
    const coins = (n: number, o: Partial<Part> = {}) => { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(3, 9); P({ ...o, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3, g: .28, drag: .99, rot: rnd(0, 6), vr: rnd(-.3, .3), s: rnd(9, 15), decay: rnd(.006, .011) }) } }
    const rain = (n: number, dur: number) => { for (let i = 0; i < n; i++) later(rnd(0, dur), () => P({ x: rnd(0, W), y: -20, vx: rnd(-.6, .6), vy: rnd(2, 5), g: .12, rot: rnd(0, 6), vr: rnd(-.2, .2), s: rnd(10, 17), decay: .004 })) }
    const burst = (x: number, y: number, color: string) => { const n = many(60); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, sp = rnd(2.5, 5.5); P({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: .05, drag: .985, s: rnd(1.6, 2.8), type: 'spark', color: Math.random() < .25 ? '#fff2b8' : color, decay: rnd(.008, .014) }) } if (Math.random() < .6) coins(6, { x, y }) }
    const draw = () => {
      if (!alive) return
      ctx.clearRect(0, 0, W, H)
      parts = parts.filter((p) => p.life > 0 && p.y < H + 60)
      for (const p of parts) {
        p.t++; p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx + (p.sway ? Math.sin(p.t / 18 + p.s) * p.sway : 0); p.y += p.vy; p.rot += p.vr; p.life -= p.decay
        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); ctx.translate(p.x, p.y); ctx.rotate(p.rot)
        if (p.type === 'coin') { ctx.scale(Math.abs(Math.cos(p.rot * 2)) * .8 + .2, 1); ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 7); ctx.fillStyle = '#e0a42c'; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, p.s * .78, 0, 7); ctx.fillStyle = '#ffd56a'; ctx.fill(); ctx.strokeStyle = '#b8862f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, p.s * .5, 0, 7); ctx.stroke() }
        else if (p.type === 'petal') { for (let i = 0; i < 5; i++) { ctx.rotate(Math.PI * 2 / 5); ctx.beginPath(); ctx.ellipse(0, -p.s * .55, p.s * .32, p.s * .55, 0, 0, 7); ctx.fillStyle = '#ffcf2e'; ctx.fill() } ctx.beginPath(); ctx.arc(0, 0, p.s * .22, 0, 7); ctx.fillStyle = '#e0662c'; ctx.fill() }
        else if (p.type === 'leaf') { ctx.fillStyle = p.color; ctx.fillRect(-p.s, -p.s * .35, p.s * 2, p.s * .7) }
        else if (p.type === 'note') { ctx.fillStyle = p.color; ctx.fillRect(-p.s, -p.s * .5, p.s * 2, p.s); ctx.strokeStyle = '#fff6'; ctx.strokeRect(-p.s * .8, -p.s * .32, p.s * 1.6, p.s * .64) }
        else if (p.type === 'emoji') { ctx.font = `${p.s * 2}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.color, 0, 0) }
        else if (p.type === 'spark') { ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 7); ctx.fillStyle = p.color; ctx.fill() }
        else if (p.type === 'shell') { ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fillStyle = '#fff2b8'; ctx.fill(); if (p.vy >= -1 && !p.done) { p.done = true; p.life = 0; burst(p.x, p.y, p.color) } }
        ctx.restore()
      }
      raf = requestAnimationFrame(draw)
    }
    sfx.win()
    if (!reduce) {
      const k = b.item
      if (k === 'mai') { const n = many(45); for (let i = 0; i < n; i++) later(rnd(0, 2600), () => P({ x: rnd(-20, W + 20), y: -20, vx: rnd(-.4, .4), vy: rnd(1, 2.2), sway: rnd(.6, 1.6), rot: rnd(0, 6), vr: rnd(-.05, .05), s: rnd(9, 16), type: 'petal', decay: .0025 })); later(400, () => coins(many(14))) }
      else if (k === 'banh') later(520, () => { setShake(true); for (let i = 0; i < many(18); i++) { const a = rnd(Math.PI, Math.PI * 2); P({ y: H * .45, vx: Math.cos(a) * rnd(2, 7), vy: Math.sin(a) * rnd(3, 8), g: .3, rot: rnd(0, 6), vr: rnd(-.3, .3), s: rnd(7, 12), type: 'leaf', color: Math.random() < .5 ? '#2f7d32' : '#66bb6a', decay: .012 }) } coins(many(26), { y: H * .45 }) })
      else if (k === 'lixi') later(1150, () => { for (let i = 0; i < many(30); i++) P({ vx: rnd(-4, 4), vy: rnd(-13, -6), g: .25, rot: rnd(0, 6), vr: rnd(-.25, .25), s: rnd(9, 15), decay: .007 }); for (let i = 0; i < many(14); i++) P({ vx: rnd(-3, 3), vy: rnd(-11, -5), g: .12, drag: .99, sway: rnd(.5, 1.2), rot: rnd(0, 6), vr: rnd(-.12, .12), s: rnd(10, 14), type: 'note', color: Math.random() < .5 ? '#d0162e' : '#2f8f5a', decay: .005 }) })
      else if (k === 'phao') { setSky(true); const shells = Math.round(4 * (b.qty >= 99 ? 2.5 : b.qty >= 10 ? 1.6 : 1)), cols = ['#ff4d6d', '#ffd56a', '#7ee2a8', '#6fb6ff', '#ff9a3c', '#d78bff']; for (let i = 0; i < shells; i++) later(i * 420 + rnd(0, 200), () => P({ x: rnd(W * .15, W * .85), y: H + 10, vy: -rnd(H / 75, H / 60), vx: rnd(-.8, .8), g: .2, type: 'shell', color: cols[i % cols.length], decay: 0 })); later(shells * 420 + 300, () => { setStage('show'); coins(many(16)) }) }
      else if (k === 'rong') {
        setShake(true); const t0 = performance.now(), dur = 2300, d = drag.current!
        const fly = (now: number) => { if (!alive) return; const q = Math.min(1, (now - t0) / dur), x = -180 + (W + 220) * q, y = H * .32 + Math.sin(q * Math.PI * 3) * H * .1; d.style.transform = `translate(${x}px,${y - 80}px) rotate(${Math.cos(q * Math.PI * 3) * 14}deg)`; for (let i = 0; i < 3; i++) P({ x: x + 40, y: y + rnd(-14, 14), vx: rnd(-1.5, -.3), vy: rnd(-.6, .6), g: .02, s: rnd(1.8, 3.4), type: 'spark', color: Math.random() < .5 ? '#ffd56a' : '#fff2b8', decay: .018 }); if (q < 1) requestAnimationFrame(fly); else { d.style.opacity = '0'; setStage('show'); coins(many(30)); rain(many(90), 2200) } }
        requestAnimationFrame(fly)
      } else if (g && tier === 1) { const n = many(26); for (let i = 0; i < n; i++) later(rnd(0, 2200), () => P({ x: rnd(10, W - 10), y: -30, vx: rnd(-.5, .5), vy: rnd(1.5, 3.2), sway: rnd(.3, 1), rot: rnd(-.4, .4), vr: rnd(-.03, .03), s: rnd(11, 18), type: 'emoji', color: g.e, decay: .003 })); later(350, () => coins(many(14))) }
      else if (g && tier === 2) later(520, () => { setShake(true); for (let i = 0; i < many(16); i++) { const a = rnd(Math.PI, Math.PI * 2); P({ y: H * .45, vx: Math.cos(a) * rnd(2, 7), vy: Math.sin(a) * rnd(4, 9), g: .3, rot: rnd(0, 6), vr: rnd(-.2, .2), s: rnd(10, 15), type: 'emoji', color: g.e, decay: .01 }) } coins(many(28), { y: H * .45 }) })
      else if (g && tier === 3) { setRays(true); later(300, () => { coins(many(34)); for (let i = 0; i < many(18); i++) { const a = rnd(0, Math.PI * 2), sp = rnd(3, 8); P({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, g: .18, drag: .99, rot: rnd(-.5, .5), vr: rnd(-.1, .1), s: rnd(12, 18), type: 'emoji', color: g.e, decay: .007 }) } }); later(1200, () => rain(many(50), 1800)) }
      else if (g && tier === 4) {
        setSky(true); setShake(true); const cols = ['#ff4d6d', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff']
        for (let i = 0; i < 5; i++) later(i * 330 + rnd(0, 150), () => P({ x: rnd(W * .15, W * .85), y: H + 10, vy: -rnd(H / 75, H / 60), vx: rnd(-.8, .8), g: .2, type: 'shell', color: cols[i % cols.length], decay: 0 }))
        const t0 = performance.now(), dur = 2000, d = drag.current!
        const fly = (now: number) => { if (!alive) return; const q = Math.min(1, (now - t0) / dur), x = -140 + (W + 180) * q, y = H * .3 + Math.sin(q * Math.PI * 2) * H * .08; d.style.transform = `translate(${x}px,${y - 60}px)`; for (let i = 0; i < 2; i++) P({ x: x + 10, y: y + rnd(-10, 10), vx: rnd(-1.5, -.3), vy: rnd(-.6, .6), g: .02, s: rnd(1.8, 3.4), type: 'spark', color: Math.random() < .5 ? '#ffd56a' : '#e7b8ff', decay: .018 }); if (q < 1) requestAnimationFrame(fly); else { d.style.opacity = '0'; setRays(true); setStage('show'); coins(many(30)); rain(many(90), 2200) } }
        later(500, () => requestAnimationFrame(fly))
      } else coins(many(26))
      raf = requestAnimationFrame(draw)
    }
    const total = (b.item === 'rong' || (!custom && tier === 4) ? 6400 : b.item === 'phao' ? 5600 : tier === 3 ? 5000 : 4400) 
    later(total, done)
    return () => { alive = false; cancelAnimationFrame(raf); timers.forEach(clearTimeout) }
  }, [b, done])
  return (
    <div ref={box} className={`fixed inset-0 z-[80] overflow-hidden ${shake ? 'burst-shake' : ''}`} role="alert" onClick={done}>
      <div className="absolute inset-0 bg-[#000a] transition-colors duration-500" style={sky ? { background: 'radial-gradient(120% 90% at 50% 100%,#1c0a3a,#05020d)' } : undefined} />
      <canvas ref={cv} className="absolute inset-0 h-full w-full" aria-hidden />
      {rays && <div className="burst-rays pointer-events-none absolute top-1/2 left-1/2 size-[160vmax] -translate-x-1/2 -translate-y-1/2" aria-hidden />}
      {!custom && tier === 4 && g && <div ref={drag} className="absolute top-0 left-0 text-[120px] leading-none drop-shadow-[0_0_18px_#e7b8ff]" aria-hidden>{g.e}</div>}
      {b.item === 'rong' && <div ref={drag} className="absolute top-0 left-0 drop-shadow-[0_0_16px_#ffd56a]" aria-hidden><DragonArt size={170} /></div>}
      {stage === 'show' && <div className="absolute inset-0 grid place-items-center">
        <div className="flex flex-col items-center">
          <span className={`relative ${b.item === 'banh' ? 'burst-drop' : b.item === 'lixi' ? 'burst-wobble' : 'burst-pop'}`}>
            <ItemArt k={b.item} size={120} />
            {b.qty > 1 && <b className="absolute -right-8 -top-1 rounded-full bg-[linear-gradient(#fff2b8,#e0a42c)] px-2.5 py-0.5 text-lg font-black text-[#5a0a12] shadow-[0_2px_0_#6e3f06]">×{b.qty}</b>}
          </span>
<p className="burst-text mt-4 whitespace-nowrap font-slab text-[clamp(26px,8.5vw,48px)] font-black [text-shadow:0_3px_0_#0009,0_0_22px_#ffd56a]" style={{ color: '#fff2b8' }}>+{b.amount.toLocaleString('vi-VN')} xu</p>
        </div>
      </div>}
    </div>
  )
}
