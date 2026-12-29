/** Rồng Hổ: luật Xì tố. Mỗi bên 2 lá, giữa bàn 5 lá chung; đặt cược bên thắng, hai lá trên tay, hoặc bộ bài của bên thắng. */
import { useEffect, useRef, useState } from 'react'
import { Drum } from '../../components/art'
import { Modal } from '../../components/ui'
import { sfx } from '../../audio/sfx'
import { usePrefs } from '../../store/settings'
import { useWallet } from '../wallet'
import { PlayingCard } from '../ui/Card'
import { useRound } from './api'
import { full } from '../../lib/num'
import { DragonArt, TigerArt } from './art'
import { ChipBar, fmt, HistoryModal, LivePanel, mulText, Offline, PhaseBar, ResultCard, RoundHeader } from './kit'

export const HAND = ['Mậu thầu', 'Một đôi', 'Thú', 'Sám', 'Sảnh', 'Thùng', 'Cù lũ', 'Tứ quý', 'Thùng phá sảnh']
const TILES = {
  main: [['r', 'Rồng thắng', '#c8102e'], ['d', 'Hòa', '#7a4a2a'], ['h', 'Hổ thắng', '#1f5fa8']],
  hole: [['sc', 'Đồng chất / Liền kề'], ['pr', 'Một đôi'], ['aa', 'Đôi A']],
  win: [['w1', 'Mậu thầu / Một đôi'], ['w2', 'Thú'], ['w3', 'Sám / Sảnh / Thùng'], ['w4', 'Cù lũ']],
} as const
export const RH_NAME: Record<string, string> = { r: 'Rồng thắng', h: 'Hổ thắng', d: 'Hòa', sc: 'Đồng chất / Liền kề', pr: 'Một đôi trên tay', aa: 'Đôi A trên tay', w1: 'Mậu thầu / Một đôi', w2: 'Thú', w3: 'Sám / Sảnh / Thùng', w4: 'Cù lũ', w5: 'Tứ quý / Thùng phá sảnh' }
/** Lá của máy chủ (hạng 0 là 2 … 12 là A) đổi sang mã lá của bộ bài trong web (0 là 3 … 11 là A, 12 là 2). */
/** Thứ tự lật: lá chung đầu tiên (lật từ lúc mở ván), hai lá Rồng, hai lá Hổ, rồi 4 lá chung còn lại. */
const ORDER = [4, 0, 1, 2, 3, 5, 6, 7, 8]
const toCard = (c: number) => { const p = c >> 2; return ((p === 0 ? 12 : p - 1) << 2) | (c & 3) }

export function RongHo() {
  const { st, err, phase, into, period, result, start, bet, reload, online, now, repeat, lastTotal, reveal } = useRound('rh')
  const [chip, setChip] = useState(0), [odds, setOdds] = useState(false), [hist, setHist] = useState(false)
  const xu = useWallet((w) => w.xu), me = usePrefs((p) => p.name) || 'Khách'
  useEffect(() => { if (st && !st.bets.includes(chip)) setChip(st.bets[0]) }, [st, chip])

  // Mở ván lật ngay lá chung đầu tiên ở hàng trên; hết giờ cược lật hai lá Rồng, hai lá Hổ rồi 4 lá chung còn lại.
  const [open, setOpen] = useState(0), [done, setDone] = useState<number | null>(null)
  const animFor = useRef(0)
  useEffect(() => {
    if (!st || !result || animFor.current === start) return
    animFor.current = start
    if (into - st.bet_secs > 3) { setOpen(9); setDone(start); return }
    setOpen(1)
    const timers = Array.from({ length: 8 }, (_, i) => window.setTimeout(() => { setOpen(i + 2); sfx.tap() }, 250 + i * 350))
    timers.push(window.setTimeout(() => { setDone(start); if (st.my_payout) sfx.win(); else sfx.reveal() }, 250 + 8 * 350 + 300))
    return () => timers.forEach(clearTimeout)
  }, [result, start]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase === 'bet') { setOpen(0); setDone(null) } }, [phase, start])
  // Lật xong bài mới cập nhật số xu (cộng tiền thắng).
  useEffect(() => { if (done === start) reveal(start) }, [done, start, reveal])

  if (!st) return <main className="mx-auto max-w-md px-4 pt-4"><RoundHeader title="Rồng Hổ" onOdds={() => undefined} onHistory={() => undefined} /><Offline err={err} retry={reload} /></main>
  const mul = st.config.mul ?? {}
  const shown = done === start && result
  const hit = (k: string) => !!shown && result!.keys.includes(k)
  const can = phase === 'bet' && st.enabled
  const stake = Object.values(st.mine).reduce((a, b) => a + b, 0)
  const peek = st.start_s === start && st.peek?.length ? st.peek[0] : undefined
  const cards: (number | undefined)[] = result ? [...result.r, ...result.h, ...result.b] : [undefined, undefined, undefined, undefined, peek]
  const isOpen = (i: number) => cards[i] !== undefined && (i === 4 || ORDER.indexOf(i) < open)
  const card = (i: number, style?: React.CSSProperties) => <PlayingCard key={i} c={isOpen(i) ? toCard(cards[i]!) : undefined} back={!isOpen(i)} className={isOpen(i) ? 'flip-in' : ''} style={style} />
  // Cầu của từng ô: 7 ván gần nhất, cũ bên trái, mới bên phải; trúng là dấu tích xanh, trượt là dấu chéo đỏ.
  const dots = (k: string) => st.recent.slice(0, 7).reverse().map((r) => !!r.keys?.includes(k))
  const tp = (k: string) => ({ k, mul: mul[k] ?? 0, mine: st.mine[k] ?? 0, total: Math.max(st.pool?.[k]?.xu ?? 0, st.mine[k] ?? 0), hit: hit(k), dim: !!shown && !hit(k), can, dots: dots(k), miss: st.miss?.[k] ?? 0, onBet: bet, chip })
  const side = (who: 'r' | 'h') => (
    <div className="flex w-[92px] flex-col items-center">
      {who === 'r' ? <DragonArt size={70} /> : <TigerArt size={70} />}
      <div className="-mt-1.5 flex [--cw:38px]">{[0, 1].map((j) => card((who === 'r' ? 0 : 2) + j, j ? { rotate: '8deg' } : { rotate: '-8deg', marginRight: -14 }))}</div>
      <span className={`mt-1 whitespace-nowrap rounded-[10px] px-2.5 py-0.5 text-xs font-black shadow-[0_0_0_1.5px_#f3c96a] ${who === 'r' ? 'bg-[linear-gradient(#e0263c,#a00d24)]' : 'bg-[linear-gradient(#3a7fd0,#1a4f90)]'} ${shown && result!.win === who ? 'glow' : ''}`}>
        {who === 'r' ? 'Rồng' : 'Hổ'}{shown ? ` · ${HAND[who === 'r' ? result!.rc : result!.hc]}` : ''}
      </span>
    </div>
  )

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 pt-3 pb-40">
      <RoundHeader title="Rồng Hổ" onOdds={() => setOdds(true)} onHistory={() => setHist(true)} game="rh" />
      <PhaseBar phase={phase} into={into} bet={st.bet_secs} show={st.show_secs} label={!st.enabled ? 'Trò đang tạm tắt' : phase === 'show' ? (shown ? 'Đã lật bài' : 'Đang chia bài') : undefined}
        right={<span className="flex gap-[3px]" aria-label="Bên thắng các ván gần đây">{st.recent.slice(0, 8).reverse().map((r, i) => <i key={i} className="size-2.5 rounded-full shadow-[0_0_0_1px_#0006]" style={{ background: r.win === 'r' ? '#e0263c' : r.win === 'h' ? '#3a7fd0' : '#f3c96a' }} />)}</span>} />

      <section className="felt relative flex h-[188px] items-start justify-between overflow-hidden rounded-[26px] px-2 pt-2.5" aria-label="Bàn bài">
        <Drum className="pointer-events-none absolute left-1/2 top-1/2 w-[260px] -translate-x-1/2 -translate-y-1/2 opacity-[.12]" color="#ffd98a" />
        {side('r')}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-2.5 pt-1.5">
          <span className="text-[10.5px] font-extrabold text-[#ffd9c2]">5 lá chung</span>
          <div className="flex justify-center gap-[3px] [--cw:28px]">{[4, 5, 6, 7, 8].map((i) => card(i))}</div>
          <div className="w-full rounded-[14px] bg-[#2a0308] py-1.5 text-center leading-tight shadow-[inset_0_0_0_1.5px_#b8862f]">
            <span className="font-slab text-xs font-black text-[#f7d36b]">Hũ Jackpot</span><br /><b className="text-[17px]">{fmt(st.jackpot)}</b>
          </div>
        </div>
        {side('h')}
      </section>

      <section className="rounded-[20px] bg-[linear-gradient(#7d1222,#4e0912)] px-2 pt-2.5 pb-2 shadow-[0_0_0_1.5px_#f3c96a,0_0_0_3.5px_#2a0308,0_0_0_4.5px_#b8862f]">
        <div className="grid grid-cols-3 gap-1.5">{TILES.main.map(([k, l, c]) => <Tile key={k} {...tp(k)} label={l} color={c} tall />)}</div>
        <div className="mt-2.5 grid grid-cols-[1fr_1.3fr] gap-2">
          <div className="flex flex-col gap-1.5"><span className="text-center text-[11px] font-extrabold text-[#f3c96a]">Hai lá trên tay</span>{TILES.hole.map(([k, l]) => <Tile key={k} {...tp(k)} label={l} />)}</div>
          <div className="flex flex-col gap-1.5"><span className="text-center text-[11px] font-extrabold text-[#f3c96a]">Bộ bài của bên thắng</span>
            <div className="grid grid-cols-2 gap-1.5">{TILES.win.map(([k, l]) => <Tile key={k} {...tp(k)} label={l} />)}</div>
            <Tile {...tp('w5')} label="Tứ quý · Thùng phá sảnh" />
          </div>
        </div>
      </section>
      {can && lastTotal > 0 && lastTotal <= xu && !stake && <button className="btn btn-soft btn-sm w-full" onClick={repeat}>↻ Đặt như ván trước · {fmt(lastTotal)} xu</button>}
      <p className="min-h-4 text-xs text-muted">{stake ? <>Đã đặt ván này: <b className="text-[#fff2b8]">{fmt(stake)} xu</b></> : can ? 'Chọn mức cược ở dưới rồi bấm vào ô để đặt.' : 'Đợi ván sau để đặt cược.'}</p>
      <LivePanel st={st} online={online} now={now} label={(k) => RH_NAME[k] ?? k} />

      {shown ? <ResultCard left={period - into}
        head={st.my_payout ? `Bạn nhận ${fmt(st.my_payout)} xu` : stake ? 'Ván này chưa trúng' : result!.win === 'd' ? 'Hai bên hòa' : `${result!.win === 'r' ? 'Rồng' : 'Hổ'} thắng`}
        line={`${result!.win === 'd' ? 'Hòa' : `${result!.win === 'r' ? 'Rồng' : 'Hổ'} thắng bằng ${HAND[Math.max(result!.rc, result!.hc)]}`}${stake ? ` · trúng ${result!.keys.filter((k) => st.mine[k]).length} ô` : ''}`}
        sub="Lá chung đầu tiên lật từ lúc mở ván, các lá còn lại chia sau khi hết giờ cược" />
        : <div className="fixed inset-x-0 bottom-0 z-30 bg-[linear-gradient(#2a0308f2,#150103)] px-3 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+12px)] shadow-[0_-1px_0_#b8862f]">
          <div className="mx-auto flex max-w-md items-center gap-2">
            <span className="flex min-w-0 flex-1 items-center gap-2"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#c8102e] font-black shadow-[0_0_0_2px_#f3c96a]">{me.slice(0, 1).toUpperCase()}</span><span className="min-w-0 text-xs leading-tight"><b className="block truncate">{me}</b><span className="whitespace-nowrap font-extrabold tabular-nums text-[#f7d36b]">{full(xu)} xu</span></span></span>
            <div className={st.bets.length > 6 ? 'w-[66%]' : st.bets.length > 5 ? 'w-[62%]' : 'w-[54%]'}><ChipBar compact bets={st.bets} chip={chip} setChip={setChip} /></div>
          </div>
        </div>}
      {odds && <Odds mul={mul} onClose={() => setOdds(false)} />}
      {hist && <HistoryModal game="rh" onClose={() => setHist(false)} render={(c, r) => `${c.split(',').map((k) => RH_NAME[k] ?? k).join(', ')}${r ? ` → ${(r as { win: string }).win === 'd' ? 'Hòa' : (r as { win: string }).win === 'r' ? 'Rồng' : 'Hổ'}` : ''}`} />}
    </main>
  )
}

function Tile({ k, label, color, tall, mul, mine, total, hit, dim, can, dots, miss, onBet, chip }: { k: string; label: string; color?: string; tall?: boolean; mul: number; mine: number; total: number; hit: boolean; dim: boolean; can: boolean; dots: boolean[]; miss: number; onBet: (k: string, n: number) => Promise<void>; chip: number }) {
  return (
    <button disabled={!can} onClick={() => void onBet(k, chip)} aria-label={`${label}, trả ${mulText(mul)}${total ? `, cả bàn đặt ${fmt(total)} xu` : ''}${mine ? `, bạn đặt ${fmt(mine)} xu` : ''}`}
      className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[#3a0610] leading-tight transition-[box-shadow,filter] ${tall ? 'h-[84px]' : 'h-[74px]'} ${hit ? 'bg-[linear-gradient(#fffaf0,#ffe7b0)] shadow-[0_0_0_2.5px_#fff2b8,0_0_18px_#ffd56acc,inset_0_-3px_0_#d9bf8c]' : 'bg-[linear-gradient(#fffaf0,#f1dcb5)] shadow-[inset_0_-3px_0_#d9bf8c]'} ${dim ? 'brightness-[.78]' : ''} enabled:active:translate-y-0.5`}>
      {tall ? <b className="font-slab text-[17px] font-black" style={{ color }}>{label}</b> : <b className="text-[11.5px]">{label}</b>}
      <span className="text-[12.5px] font-black text-[#a00d24]">{mulText(mul)}</span>
      {miss >= 50 ? <span className="whitespace-nowrap rounded-full bg-[linear-gradient(#e0263c,#a00d24)] px-1.5 py-px text-[10px] font-black leading-[15px] tracking-tight tabular-nums text-white shadow-[0_0_0_1.5px_#f3c96a]" aria-label={`${miss} ván liên tiếp chưa ra`} title={`${miss} ván liên tiếp chưa ra`}>{miss} ván chưa ra</span>
      : dots.length > 0 && <span className="flex gap-px" aria-label={`7 ván gần nhất: trúng ${dots.filter(Boolean).length}`}>{dots.map((hit, i) => (
        <i key={i} aria-hidden className={`grid size-[11px] place-items-center rounded-full text-[7px] font-black not-italic leading-none text-white ${hit ? 'bg-[#2fae5e]' : 'bg-[#e0263c]'} ${i === dots.length - 1 ? 'ring-[1.5px] ring-[#f3c96a]' : ''}`}>{hit ? '✓' : '✕'}</i>))}</span>}
      {!!total && <span className={`absolute -top-2 -right-1 rounded-[9px] px-1.5 text-[10px] font-black shadow-[0_2px_0_#6e3f06] ${mine ? 'bg-[linear-gradient(#fff2b8,#e0a42c)] text-[#5a0a12]' : 'bg-[#2a0308] text-[#f7d36b] ring-1 ring-[#b8862f]'}`}>{fmt(total)}</span>}
    </button>
  )
}

/** Xác suất tính từ 2 triệu ván chia thử (tests/sim). */
const PROB: Record<string, number> = { r: 47.92, h: 47.87, d: 4.22, sc: 58.11, pr: 11.44, aa: 0.91, w1: 42.99, w2: 31.43, w3: 20.48, w4: 4.72, w5: 0.37 }
function Odds({ mul, onClose }: { mul: Record<string, number>; onClose: () => void }) {
  return (
    <Modal title="Bảng tỉ lệ Rồng Hổ" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Mỗi ván máy chủ xáo bộ bài 52 lá. Vừa mở ván, lá đầu tiên trong 5 lá chung được lật ngửa để bạn xem trước khi đặt; hết giờ đặt cược máy chủ mới chia 2 lá Rồng, 2 lá Hổ và 4 lá chung còn lại. Bên nào ghép được bộ 5 lá mạnh hơn thì thắng; hòa thì cược Rồng, Hổ đều thua. Xác suất tính từ 2 triệu ván chia thử.</p>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-[#f3c96a]"><th className="pb-1">Ô</th><th className="pb-1 text-right">Trả</th><th className="pb-1 text-right">Xác suất</th><th className="pb-1 text-right">Hoàn trả</th></tr></thead>
        <tbody>{Object.keys(PROB).map((k) => <tr key={k} className="border-t border-[#b8862f33]"><td className="py-1.5">{RH_NAME[k]}</td><td className="text-right font-extrabold">{mulText(mul[k] ?? 0)}</td><td className="text-right">{PROB[k].toLocaleString('vi-VN')}%</td><td className="text-right text-muted">{Math.round((mul[k] ?? 0) * PROB[k])}%</td></tr>)}</tbody>
      </table>
      <p className="mt-3 text-xs text-muted">“Hai lá trên tay” tính cho Rồng hoặc Hổ, bên nào có cũng trúng. “Bộ bài của bên thắng” lấy bộ mạnh hơn của hai bên. Mỗi ván 1% tiền cược dồn vào hũ Jackpot. Đúng 0h và 12h (giờ Việt Nam) cả hũ được chia cho Top 10 người cược nhiều nhất trong 12 giờ trước đó, theo tỉ lệ tổng xu cược của mỗi người. Xu chỉ để chơi vui trong web, không nạp, rút hay đổi ra tiền thật.</p>
    </Modal>
  )
}
