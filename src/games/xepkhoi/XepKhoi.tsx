/** Xếp Khối (kiểu Block Blast): kéo khối vào bảng 8×8, đầy hàng hoặc cột là nổ. Mỗi 1.000 điểm +500 xu, tối đa 20.000 xu mỗi ngày. */
import { useEffect, useRef, useState } from 'react'
import { sfx } from '../../audio/sfx'
import { go } from '../../store/ui'
import { useWallet } from '../wallet'
import { dailyCounter, store, today, vn } from '../solo/daily'
import { anyFit, deal, empty, fits, N, place, type Board, type Piece } from './logic'

const HUE = ['#ff4d5e', '#ff9a2a', '#ffd23a', '#3ad07a', '#3a8aff', '#a85aff', '#2ad0d0']
const STEP = 1000, REWARD = 500, DAILY_MAX = 40, paid = dailyCounter('xk-paid'), best = store('xk-best', { score: 0 }), saved = store('xk-game', { board: [] as Board, tray: [] as (Piece | null)[], score: 0, combo: 0, idle: 0, earned: 0 })
const block = (c: number, ghost = false) => ({ background: `linear-gradient(145deg, color-mix(in oklab, ${HUE[c]}, #fff 35%), ${HUE[c]} 50%, color-mix(in oklab, ${HUE[c]}, #000 25%))`, boxShadow: 'inset 0 -4px 0 #0003, inset 0 3px 0 #fff5', opacity: ghost ? 0.45 : 1 })

export function XepKhoi() {
  const init = saved.read()
  const [board, setBoard] = useState<Board>(init.board.length === N * N ? init.board : empty())
  const [tray, setTray] = useState<(Piece | null)[]>(init.tray.length ? init.tray : () => deal(empty()))
  const [score, setScore] = useState(init.score), [combo, setCombo] = useState(init.combo), [idle, setIdle] = useState(init.idle), [earned, setEarned] = useState(init.earned)
  const [record, setRecord] = useState(best.read().score), [flash, setFlash] = useState<number[]>([]), [pop, setPop] = useState<{ t: string; k: number } | null>(null)
  const [drag, setDrag] = useState<{ i: number; x: number; y: number } | null>(null)
  const boardRef = useRef<HTMLDivElement>(null), dragRef = useRef(drag)
  dragRef.current = drag
  const over = tray.some(Boolean) && !tray.some((p) => p && anyFit(board, p))

  useEffect(() => { saved.write({ board, tray, score, combo, idle, earned }) }, [board, tray, score, combo, idle, earned])
  useEffect(() => { if (score > record) { best.write({ score }); setRecord(score) } }, [score, record])

  const cellPx = () => (boardRef.current ? boardRef.current.getBoundingClientRect().width / N : 40)
  /** Ô trên bảng ứng với vị trí khối đang kéo (khối nổi lên trên ngón tay một chút cho dễ nhìn). */
  const target = (d: { i: number; x: number; y: number }) => {
    const p = tray[d.i], r = boardRef.current?.getBoundingClientRect(); if (!p || !r) return null
    const cs = r.width / N, left = d.x - (p.w * cs) / 2, top = d.y - p.h * cs - 50
    const gx = Math.round((left - r.left) / cs), gy = Math.round((top - r.top) / cs)
    return fits(board, p, gx, gy) ? { gx, gy } : null
  }
  useEffect(() => {
    if (!drag) return
    const mv = (e: PointerEvent) => setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d))
    const up = (e: PointerEvent) => {
      const d = dragRef.current; if (!d) return
      const fin = { ...d, x: e.clientX, y: e.clientY }, t = target(fin), p = tray[d.i]
      setDrag(null)
      if (t && p) drop(d.i, p, t.gx, t.gy)
    }
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    return () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }
  }, [drag?.i, board, tray]) // eslint-disable-line react-hooks/exhaustive-deps

  const drop = (i: number, p: Piece, gx: number, gy: number) => {
    const res = place(board, p, gx, gy, combo)
    const nc = res.lines ? combo + 1 : idle + 1 >= 3 ? 0 : combo
    setCombo(nc); setIdle(res.lines ? 0 : idle + 1)
    const ns = score + res.points
    // Thưởng xu mỗi khi vượt mốc 1.000 điểm (tối đa 40 mốc mỗi ngày).
    for (let m = Math.floor(score / STEP) + 1; m <= Math.floor(ns / STEP); m++) {
      if (paid.used() >= DAILY_MAX) break
      const n = paid.add(); useWallet.getState().settle(`xk:${today()}:${n}`, REWARD); setEarned((e) => e + REWARD)
    }
    setScore(ns)
    if (res.lines) { sfx.win(); setFlash(res.cleared); setTimeout(() => setFlash([]), 260); setPop({ t: res.lines > 1 || nc > 1 ? `Combo ×${nc}! +${res.points}` : `+${res.points}`, k: Date.now() }) } else sfx.tap()
    setBoard(res.board)
    const nt = tray.slice(); nt[i] = null
    setTray(nt.some(Boolean) ? nt : deal(res.board))
  }
  const restart = () => { setBoard(empty()); setTray(deal(empty())); setScore(0); setCombo(0); setIdle(0); setEarned(0) }

  const t = drag ? target(drag) : null, dp = drag ? tray[drag.i] : null
  const ghost = new Set<number>(t && dp ? dp.cells.map(([x, y]) => (t.gy + y) * N + t.gx + x) : [])
  const cs = cellPx()
  return (
    <div className="min-h-dvh touch-none select-none bg-[linear-gradient(#2a4ab8,#1a2a7a_55%,#101a50)] text-white">
      <div className="mx-auto max-w-md px-4 pb-8 pt-3">
        <header className="flex items-center gap-3">
          <button className="grid size-10 place-items-center rounded-full bg-[#101a50] text-xl font-black shadow-[inset_0_0_0_2px_#6a8aff]" onClick={() => go('home')} aria-label="Quay lại">‹</button>
          <span className="flex-1" />
          <span className="rounded-full bg-[#101a50] px-3 py-1 text-sm font-black text-[#ffd23a]">👑 {vn(record)}</span>
        </header>
        <p className="mt-2 text-center text-5xl font-black [text-shadow:0_4px_0_#0a1440]">{vn(score)}</p>
        <p key={pop?.k} className="h-8 text-center text-xl font-black text-[#ffd23a] [text-shadow:0_3px_0_#8a5a00] enter">{pop?.t ?? (combo > 1 ? `Combo ×${combo} 🔥` : '')}</p>
        <div className="relative mx-auto mt-2 rounded-2xl bg-[#0e1a48] p-2 shadow-[inset_0_0_0_3px_#3a5ad0,0_8px_20px_#0008]">
          <div ref={boardRef} className="grid grid-cols-8 gap-[3px]">
            {board.map((c, i) => <div key={i} className="aspect-square rounded-md transition-colors" style={flash.includes(i) ? { background: '#fff6b0', boxShadow: '0 0 14px #fff6b0' } : c !== null ? block(c) : ghost.has(i) && dp ? block(dp.color, true) : { background: '#1a2a5a' }} />)}
          </div>
          {over && (
            <div className="absolute inset-0 grid place-items-center rounded-2xl bg-[#0a1440cc]">
              <div className="text-center"><p className="text-3xl font-black">Hết chỗ đặt!</p><p className="mt-1">Điểm: {vn(score)}{score >= record && score > 0 ? ' · Kỷ lục mới 🎉' : ''}</p>
                {earned > 0 && <p className="text-[#ffd23a]">+{vn(earned)} xu</p>}
                <button className="btn btn-gold mt-3" onClick={restart}>Chơi lại</button></div>
            </div>)}
        </div>
        <div className="mt-5 flex h-32 items-center">
          {tray.map((p, i) => (
            <div key={i} className="grid h-full flex-1 place-items-center">
              {p && (!drag || drag.i !== i) && (
                <div className="grid gap-[2px] p-2" style={{ gridTemplateColumns: `repeat(${p.w}, 22px)`, opacity: anyFit(board, p) ? 1 : 0.35 }}
                  onPointerDown={(e) => { e.preventDefault(); setDrag({ i, x: e.clientX, y: e.clientY }) }} aria-label="Khối để kéo vào bảng">
                  {Array.from({ length: p.w * p.h }, (_, k) => { const x = k % p.w, y = Math.floor(k / p.w), on = p.cells.some((c) => c[0] === x && c[1] === y)
                    return <div key={k} className="size-[22px] rounded" style={on ? block(p.color) : undefined} /> })}
                </div>)}
            </div>))}
        </div>
        <p className="mt-2 rounded-2xl bg-[#101a50cc] p-3 text-xs text-[#c8d4ff] shadow-[inset_0_0_0_1.5px_#3a5ad0]">Kéo khối vào bảng · đầy hàng ngang hoặc cột dọc là nổ · nổ nhiều hàng liên tiếp ăn combo. <b className="text-[#ffd23a]">Mỗi 1.000 điểm +500 xu</b>, tối đa {vn(DAILY_MAX * REWARD)} xu mỗi ngày (hôm nay đã nhận {vn(paid.used() * REWARD)}). Xu chỉ để chơi vui.</p>
      </div>
      {drag && dp && (
        <div className="pointer-events-none fixed z-50 grid gap-[3px]" style={{ left: drag.x - (dp.w * cs) / 2, top: drag.y - dp.h * cs - 50, gridTemplateColumns: `repeat(${dp.w}, ${cs - 3}px)` }}>
          {Array.from({ length: dp.w * dp.h }, (_, k) => { const x = k % dp.w, y = Math.floor(k / dp.w), on = dp.cells.some((c) => c[0] === x && c[1] === y)
            return <div key={k} className="rounded-md" style={{ height: cs - 3, ...(on ? block(dp.color) : {}) }} /> })}
        </div>)}
    </div>
  )
}
