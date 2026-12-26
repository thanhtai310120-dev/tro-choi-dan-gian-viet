/** Bảng cầu Rồng Hổ: cầu bò (đổi bên thì sang cột mới) và cầu hạt (từng ván theo thứ tự), đỏ là Rồng, xanh là Hổ, vàng là Hòa. */
import { useEffect, useRef, useState } from 'react'

type W = 'r' | 'h' | 'd'
const ROWS = 6
const COLOR: Record<W, string> = { r: '#e0263c', h: '#2f6fc8', d: '#e0a42c' }
const LETTER: Record<W, string> = { r: 'R', h: 'H', d: 'Hòa' }

/** Cầu bò: cùng bên thì đi xuống, đổi bên thì sang cột mới; hòa ghi thêm vạch vàng vào ô vừa rồi. Cột đầy 6 ô thì rẽ ngang. */
export function bigRoad(seq: W[]) {
  const cells: { c: number; r: number; w: 'r' | 'h'; ties: number }[] = []
  const taken = new Set<string>()
  let col = -1, row = 0, cur: 'r' | 'h' | null = null, startCol = -1, lead = 0
  for (const w of seq) {
    if (w === 'd') { if (cells.length) cells[cells.length - 1].ties++; else lead++; continue }
    if (w !== cur) { startCol++; col = startCol; row = 0; cur = w }
    else if (row + 1 < ROWS && !taken.has(`${col},${row + 1}`)) row++
    else col++
    taken.add(`${col},${row}`)
    cells.push({ c: col, r: row, w, ties: cells.length ? 0 : lead })
  }
  return cells
}

export function RoadBoard({ road }: { road: string[] }) {
  const seq = road.filter((x): x is W => x === 'r' || x === 'h' || x === 'd')
  const [tab, setTab] = useState<'bo' | 'hat'>('bo')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.scrollTo({ left: box.current.scrollWidth }) }, [seq.length, tab])
  const n = (w: W) => seq.filter((x) => x === w).length
  const big = bigRoad(seq), cols = Math.max(18, (big.at(-1)?.c ?? 0) + 3)
  const beadCols = Math.max(18, Math.ceil(seq.length / ROWS) + 1)
  const S = 17
  return (
    <section className="rounded-[18px] bg-[#fff8ea] p-2 text-[#3a0610] shadow-[0_0_0_1.5px_#f3c96a,0_0_0_3px_#2a0308]" aria-label="Bảng cầu">
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold">
        <div className="flex rounded-lg bg-[#f1dcb5] p-0.5" role="tablist">
          {([['bo', 'Cầu bò'], ['hat', 'Cầu hạt']] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-md px-2.5 py-1 ${tab === k ? 'bg-[#a00d24] text-white' : ''}`}>{t}</button>)}
        </div>
        <span className="flex-1" />
        {(['r', 'h', 'd'] as W[]).map((w) => <span key={w} className="flex items-center gap-1"><i className="size-2.5 rounded-full" style={{ background: COLOR[w] }} />{w === 'r' ? 'Rồng' : w === 'h' ? 'Hổ' : 'Hòa'} {n(w)}</span>)}
      </div>
      <div ref={box} className="overflow-x-auto">
        <div className="relative" style={{ width: (tab === 'bo' ? cols : beadCols) * S, height: ROWS * S,
          backgroundImage: 'linear-gradient(#e6cfa4 1px, transparent 1px), linear-gradient(90deg, #e6cfa4 1px, transparent 1px)', backgroundSize: `${S}px ${S}px` }}>
          {tab === 'bo'
            ? big.map((x, i) => (
              <span key={i} className="absolute grid place-items-center rounded-full" style={{ left: x.c * S + 2, top: x.r * S + 2, width: S - 3, height: S - 3, border: `2.5px solid ${COLOR[x.w]}` }}>
                {x.ties > 0 && <i className="absolute h-[2.5px] w-[15px] -rotate-45 rounded" style={{ background: '#1f9a5a' }} />}
                {x.ties > 1 && <b className="relative text-[8px] text-[#1f7a4a]">{x.ties}</b>}
              </span>))
            : seq.map((w, i) => (
              <span key={i} className="absolute grid place-items-center rounded-full text-[8px] font-black text-white" style={{ left: Math.floor(i / ROWS) * S + 1.5, top: (i % ROWS) * S + 1.5, width: S - 2, height: S - 2, background: COLOR[w] }}>{w === 'd' ? '=' : LETTER[w]}</span>))}
        </div>
      </div>
    </section>
  )
}
