import { BOARD, houseCost, rent, worth, type TPState } from '../typhu'
import type { BoardProps } from './boards'

const TOKENS = ['🚗', '🛵', '🚲', '🚌'], PCOL = ['#c8102e', '#1f7a5a', '#2a6ad0', '#b8860b']
const DIE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅']
/** Ô thứ i nằm ở đâu trên lưới 6×6 (đi theo chiều kim đồng hồ từ góc trên trái). */
const place = (i: number): [number, number] => (i <= 5 ? [i, 0] : i <= 10 ? [5, i - 5] : i <= 15 ? [15 - i, 5] : [0, 20 - i])

export function TyPhuBoard({ v: raw, me, act, now, busy }: BoardProps) {
  const v = raw as TPState, myTurn = me !== null && v.turn === me && !v.over
  const cell = v.pos[v.turn], c = BOARD[cell], left = v.due ? Math.max(0, Math.ceil((v.due - now) / 1000)) : 0
  const fmt = (n: number) => n.toLocaleString('vi-VN')
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 text-ink">
      <div className="relative mx-auto grid aspect-square w-full max-w-[420px] grid-cols-6 grid-rows-6 gap-[3px]">
        {BOARD.map((b, i) => { const [x, y] = place(i), o = v.owner[i]
          return (
            <div key={i} className="relative overflow-hidden rounded-md bg-[#fff6df] text-center text-[#3a0610]" style={{ gridColumn: x + 1, gridRow: y + 1, boxShadow: o >= 0 ? `inset 0 0 0 2.5px ${PCOL[o]}` : undefined }}>
              <div className="h-[18%]" style={{ background: b.color ?? (b.kind === 'ga' ? '#555' : '#d9bf8c') }} />
              <div className="px-0.5 text-[clamp(7px,2.2vw,10px)] font-extrabold leading-tight">{b.kind === 'chance' ? '🎴 ' : b.kind === 'tax' ? '🧾 ' : b.kind === 'jail' ? '🚓 ' : b.kind === 'ga' ? '🚉 ' : ''}{b.name}</div>
              {v.houses[i] > 0 && <div className="text-[9px] leading-none">{'🏠'.repeat(v.houses[i])}</div>}
              <div className="absolute inset-x-0 bottom-0 flex flex-wrap justify-center text-[clamp(11px,3.4vw,16px)] leading-none">{v.seats.map((_, k) => (!v.out[k] && v.pos[k] === i ? <span key={k} className={k === v.turn ? 'drop-shadow-[0_0_4px_#ffd200]' : ''}>{TOKENS[k]}</span> : null))}</div>
            </div>) })}
        <div className="col-[2/6] row-[2/6] flex flex-col items-center justify-center gap-1.5 rounded-xl bg-[#2a0308e6] p-2 text-center shadow-[inset_0_0_0_1.5px_#b8862f]">
          <div className="text-[clamp(34px,10vw,52px)] leading-none">{v.dice ? `${DIE[v.dice[0]]}${DIE[v.dice[1]]}` : '🎲🎲'}</div>
          <p className="text-sm font-extrabold">{v.over ? 'Ván đã xong' : `${TOKENS[v.turn]} ${v.turn === me ? 'Lượt của bạn' : v.seats[v.turn].name} · ${left}s`}</p>
          {v.card && <p className="rounded-lg bg-[#fff6df] px-2 py-1 text-xs font-bold text-[#3a0610]">{v.card}</p>}
          {!v.over && v.phase !== 'roll' && <p className="text-xs text-muted">{c.name}{c.price ? ` · giá ${fmt(c.price)}` : ''}{v.phase === 'build' ? ` · xây nhà ${fmt(houseCost(cell))}` : ''}</p>}
          {myTurn && v.phase === 'roll' && <button className="btn btn-gold btn-sm" disabled={busy} onClick={() => act({ roll: true })}>🎲 Đổ xúc xắc</button>}
          {myTurn && v.phase === 'buy' && <div className="flex gap-2"><button className="btn btn-gold btn-sm" disabled={busy} onClick={() => act({ buy: true })}>Mua {fmt(c.price ?? 0)}</button><button className="btn btn-soft btn-sm" disabled={busy} onClick={() => act({ skip: true })}>Bỏ qua</button></div>}
          {myTurn && v.phase === 'build' && <div className="flex gap-2"><button className="btn btn-gold btn-sm" disabled={busy} onClick={() => act({ build: true })}>🏗️ Xây nhà</button><button className="btn btn-soft btn-sm" disabled={busy} onClick={() => act({ skip: true })}>Thôi</button></div>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {v.seats.map((s, k) => (
          <div key={s.id} className={`rounded-xl bg-[#2a0308e6] p-2 text-center text-sm shadow-[inset_0_0_0_1.5px_#b8862f88] ${v.out[k] ? 'opacity-40' : ''}`} style={k === v.turn && !v.over ? { boxShadow: `inset 0 0 0 2px ${PCOL[k]}` } : undefined}>
            <div className="font-extrabold" style={{ color: PCOL[k] === '#b8860b' ? '#f7d36b' : undefined }}>{TOKENS[k]} {k === me ? 'Bạn' : s.name}</div>
            <div className="font-black text-[#f7d36b]">{v.out[k] ? 'Phá sản' : fmt(v.money[k])}</div>
            <div className="text-[11px] text-muted">Tài sản {fmt(worth(v, k))}</div>
          </div>))}
      </div>
      <p className="text-center text-xs text-muted">Lượt {Math.min(v.turns + 1, Number(v.settings.rounds) * v.seats.length)}/{Number(v.settings.rounds) * v.seats.length} · Ô của người khác: trả tiền thuê (ví dụ {c.kind === 'prop' && v.owner[cell] >= 0 ? `${c.name} ${fmt(rent(v, cell))}` : 'đủ bộ màu thì gấp đôi'})</p>
      <div className="max-h-32 space-y-0.5 overflow-y-auto rounded-xl bg-[#2a0308e6] p-2 text-xs" aria-live="polite">{v.log.slice(-6).map((l, i) => <p key={i}>{l}</p>)}</div>
    </div>
  )
}
