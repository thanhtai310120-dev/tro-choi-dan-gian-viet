/** Bi-a 8 bi với máy: kéo ngược như ná để căn hướng và lực, thả tay để đánh. */
import { useEffect, useRef, useState } from 'react'
import { Page, Segmented } from '../../components/ui'
import { sfx } from '../../audio/sfx'
import { useUI } from '../../store/ui'
import { useWallet } from '../wallet'
import { WalletBadge } from '../ui/Pages'
import { vn } from '../solo/daily'
import { aimHit, botShot, groupOf, H, moving, POCKETS, R, rack, shoot, step, W, type Ball, type StepEvents } from './physics'
import { GROUP_NAME, judge, newTable, targets, type Table } from './rules'

const RAIL = 30, COL = ['#fff', '#f4c21a', '#1d4fc4', '#d0202a', '#6a2aa8', '#f07a1a', '#1a8a4a', '#8a1a1a', '#111']
const LEVELS = { de: 0.05, vua: 0.025, kho: 0.01 } as const
const BETS = [0, 5000, 10000, 20000, 50000]
type Level = keyof typeof LEVELS

export function BiA() {
  const xu = useWallet((w) => w.xu), toast = useUI((u) => u.toast)
  const [level, setLevel] = useState<Level>('vua'), [bet, setBet] = useState(10000), [playing, setPlaying] = useState(false)
  const [, force] = useState(0), cv = useRef<HTMLCanvasElement>(null)
  const g = useRef({ bs: rack(), t: newTable(0), ev: null as StepEvents | null, aim: null as null | { dx: number; dy: number; p: number }, id: '', busy: false, botAt: 0 })
  const names: [string, string] = ['Bạn', 'Máy']

  const start = () => {
    if (bet > xu) { toast(`Không đủ xu để cược ${vn(bet)}.`, 'error'); return }
    g.current = { bs: rack(), t: { ...newTable(0), note: 'Bạn phá bi trước. Kéo ngược từ bi trắng rồi thả tay.' }, ev: null, aim: null, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, busy: false, botAt: 0 }
    if (bet) useWallet.getState().settle(`bia:${g.current.id}:cuoc`, -bet)
    setPlaying(true)
  }
  const fire = (dx: number, dy: number, p: number) => {
    const s = g.current; shoot(s.bs, dx, dy, p); s.ev = { firstHit: null, potted: [], cushions: 0 }; s.busy = true; s.aim = null; sfx.tap()
  }

  // Vòng lặp: chạy vật lý, chấm luật khi bi dừng, cho máy đánh.
  useEffect(() => {
    if (!playing) return
    let raf = 0
    const loop = () => {
      const s = g.current, now = performance.now()
      if (s.busy && s.ev) {
        step(s.bs, s.ev)
        if (!moving(s.bs)) {
          const before = s.t.winner
          s.t = judge(s.t, s.bs, s.ev, names); s.busy = false; s.ev = null
          if (s.t.winner !== null && before === null) {
            const win = s.t.winner === 0
            if (bet && win) useWallet.getState().settle(`bia:${s.id}:thang`, bet * 2)
            if (win) sfx.win(); else sfx.error()
          } else if (s.t.turn === 1) s.botAt = now + 1100
          force((x) => x + 1)
        }
      } else if (s.t.winner === null && s.t.turn === 1 && !s.busy && now > s.botAt && s.botAt) {
        const shot = s.t.shots === 0 ? { dx: (Math.random() - 0.5) * 0.1, dy: -1, power: 1 } : botShot(s.bs, targets(s.t, s.bs, 1), LEVELS[level])
        s.botAt = 0; fire(shot.dx, shot.dy, shot.power)
      }
      draw(); raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [playing]) // eslint-disable-line react-hooks/exhaustive-deps

  const scale = () => { const c = cv.current!; return c.clientWidth / (W + RAIL * 2) }
  const toTable = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(), k = scale(); return { x: (e.clientX - r.left) / k - RAIL, y: (e.clientY - r.top) / k - RAIL } }
  const myTurn = () => { const s = g.current; return playing && !s.busy && s.t.winner === null && s.t.turn === 0 }
  const onMove = (e: React.PointerEvent) => {
    if (!myTurn() || !(e.buttons & 1)) return
    const p = toTable(e), c = g.current.bs[0], dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy)
    g.current.aim = { dx, dy, p: Math.min(1, Math.max(0, (d - 18) / 260)) }; force((x) => x + 1)
  }
  const onUp = () => { const a = g.current.aim; if (!myTurn() || !a) return; if (a.p < 0.04) { g.current.aim = null; return } fire(a.dx, a.dy, a.p) }

  function draw() {
    const c = cv.current; if (!c) return
    const dpr = devicePixelRatio || 1, cw = c.clientWidth, ch = c.clientHeight
    if (c.width !== Math.round(cw * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr) }
    const x = c.getContext('2d')!, k = (cw / (W + RAIL * 2)) * dpr, s = g.current
    x.setTransform(k, 0, 0, k, RAIL * k, RAIL * k)
    x.fillStyle = '#5a2a10'; x.beginPath(); x.roundRect(-RAIL, -RAIL, W + RAIL * 2, H + RAIL * 2, 26); x.fill()
    x.fillStyle = '#7a4420'; x.beginPath(); x.roundRect(-RAIL + 6, -RAIL + 6, W + RAIL * 2 - 12, H + RAIL * 2 - 12, 22); x.fill()
    const felt = x.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, H * 0.7); felt.addColorStop(0, '#1f9a62'); felt.addColorStop(1, '#0d5a38')
    x.fillStyle = felt; x.fillRect(0, 0, W, H)
    x.strokeStyle = '#ffffff22'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, H * 0.75); x.lineTo(W, H * 0.75); x.stroke()
    x.fillStyle = '#ffffff55'; x.beginPath(); x.arc(W / 2, H * 0.3, 3, 0, 7); x.fill()
    for (const [px, py] of POCKETS) { x.fillStyle = '#050505'; x.beginPath(); x.arc(Math.min(W, Math.max(0, px)), py, 24, 0, 7); x.fill() }
    // Đường ngắm.
    if (s.aim && !s.busy) {
      const h = aimHit(s.bs, s.aim.dx, s.aim.dy), cb = s.bs[0]
      x.setLineDash([8, 8]); x.strokeStyle = '#ffffffaa'; x.lineWidth = 2; x.beginPath(); x.moveTo(cb.x, cb.y); x.lineTo(h.x, h.y); x.stroke(); x.setLineDash([])
      x.strokeStyle = '#fff'; x.beginPath(); x.arc(h.x, h.y, R, 0, 7); x.stroke()
      if (h.ball) { const nx = h.ball.x - h.x, ny = h.ball.y - h.y, l = Math.hypot(nx, ny) || 1; x.strokeStyle = '#ffd200'; x.beginPath(); x.moveTo(h.ball.x, h.ball.y); x.lineTo(h.ball.x + (nx / l) * 70, h.ball.y + (ny / l) * 70); x.stroke() }
      const l = Math.hypot(s.aim.dx, s.aim.dy) || 1, ux = s.aim.dx / l, uy = s.aim.dy / l, back = 16 + s.aim.p * 70
      x.lineCap = 'round'; x.lineWidth = 7; const grd = x.createLinearGradient(cb.x - ux * back, cb.y - uy * back, cb.x - ux * (back + 300), cb.y - uy * (back + 300))
      grd.addColorStop(0, '#f3e0b8'); grd.addColorStop(0.15, '#c8945a'); grd.addColorStop(1, '#3a1a08'); x.strokeStyle = grd
      x.beginPath(); x.moveTo(cb.x - ux * back, cb.y - uy * back); x.lineTo(cb.x - ux * (back + 300), cb.y - uy * (back + 300)); x.stroke(); x.lineCap = 'butt'
    }
    for (const b of s.bs) if (!b.in) ball(x, b)
  }
  function ball(x: CanvasRenderingContext2D, b: Ball) {
    const col = COL[b.n > 8 ? b.n - 8 : b.n]
    x.fillStyle = '#0005'; x.beginPath(); x.arc(b.x + 2, b.y + 3, R, 0, 7); x.fill()
    x.save(); x.beginPath(); x.arc(b.x, b.y, R, 0, 7); x.clip()
    x.fillStyle = b.n > 8 ? '#fff' : col; x.fillRect(b.x - R, b.y - R, 2 * R, 2 * R)
    if (b.n > 8) { x.fillStyle = col; x.fillRect(b.x - R, b.y - R * 0.55, 2 * R, R * 1.1) }
    if (b.n) { x.fillStyle = '#fff'; x.beginPath(); x.arc(b.x, b.y, R * 0.5, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = `bold ${R * 0.7}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(b.n), b.x, b.y + 0.5) }
    const sh = x.createRadialGradient(b.x - R * 0.4, b.y - R * 0.4, 1, b.x, b.y, R); sh.addColorStop(0, '#fff9'); sh.addColorStop(0.4, '#fff0'); sh.addColorStop(1, '#0004')
    x.fillStyle = sh; x.fillRect(b.x - R, b.y - R, 2 * R, 2 * R); x.restore()
  }

  const s = g.current, t: Table = s.t
  const dots = (who: 0 | 1) => { const gr = t.groups[who]; if (!gr) return '—'; const all = s.bs.filter((b) => groupOf(b.n) === gr); return `${all.filter((b) => b.in).length}/7 ${gr === 'tron' ? '●' : '◐'}` }
  return (
    <Page title="Bi-a 8 bi">
      <div className="mb-3 flex items-center justify-between text-sm"><span>{playing ? `Cược ${vn(bet)} xu` : 'Chơi với máy'}</span><WalletBadge /></div>
      {!playing ? (
        <section className="panel space-y-4 p-5">
          <p className="text-center text-5xl">🎱</p>
          <Segmented label="Độ khó của máy" value={level} onChange={setLevel} options={[{ v: 'de', t: 'Dễ' }, { v: 'vua', t: 'Vừa' }, { v: 'kho', t: 'Khó' }]} />
          <div><p className="mb-1.5 text-sm font-semibold">Mức cược</p><div className="flex flex-wrap gap-2">{BETS.map((b) => <button key={b} onClick={() => setBet(b)} className={`btn btn-sm ${bet === b ? 'btn-gold' : 'btn-soft'}`}>{b ? vn(b) : 'Không cược'}</button>)}
            <input inputMode="numeric" aria-label="Mức cược tự gõ" placeholder="Số khác" value={BETS.includes(bet) ? '' : String(bet)} onChange={(e) => setBet(Number(e.target.value.replace(/[^0-9]/g, '').slice(0, 13)) || 0)} className="field h-9 w-28 text-center text-sm font-extrabold" /></div></div>
          <p className="text-sm text-muted">Tiền cược được giữ khi vào bàn, thắng nhận lại gấp đôi, bỏ ngang coi như thua. Kéo ngược từ bi trắng như kéo ná, nhìn đường ngắm rồi thả tay để đánh. Bi đầu tiên vào lỗ quyết định bạn đánh bi trơn hay bi sọc. Dọn hết nhóm của mình rồi đưa bi 8 vào lỗ là thắng. Bi 8 rơi sớm hoặc rơi kèm bi trắng là thua.</p>
          <button className="btn btn-gold w-full" onClick={start}>Vào bàn</button>
        </section>
      ) : <>
        <div className="panel flex items-center justify-between px-4 py-2 text-sm font-extrabold">
          <span className={t.turn === 0 && t.winner === null ? 'text-[#f7d36b]' : ''}>🧑 Bạn {dots(0)}</span><span className={t.turn === 1 && t.winner === null ? 'text-[#f7d36b]' : ''}>🤖 Máy {dots(1)}</span>
        </div>
        <p className="my-2 min-h-10 text-center text-sm" aria-live="polite">{t.note || (t.groups[0] ? `Bạn đánh ${GROUP_NAME[t.groups[0]]}` : '')}</p>
        <canvas ref={cv} className="mx-auto block w-full max-w-[400px] touch-none select-none" style={{ aspectRatio: `${W + RAIL * 2} / ${H + RAIL * 2}`, maxHeight: '72vh', width: 'auto', height: 'min(72vh, calc((100vw - 32px) * 1.92))' }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onMove(e) }} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { g.current.aim = null }} aria-label="Bàn bi-a" />
        {s.aim && <p className="mt-2 text-center text-sm font-bold">Lực: {Math.round(s.aim.p * 100)}%</p>}
        {t.winner !== null && (
          <section className="panel mt-3 space-y-2 p-4 text-center">
            <p className="font-slab text-2xl font-black text-[#f7d36b]">{t.winner === 0 ? '🏆 Bạn thắng!' : 'Máy thắng ván này'}</p>
            {bet > 0 && <p>{t.winner === 0 ? '+' : '−'}{vn(bet)} xu</p>}
            <button className="btn btn-gold w-full" onClick={() => setPlaying(false)}>Chơi ván mới</button>
          </section>)}
      </>}
    </Page>
  )
}
