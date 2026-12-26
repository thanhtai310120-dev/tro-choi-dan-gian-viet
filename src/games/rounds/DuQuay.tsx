/** Vòng Đu Quay: mỗi ván 15 giây đặt cược vào các cabin món Tết, hết giờ máy chủ bốc một cabin, đèn chạy quanh rồi dừng đúng ô đó. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Drum } from '../../components/art'
import { Modal } from '../../components/ui'
import { sfx } from '../../audio/sfx'
import { useRound, type DQSlot } from './api'
import { MonArt, MON_NAME } from './art'
import { ChipBar, fmt, HistoryModal, LivePanel, mulText, Offline, PhaseBar, ResultCard, RoundHeader } from './kit'

const W = 390, H = 404, CX = 195, CY = 195, R = 140

export function DuQuay() {
  const { st, err, phase, into, period, result, start, bet, reload, online, totals } = useRound('dq')
  const [chip, setChip] = useState(0), [odds, setOdds] = useState(false), [hist, setHist] = useState(false)
  const slots = useMemo(() => (st?.config.slots ?? []).filter((s) => s.mul > 0), [st?.config.slots])
  const trays = st?.config.trays ?? []
  useEffect(() => { if (st && !st.bets.includes(chip)) setChip(st.bets[0]) }, [st, chip])

  // Đèn chạy quanh vòng rồi dừng ở ô máy chủ đã bốc.
  const [lit, setLit] = useState<number | null>(null), [done, setDone] = useState<number | null>(null)
  const animFor = useRef(0)
  useEffect(() => {
    if (!st || !result || animFor.current === start || !slots.length) return
    animFor.current = start
    const target = result.k === 'ph' ? -1 : slots.findIndex((s) => s.k === result.k)
    const late = into - st.bet_secs > 3
    if (late) { setLit(target); setDone(start); return }
    const n = slots.length, steps = n * 3 + (target < 0 ? 0 : target), timers: number[] = []
    let t = 0
    sfx.spin(3200)
    for (let i = 0; i <= steps; i++) {
      const f = i / steps, gap = 45 + 300 * f * f * f
      t += gap
      timers.push(window.setTimeout(() => setLit(i === steps && target < 0 ? -1 : i % n), t))
    }
    timers.push(window.setTimeout(() => { setDone(start); if (st.my_payout) sfx.win(); else sfx.reveal() }, t + 250))
    return () => timers.forEach(clearTimeout)
  }, [result, start]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase === 'bet') { setLit(null); setDone(null) } }, [phase, start])

  if (!st) return <main className="mx-auto max-w-md px-4 pt-4"><RoundHeader title="Đu Quay" onOdds={() => undefined} onHistory={() => undefined} /><Offline err={err} retry={reload} /></main>
  const shown = done === start && result
  const stake = Object.values(st.mine).reduce((a, b) => a + b, 0)
  const name = (k: string) => slots.find((s) => s.k === k)?.name ?? MON_NAME[k as 'bc'] ?? k
  const betIn = Object.entries(st.mine).map(([k, v]) => `${fmt(v)} vào ${trays.find((t) => t.k === k)?.name ?? name(k)}`).join(', ')
  const can = phase === 'bet' && st.enabled
  const recent = [...(shown ? [result] : []), ...st.recent].slice(0, 8)

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3.5 pt-3 pb-36">
      <RoundHeader title="Đu Quay" onOdds={() => setOdds(true)} onHistory={() => setHist(true)} />
      <PhaseBar phase={phase} into={into} bet={st.bet_secs} show={st.show_secs} label={!st.enabled ? 'Trò đang tạm tắt' : phase === 'show' ? (shown ? 'Đã dừng' : 'Đang quay') : undefined}
        right={<span className="text-muted">Hũ {fmt(st.jackpot)}</span>} />

      <section className="relative mx-auto w-full" style={{ aspectRatio: `${W} / ${H}` }} aria-label="Vòng đu quay">
        <Drum className="pointer-events-none absolute left-1/2 top-1/2 w-[105%] -translate-x-1/2 -translate-y-1/2 opacity-[.08]" />
        <div className="absolute rounded-full" style={{ left: `${(CX - 150) / W * 100}%`, top: `${(CY - 150) / H * 100}%`, width: `${300 / W * 100}%`, aspectRatio: '1',
          background: 'radial-gradient(circle, transparent 0 61%, #8a0b20 61.5% 66%, #b8862f 66.5% 67.5%, transparent 68% 94%, #f3c96a 94.5% 95.5%, #8a0b20 96% 99%, #f3c96a 99.5%)', boxShadow: '0 0 40px #ffd56a33' }} />
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden>
          <defs><linearGradient id="dq-leg" x1="0" x2="1"><stop offset="0" stopColor="#7a4a14" /><stop offset=".5" stopColor="#e0a42c" /><stop offset="1" stopColor="#7a4a14" /></linearGradient></defs>
          <path d={`M${CX} ${CY}L118 392M${CX} ${CY}L272 392`} stroke="url(#dq-leg)" strokeWidth="12" strokeLinecap="round" />
          <path d="M150 300h90M135 344h120" stroke="#b97a16" strokeWidth="5" strokeLinecap="round" />
          <g stroke="#e0a42c" strokeWidth="3">{slots.map((_, i) => { const a = (i / slots.length) * Math.PI * 2 - Math.PI / 2; return <path key={i} d={`M${CX} ${CY}L${CX + Math.cos(a) * R} ${CY + Math.sin(a) * R}`} /> })}</g>
          <rect x="96" y="384" width="198" height="14" rx="7" fill="#4a0710" stroke="#b8862f" strokeWidth="2" />
          {Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * Math.PI * 2, on = lit === -1 ? i % 2 === Math.floor(Date.now() / 300) % 2 : (i + (lit ?? 0)) % 2 === 0
            return <circle key={i} cx={CX + Math.cos(a) * 146} cy={CY + Math.sin(a) * 146} r="3" fill={on ? '#fff2b8' : '#ff6b5a'} style={{ filter: `drop-shadow(0 0 3px ${on ? '#fff2b8' : '#ff6b5a'})` }} /> })}
        </svg>
        {slots.map((s, i) => <Cabin key={s.k} s={s} i={i} n={slots.length} bet={st.mine[s.k] ?? 0} lit={lit === i || lit === -1} dim={!!shown && lit !== i && lit !== -1} disabled={!can} onBet={() => void bet(s.k, chip)} />)}
        <div className="absolute grid place-items-center rounded-full text-center" style={{ left: `${(CX - 54) / W * 100}%`, top: `${(CY - 54) / H * 100}%`, width: `${108 / W * 100}%`, aspectRatio: '1',
          background: 'radial-gradient(circle at 40% 30%, #c11d33, #6e0a17)', boxShadow: '0 0 0 3px #f3c96a, 0 0 0 7px #2a0308, 0 0 0 8.5px #b8862f, 0 10px 20px #000a' }}>
          <span className="leading-none">
            <span className="block text-[11px] font-extrabold text-[#ffd9c2]">{phase === 'bet' ? 'Chọn món' : shown ? 'Dừng ở' : 'Đang quay'}</span>
            <b className="block font-slab text-[clamp(26px,9vw,38px)] font-black text-[#fff2b8]">{phase === 'bet' ? `${Math.max(0, Math.ceil(st.bet_secs - into))}s` : shown ? (result!.k === 'ph' ? '✦' : mulText(result!.mul)) : '…'}</b>
            <span className="block text-[10px] font-bold text-[#ffd9c2]">{shown ? name(result!.k) : phase === 'bet' ? 'còn lại' : ''}</span>
          </span>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2">
        {trays.map((t) => (
          <button key={t.k} disabled={!can} onClick={() => void bet(t.k, chip)}
            className={`relative flex h-[50px] items-center gap-2 rounded-2xl border-[1.5px] border-[#f3c96a] bg-[#2a0308e6] px-2.5 text-left text-[#fff2b8] disabled:opacity-70 ${shown && t.keys.includes(result!.k) ? 'glow' : ''}`}>
            <span className="flex">{t.keys.map((k) => <span key={k} className="-mr-[7px] grid size-[22px] place-items-center rounded-full bg-[#fff8ea] shadow-[0_0_0_1.5px_#b8862f]"><MonArt k={k} size={17} /></span>)}</span>
            <span className="ml-1.5 leading-tight"><b className="block text-[13px]">{t.name}</b><span className="text-[11px] font-extrabold text-[#f3c96a]">trả {mulText(t.mul)}</span></span>
            {!!st.mine[t.k] && <BetTag n={st.mine[t.k]} />}
          </button>))}
      </div>
      <ChipBar bets={st.bets} chip={chip} setChip={setChip} />
      <p className="min-h-4 text-xs text-muted">{stake ? <>Đã đặt ván này: <b className="text-[#fff2b8]">{fmt(stake)} xu</b> · {betIn}</> : can ? 'Chọn mức cược rồi bấm vào cabin hoặc mâm để đặt.' : 'Đợi ván sau để đặt cược.'}</p>

      <div className="flex items-center gap-1.5 rounded-2xl bg-[linear-gradient(#7d1222,#4e0912)] px-2.5 py-2 shadow-[0_0_0_1px_#b8862f]">
        <span className="text-[11px] font-extrabold leading-tight text-[#ffd9c2]">Kết quả<br />trước</span>
        <span className="flex min-w-0 gap-1 overflow-hidden">{recent.map((r, i) => <span key={i} title={name(r.k)} className={`grid size-7 shrink-0 place-items-center rounded-full bg-[#fff8ea] ${i === 0 && shown ? 'shadow-[0_0_0_2px_#fff2b8,0_0_10px_#ffd56a]' : 'shadow-[inset_0_0_0_1px_#b8862f]'}`}><MonArt k={r.k} size={22} /></span>)}</span>
      </div>

      <LivePanel st={st} online={online} totals={totals} label={(k) => trays.find((t) => t.k === k)?.name ?? name(k)} />

      {shown && <ResultCard icon={<MonArt k={result!.k} size={50} />} left={period - into}
        head={st.my_payout ? `Bạn nhận ${fmt(st.my_payout)} xu` : stake ? 'Ván này chưa trúng' : `Ra ${name(result!.k)}`}
        line={result!.k === 'ph' ? `Pháo hoa: không món nào trúng${result!.jackpot_paid ? ` · hũ Jackpot trả ${fmt(result!.jackpot_paid)} xu` : ''}` : `${name(result!.k)} ${mulText(result!.mul)}${stake ? ` · bạn đặt ${fmt(stake)} xu` : ''}`}
        sub="Kết quả do máy chủ bốc sau khi hết giờ đặt cược" />}
      {odds && <Odds slots={st.config.slots ?? []} trays={trays} share={st.config.jackpot_share ?? 0} onClose={() => setOdds(false)} />}
      {hist && <HistoryModal game="dq" onClose={() => setHist(false)} render={(c, r) => `${c.split(',').map((k) => trays.find((t) => t.k === k)?.name ?? name(k)).join(', ')}${r ? ` → ${name((r as { k: string }).k)}` : ''}`} />}
    </main>
  )
}

const BetTag = ({ n }: { n: number }) => <span className="absolute -top-2 -right-2 z-10 rounded-[10px] bg-[linear-gradient(#fff2b8,#f8d264_35%,#e0a42c_65%,#b97a16)] px-1.5 py-0.5 text-[10px] font-black text-[#5a0a12] shadow-[0_2px_0_#6e3f06]">{fmt(n)}</span>

function Cabin({ s, i, n, bet, lit, dim, disabled, onBet }: { s: DQSlot; i: number; n: number; bet: number; lit: boolean; dim: boolean; disabled: boolean; onBet: () => void }) {
  const a = (i / n) * Math.PI * 2 - Math.PI / 2, x = CX + Math.cos(a) * R - 38, y = CY + Math.sin(a) * R - 43
  return (
    <button onClick={onBet} disabled={disabled} aria-label={`${s.name}, trả ${mulText(s.mul)}${bet ? `, đã đặt ${fmt(bet)} xu` : ''}`}
      className="absolute p-0 text-[#3a0610] transition-transform enabled:hover:-translate-y-0.5 enabled:active:translate-y-0.5"
      style={{ left: `${x / W * 100}%`, top: `${y / H * 100}%`, width: `${76 / W * 100}%`, height: `${86 / H * 100}%` }}>
      <span className="absolute left-1/2 -top-1.5 h-2.5 w-1 -translate-x-1/2 rounded-sm bg-[#e0a42c]" />
      <span className={`absolute inset-x-0 top-0.5 bottom-0 flex flex-col items-center justify-center gap-px rounded-[22px_22px_14px_14px] transition-[box-shadow,filter] duration-100 ${lit ? 'bg-[linear-gradient(#fffaf0,#ffe7b0)] shadow-[0_0_0_3px_#fff2b8,0_0_26px_#ffd56a,inset_0_-3px_0_#d9bf8c]' : 'bg-[linear-gradient(#fffaf0,#f1dcb5)] shadow-[0_0_0_2px_#b8862f,inset_0_-3px_0_#d9bf8c,0_6px_10px_#0008]'} ${dim ? 'brightness-75' : ''}`}>
        <MonArt k={s.k} size={40} />
        <b className="text-[10.5px] leading-tight">{s.name}</b>
        <span className="mt-0.5 rounded-lg bg-[#c8102e] px-1.5 text-[10px] font-black text-white">{mulText(s.mul)}</span>
      </span>
      {bet > 0 && <BetTag n={bet} />}
    </button>
  )
}

function Odds({ slots, trays, share, onClose }: { slots: DQSlot[]; trays: { k: string; name: string; mul: number; keys: string[] }[]; share: number; onClose: () => void }) {
  const p = (k: string) => slots.find((s) => s.k === k)?.p ?? 0
  return (
    <Modal title="Bảng xác suất Đu Quay" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Mỗi ván máy chủ bốc 1 ô theo bảng dưới, sau khi hết giờ đặt cược. Tỉ lệ cố định, không đổi theo chuỗi thắng hay thua. Trả = số xu nhận lại cho mỗi xu đặt (đã gồm tiền cược).</p>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-[#f3c96a]"><th className="pb-1">Ô</th><th className="pb-1 text-right">Trả</th><th className="pb-1 text-right">Xác suất</th><th className="pb-1 text-right">Hoàn trả</th></tr></thead>
        <tbody>{slots.map((s) => (
          <tr key={s.k} className="border-t border-[#b8862f33]"><td className="py-1.5"><span className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-[#fff8ea]"><MonArt k={s.k} size={20} /></span>{s.name}</span></td>
            <td className="text-right font-extrabold">{s.mul ? mulText(s.mul) : '—'}</td><td className="text-right">{(s.p / 100).toLocaleString('vi-VN')}%</td><td className="text-right text-muted">{s.mul ? `${Math.round(s.mul * s.p / 100)}%` : ''}</td></tr>))}
          {trays.map((t) => { const q = t.keys.reduce((a, k) => a + p(k), 0); return (
            <tr key={t.k} className="border-t border-[#b8862f33]"><td className="py-1.5">{t.name} <span className="text-xs text-muted">({t.keys.map((k) => slots.find((s) => s.k === k)?.name ?? k).join(', ')})</span></td>
              <td className="text-right font-extrabold">{mulText(t.mul)}</td><td className="text-right">{(q / 100).toLocaleString('vi-VN')}%</td><td className="text-right text-muted">{Math.round(t.mul * q / 100)}%</td></tr>) })}</tbody>
      </table>
      <p className="mt-3 text-xs text-muted">Mỗi ván 1% tổng tiền cược được dồn vào hũ Jackpot. Khi ra Pháo hoa, người đặt nhiều xu nhất ván đó nhận {Math.round(share * 100)}% hũ. Xu chỉ để chơi vui trong web, không nạp, rút hay đổi ra tiền thật.</p>
    </Modal>
  )
}
