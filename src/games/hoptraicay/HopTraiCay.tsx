/** Hợp Trái Cây (kiểu game dưa hấu): kéo ngang rồi thả, hai trái giống nhau chạm là gộp. Mỗi 1.000 điểm +500 xu, tối đa 20.000 xu mỗi ngày. */
import { useEffect, useRef, useState } from 'react'
import { sfx } from '../../audio/sfx'
import { go } from '../../store/ui'
import { useWallet } from '../wallet'
import { dailyCounter, store, today, vn } from '../solo/daily'
import { drop, FRUITS, H, LINE, newWorld, nextKind, step, W, type World } from './physics'

const STEP = 1000, REWARD = 500, DAILY_MAX = 40, paid = dailyCounter('htc-paid'), best = store('htc-best', { score: 0 })

export function HopTraiCay() {
  const cv = useRef<HTMLCanvasElement>(null), wrap = useRef<HTMLDivElement>(null)
  const world = useRef<World>(newWorld()), aim = useRef(W / 2), cool = useRef(0), paidUpTo = useRef(0)
  const [cur, setCur] = useState(nextKind), [nxt, setNxt] = useState(nextKind), [score, setScore] = useState(0), [over, setOver] = useState(false)
  const [record, setRecord] = useState(best.read().score), [earned, setEarned] = useState(0)
  const curRef = useRef(cur); curRef.current = cur

  useEffect(() => {
    let raf = 0, last = 0
    const loop = () => {
      const w = world.current
      const before = w.fruits.length; step(w)
      if (w.fruits.length < before) sfx.mark()
      if (w.score !== last) {
        last = w.score; setScore(w.score)
        // Thưởng xu khi vượt mốc 1.000 điểm.
        while (Math.floor(w.score / STEP) > paidUpTo.current) {
          paidUpTo.current++
          if (paid.used() < DAILY_MAX) { const n = paid.add(); useWallet.getState().settle(`htc:${today()}:${n}`, REWARD); setEarned((e) => e + REWARD) }
        }
      }
      if (w.over) { setOver(true); sfx.error() }
      else { cool.current = Math.max(0, cool.current - 1); draw(); raf = requestAnimationFrame(loop) }
      if (w.over) draw()
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [over])
  useEffect(() => { if (score > record) { best.write({ score }); setRecord(score) } }, [score, record])

  function draw() {
    const c = cv.current; if (!c) return
    const dpr = Math.min(2, devicePixelRatio || 1), cw = c.clientWidth, ch = c.clientHeight
    if (c.width !== Math.round(cw * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr) }
    const x = c.getContext('2d')!, k = c.width / W, w = world.current
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H)
    x.strokeStyle = w.danger ? `rgba(232,49,74,${0.5 + 0.5 * Math.sin(w.danger / 4)})` : '#e8314a88'; x.setLineDash([8, 6]); x.lineWidth = 2
    x.beginPath(); x.moveTo(0, LINE); x.lineTo(W, LINE); x.stroke(); x.setLineDash([])
    if (!w.over) {
      const f = FRUITS[curRef.current], ax = Math.max(f.r, Math.min(W - f.r, aim.current))
      x.strokeStyle = '#c8864a55'; x.setLineDash([4, 6]); x.beginPath(); x.moveTo(ax, f.r * 2 + 10); x.lineTo(ax, H); x.stroke(); x.setLineDash([])
      if (!cool.current) fruit(x, ax, f.r + 8, curRef.current, 1)
    }
    for (const fr of w.fruits) fruit(x, fr.x, fr.y, fr.k, Math.min(1, fr.age / 6 + 0.6))
    for (const m of w.merges) { x.fillStyle = `rgba(255,255,255,${0.6 - m.t / 40})`; x.beginPath(); x.arc(m.x, m.y, FRUITS[m.k].r + m.t * 1.5, 0, 7); x.fill() }
  }
  function fruit(x: CanvasRenderingContext2D, px: number, py: number, k: number, s: number) {
    const f = FRUITS[k], r = f.r * s
    const g = x.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r)
    g.addColorStop(0, '#ffffffcc'); g.addColorStop(0.35, f.c); g.addColorStop(1, '#00000055')
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill()
    x.font = `${r * 1.25}px serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(f.e, px, py + r * 0.06)
  }

  const toX = (e: React.PointerEvent) => { const r = wrap.current!.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * W }
  const release = (e: React.PointerEvent) => {
    if (over || cool.current) return
    aim.current = toX(e); drop(world.current, cur, aim.current); sfx.tap()
    cool.current = 32; setCur(nxt); setNxt(nextKind())
  }
  const restart = () => { world.current = newWorld(); paidUpTo.current = 0; setScore(0); setEarned(0); setCur(nextKind()); setNxt(nextKind()); setOver(false) }

  return (
    <div className="flex min-h-dvh select-none flex-col bg-[linear-gradient(#ffe7c2,#ffd79a)] text-[#7a3a0a]">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-3 pb-3 pt-3">
        <header className="flex items-center gap-3">
          <button className="grid size-10 place-items-center rounded-full bg-white text-xl font-black text-[#c86a1a] shadow-[0_3px_0_#0002]" onClick={() => go('home')} aria-label="Quay lại">‹</button>
          <span className="flex-1" />
          <span className="rounded-full bg-white px-3 py-1 font-black text-[#c86a1a]">🏆 {vn(record)}</span>
        </header>
        <div className="mt-1 flex items-center justify-between px-1">
          <div><p className="text-xs font-extrabold">ĐIỂM</p><p className="text-4xl font-black leading-none">{vn(score)}</p></div>
          <div className="rounded-2xl bg-white px-3 py-1.5 text-center shadow-[0_3px_0_#0002]"><p className="text-[11px] font-extrabold">TIẾP THEO</p><p className="text-3xl leading-tight">{FRUITS[nxt].e}</p></div>
        </div>
        <div ref={wrap} className="relative mx-auto mt-2 w-full touch-none rounded-b-[26px] bg-[linear-gradient(#fff5e0,#ffe3b0)] shadow-[inset_0_0_0_5px_#c8864a,inset_0_-6px_0_5px_#a86a3a]" style={{ aspectRatio: `${W} / ${H}`, maxHeight: '68dvh', maxWidth: `calc(68dvh * ${W / H})` }}
          onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); aim.current = toX(e) }} onPointerMove={(e) => { aim.current = toX(e) }} onPointerUp={release}>
          <canvas ref={cv} className="absolute inset-0 size-full" aria-label="Hũ trái cây: kéo ngang rồi thả tay" />
          {over && (
            <div className="absolute inset-0 grid place-items-center rounded-b-[26px] bg-[#7a3a0acc] text-center text-white">
              <div><p className="text-3xl font-black">Tràn hũ rồi!</p><p className="mt-1">Điểm: {vn(score)}{score >= record && score > 0 ? ' · Kỷ lục mới 🎉' : ''}</p>
                {earned > 0 && <p className="text-[#ffd23a]">+{vn(earned)} xu</p>}
                <button className="btn btn-gold mt-3" onClick={restart}>Chơi lại</button></div>
            </div>)}
        </div>
        <div className="mt-3 rounded-2xl bg-white px-3 py-2 shadow-[0_3px_0_#0002]">
          <div className="flex items-end justify-between">{FRUITS.map((f, i) => <span key={i} style={{ fontSize: 14 + i * 1.6 }}>{f.e}</span>)}</div>
          <p className="mt-1 text-[11px] font-bold">Kéo ngang rồi thả · 2 trái giống nhau chạm là gộp · tràn vạch đỏ là thua · mỗi 1.000 điểm +500 xu (hôm nay đã nhận {vn(paid.used() * REWARD)}/{vn(DAILY_MAX * REWARD)})</p>
        </div>
      </div>
    </div>
  )
}
