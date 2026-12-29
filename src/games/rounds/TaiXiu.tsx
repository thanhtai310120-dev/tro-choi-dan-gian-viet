/** Tài Xỉu: ba hột trong bát. Tổng 11–17 là Tài, 4–10 là Xỉu, trả gấp 2; ba hột giống nhau (bão) thì cả hai cửa thua. */
import { useEffect, useRef, useState } from 'react'
import { Modal } from '../../components/ui'
import { sfx } from '../../audio/sfx'
import { usePrefs } from '../../store/settings'
import { useWallet } from '../wallet'
import { useRound } from './api'
import { full } from '../../lib/num'
import { ChipBar, fmt, HistoryModal, LivePanel, mulText, Offline, PhaseBar, ResultCard, RoundHeader } from './kit'

export const TX_NAME: Record<string, string> = { t: 'Tài', x: 'Xỉu' }
const winName = (w?: string) => (w === 't' ? 'Tài' : w === 'x' ? 'Xỉu' : 'Bão')
const COLOR = { t: '#c8102e', x: '#1d3f86', b: '#d4a024' } as const

/** Hột xúc xắc: mặt 1 và 4 chấm đỏ như hột Việt. */
const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}
export function Die({ n, size = 40, className = '' }: { n: number; size?: number; className?: string }) {
  const red = n === 1 || n === 4
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label={`${n} chấm`}>
      <rect x="4" y="4" width="92" height="92" rx="20" fill="#fffaf0" stroke="#d9bf8c" strokeWidth="4" />
      <rect x="10" y="10" width="80" height="80" rx="16" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="3" />
      {PIPS[n]?.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={n === 1 ? 15 : 10} fill={red ? '#c8102e' : '#2a0308'} />)}
    </svg>
  )
}

export function TaiXiu() {
  const { st, err, phase, into, period, result, start, bet, reload, online, now, reveal } = useRound('tx')
  const [chip, setChip] = useState(0), [odds, setOdds] = useState(false), [hist, setHist] = useState(false)
  const xu = useWallet((w) => w.xu), me = usePrefs((p) => p.name) || 'Khách'
  useEffect(() => { if (st && !st.bets.includes(chip)) setChip(st.bets[0]) }, [st, chip])

  // Hết giờ cược: lắc bát chừng 1,4 giây rồi mở bát.
  const [stage, setStage] = useState<'idle' | 'shake' | 'open'>('idle'), [done, setDone] = useState<number | null>(null)
  const animFor = useRef(0)
  useEffect(() => {
    if (!st || !result || animFor.current === start) return
    animFor.current = start
    if (into - st.bet_secs > 3) { setStage('open'); setDone(start); return }
    setStage('shake'); sfx.tap()
    const t1 = window.setTimeout(() => { setStage('open'); sfx.reveal() }, 1400)
    const t2 = window.setTimeout(() => { setDone(start); if (st.my_payout) sfx.win() }, 2100)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [result, start]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase === 'bet') { setStage('idle'); setDone(null) } }, [phase, start])
  // Lật xong bài mới cập nhật số xu (cộng tiền thắng).
  useEffect(() => { if (done === start) reveal(start) }, [done, start, reveal])

  if (!st) return <main className="mx-auto max-w-md px-4 pt-4"><RoundHeader title="Tài Xỉu" onOdds={() => undefined} onHistory={() => undefined} /><Offline err={err} retry={reload} /></main>
  const mul = st.config.mul ?? {}
  const shown = done === start && result
  const can = phase === 'bet' && st.enabled
  const stake = Object.values(st.mine).reduce((a, b) => a + b, 0)
  const waiting = phase === 'show' && !result
  // Bảng cầu: mỗi ô một ván (cũ trên trái, đi xuống rồi sang phải), ghi tổng điểm.
  const road = (st.road ?? []).slice(-60).map((v) => ({ w: v[0] as 't' | 'x' | 'b', sum: Number(v.slice(1)) }))
  const cols: typeof road[] = []; road.forEach((r, i) => { (cols[Math.floor(i / 6)] ??= []).push(r) })
  const recent7 = (k: string) => st.recent.slice(0, 7).reverse().map((r) => r.win === k)
  const count = (w: string) => road.filter((r) => r.w === w).length

  const side = (k: 't' | 'x') => {
    const hit = !!shown && result!.win === k, dim = !!shown && !hit, pool = st.pool?.[k], mine = st.mine[k] ?? 0
    return (
      <button disabled={!can} onClick={() => void bet(k, chip)} aria-label={`Cửa ${TX_NAME[k]}, tổng ${k === 't' ? '11 đến 17' : '4 đến 10'}, trả ${mulText(mul[k] ?? 0)}${mine ? `, bạn đã đặt ${fmt(mine)} xu` : ''}`}
        className={`relative flex min-h-[150px] flex-1 flex-col items-center justify-center gap-1 rounded-[22px] px-2 py-3 text-[#fff4dc] transition-[filter,box-shadow] enabled:active:translate-y-0.5 ${dim ? 'brightness-[.6]' : ''} ${hit ? 'shadow-[0_0_0_3px_#fff2b8,0_0_26px_#ffd56a]' : 'shadow-[0_0_0_1.5px_#f3c96a,0_0_0_3.5px_#2a0308,inset_0_-4px_0_#0005]'}`}
        style={{ background: `radial-gradient(120% 90% at 50% 10%, color-mix(in oklab, ${COLOR[k]}, #fff 18%), ${COLOR[k]} 55%, color-mix(in oklab, ${COLOR[k]}, #000 45%))` }}>
        <b className="font-slab text-[40px] font-black leading-none tracking-wide text-[#fff2b8] [text-shadow:0_2px_0_#0006]">{TX_NAME[k].toUpperCase()}</b>
        <span className="text-center text-xs font-bold leading-snug text-[#ffe9c2]">{k === 't' ? 'Tổng 11 – 17' : 'Tổng 4 – 10'}<br />trả {mulText(mul[k] ?? 0)}</span>
        <span className="mt-1 rounded-xl bg-[#0000004d] px-2.5 py-1 text-center text-[11px] font-bold leading-tight tabular-nums">{pool ? <><b className="block text-[13px] text-[#fff2b8]">{fmt(pool.xu)}</b>{pool.n} người đặt</> : 'Chưa ai đặt'}</span>
        <span className="mt-0.5 flex gap-px" aria-label={`7 ván gần nhất ra ${TX_NAME[k]}: ${recent7(k).filter(Boolean).length} lần`}>{recent7(k).map((h, i) => (
          <i key={i} aria-hidden className={`grid size-[12px] place-items-center rounded-full text-[7px] font-black not-italic leading-none text-white ${h ? 'bg-[#2fae5e]' : 'bg-[#00000066]'} ${i === 6 ? 'ring-[1.5px] ring-[#f3c96a]' : ''}`}>{h ? '✓' : '✕'}</i>))}</span>
        {!!mine && <span className="absolute -top-2.5 right-2 rounded-[10px] bg-[linear-gradient(#fff2b8,#e0a42c)] px-2 py-0.5 text-xs font-black text-[#5a0a12] shadow-[0_2px_0_#6e3f06]">{fmt(mine)}</span>}
      </button>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 pt-3 pb-40">
      <RoundHeader title="Tài Xỉu" onOdds={() => setOdds(true)} onHistory={() => setHist(true)} game="tx" />
      <PhaseBar phase={phase} into={into} bet={st.bet_secs} show={st.show_secs} label={!st.enabled ? 'Trò đang tạm tắt' : phase === 'show' ? (shown ? 'Đã mở bát' : 'Đang lắc') : undefined}
        right={<span className="flex gap-[3px]" aria-label="Kết quả các ván gần đây">{st.recent.slice(0, 8).reverse().map((r, i) => <i key={i} className="size-2.5 rounded-full shadow-[0_0_0_1px_#0006]" style={{ background: COLOR[(r.win as 't' | 'x' | 'b') ?? 'b'] ?? '#888' }} />)}</span>} />

      <div className="flex items-stretch gap-2.5">
        {side('t')}
        <section className="felt relative flex w-[128px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-[22px] px-1 py-3" aria-label="Bát hột">
          <div className="relative mt-1 grid size-[92px] place-items-center rounded-full bg-[radial-gradient(#f6ead0,#d9bf8c)] shadow-[0_0_0_3px_#b8862f,0_6px_12px_#0008]">
            {stage === 'open' && result?.d ? <div className="grid grid-cols-2 place-items-center gap-0.5">{result.d.map((n, i) => <Die key={i} n={n} size={31} className={`tx-roll ${i === 2 ? 'col-span-2' : ''}`} />)}</div> : null}
            <span className={`absolute inset-[-3px] grid place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#e0263c,#8f0a1e_70%)] shadow-[inset_0_-6px_0_#0005,0_0_0_3px_#f3c96a] ${stage === 'shake' || waiting ? 'tx-shake' : ''} ${stage === 'open' ? 'tx-lift' : ''}`} aria-hidden>
              <span className="font-slab text-lg font-black text-[#f7d36b]">{phase === 'bet' ? Math.max(0, Math.ceil(st.bet_secs - into)) : 'Lắc'}</span>
            </span>
          </div>
          <p className="mt-2 min-h-5 text-center text-sm font-black text-[#fff2b8]">{shown ? `${result!.sum} điểm · ${winName(result!.win)}` : phase === 'bet' ? 'Đặt cược' : 'Chờ mở bát'}</p>
          <div className="mt-1 w-[112px] rounded-[12px] bg-[#2a0308] py-1 text-center leading-tight shadow-[inset_0_0_0_1.5px_#b8862f]">
            <span className="font-slab text-[11px] font-black text-[#f7d36b]">Hũ Jackpot</span><br /><b className="text-[15px]">{fmt(st.jackpot)}</b>
          </div>
        </section>
        {side('x')}
      </div>
      <p className="min-h-4 text-xs text-muted">{stake ? <>Đã đặt ván này: <b className="text-[#fff2b8]">{fmt(stake)} xu</b></> : can ? 'Chọn mức cược ở dưới rồi bấm Tài hoặc Xỉu.' : 'Đợi ván sau để đặt cược.'}</p>

      <section className="rounded-[20px] bg-[linear-gradient(#7d1222,#4e0912)] p-3 shadow-[0_0_0_1.5px_#f3c96a,0_0_0_3.5px_#2a0308,0_0_0_4.5px_#b8862f]" aria-label="Bảng cầu">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <b className="text-sm text-[#f7d36b]">Bảng cầu {road.length} ván</b>
          <span className="flex gap-2 text-[11px] font-bold"><span style={{ color: '#ff8a96' }}>Tài {count('t')}</span><span style={{ color: '#9db8ff' }}>Xỉu {count('x')}</span><span style={{ color: '#f3c96a' }}>Bão {count('b')}</span></span>
        </div>
        <div className="flex gap-[3px] overflow-x-auto pb-1" ref={(el) => { if (el) el.scrollLeft = el.scrollWidth }}>
          {cols.length ? cols.map((c, i) => (
            <div key={i} className="grid shrink-0 grid-rows-6 gap-[3px]">{Array.from({ length: 6 }, (_, j) => c[j] ? (
              <span key={j} className={`grid size-[22px] place-items-center rounded-full text-[10px] font-black text-white shadow-[inset_0_-2px_0_#0004] ${i === cols.length - 1 && j === c.length - 1 ? 'ring-2 ring-[#fff2b8]' : ''}`} style={{ background: COLOR[c[j].w] ?? '#555' }} title={`${c[j].sum} · ${winName(c[j].w)}`}>{c[j].sum}</span>
            ) : <span key={j} className="size-[22px] rounded-full bg-[#00000033]" />)}</div>)) : <p className="py-3 text-xs text-muted">Chưa có ván nào.</p>}
        </div>
      </section>

      <LivePanel st={st} online={online} now={now} label={(k) => TX_NAME[k] ?? k} />

      {shown ? <ResultCard left={period - into}
        head={st.my_payout ? `Bạn nhận ${fmt(st.my_payout)} xu` : stake ? 'Ván này chưa trúng' : `${result!.sum} điểm · ${winName(result!.win)}`}
        line={`${result!.d?.join(' + ')} = ${result!.sum} → ${winName(result!.win)}${result!.win === 'b' ? ' (ba hột giống nhau, Tài Xỉu đều thua)' : ''}`}
        sub="Hột do máy chủ tung sau khi hết giờ đặt cược" />
        : <div className="fixed inset-x-0 bottom-0 z-30 bg-[linear-gradient(#2a0308f2,#150103)] px-3 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+12px)] shadow-[0_-1px_0_#b8862f]">
          <div className="mx-auto flex max-w-md items-center gap-2">
            <span className="flex min-w-0 flex-1 items-center gap-2"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#c8102e] font-black shadow-[0_0_0_2px_#f3c96a]">{me.slice(0, 1).toUpperCase()}</span><span className="min-w-0 text-xs leading-tight"><b className="block truncate">{me}</b><span className="font-extrabold tabular-nums text-[#f7d36b]">{full(xu)} xu</span></span></span>
            <div className="w-[62%]"><ChipBar compact bets={st.bets} chip={chip} setChip={setChip} /></div>
          </div>
        </div>}
      {odds && <Odds mul={mul} onClose={() => setOdds(false)} />}
      {hist && <HistoryModal game="tx" onClose={() => setHist(false)} render={(c, r) => `${c.split(',').map((k) => TX_NAME[k] ?? k).join(', ')}${r ? ` → ${(r as { sum: number }).sum} ${winName((r as { win: string }).win)}` : ''}`} />}
    </main>
  )
}

function Odds({ mul, onClose }: { mul: Record<string, number>; onClose: () => void }) {
  const P = { t: 105 / 216 * 100, x: 105 / 216 * 100 }
  return (
    <Modal title="Luật và tỉ lệ Tài Xỉu" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Hết giờ đặt cược, máy chủ tung 3 hột. Tổng 11 đến 17 là Tài, 4 đến 10 là Xỉu. Ba hột giống nhau (bão, ví dụ 3 con 5) thì cả Tài lẫn Xỉu đều thua.</p>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-[#f3c96a]"><th className="pb-1">Cửa</th><th className="pb-1 text-right">Trả</th><th className="pb-1 text-right">Xác suất</th><th className="pb-1 text-right">Hoàn trả</th></tr></thead>
        <tbody>{(['t', 'x'] as const).map((k) => <tr key={k} className="border-t border-[#b8862f33]"><td className="py-1.5">{TX_NAME[k]} ({k === 't' ? '11–17' : '4–10'})</td><td className="text-right font-extrabold">{mulText(mul[k] ?? 0)}</td><td className="text-right">{P[k].toFixed(2).replace('.', ',')}%</td><td className="text-right text-muted">{Math.round((mul[k] ?? 0) * P[k])}%</td></tr>)}
          <tr className="border-t border-[#b8862f33]"><td className="py-1.5">Bão (ba hột giống nhau)</td><td className="text-right text-muted">cả hai thua</td><td className="text-right">2,78%</td><td /></tr></tbody>
      </table>
      <p className="mt-3 text-xs text-muted">Được đặt cả hai cửa trong một ván. Mỗi ván 1% tiền cược dồn vào hũ Jackpot. Đúng 0h và 12h (giờ Việt Nam) cả hũ được chia cho Top 10 người cược nhiều nhất trong 12 giờ trước đó, theo tỉ lệ tổng xu cược. Xu chỉ để chơi vui trong web, không nạp, rút hay đổi ra tiền thật.</p>
    </Modal>
  )
}
