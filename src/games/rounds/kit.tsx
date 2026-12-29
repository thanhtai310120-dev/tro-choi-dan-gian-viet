/** Các phần dùng chung của hai trò ván chung: thanh trên, thanh thời gian, chọn mức cược, khung kết quả, bảng lịch sử. */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft, History as HistoryIcon, Percent, Settings2 } from 'lucide-react'
import { Modal } from '../../components/ui'
import { WalletBadge } from '../ui/Pages'
import { go } from '../../store/ui'
import { useAccount } from '../../online/account'
import { rpc } from '../../online/backend'
import { short } from '../../lib/num'
import { PlayerSheet } from '../../social/PlayerSheet'
import { Badge, Framed, useStyles } from '../../social/charm'
import { VipTag } from '../../social/vip'
import { history, type Game, type RoundState } from './api'

export const fmt = (n: number) => Math.round(n).toLocaleString('vi-VN')
export const mulText = (m: number) => `×${String(m).replace('.', ',')}`

/** Khi trò được mở bên trong phòng trò chuyện: nút quay lại đóng trò, không rời phòng. */
export const EmbedClose = createContext<null | (() => void)>(null)
let adminCache: boolean | null = null
/** Tài khoản đang đăng nhập có phải admin không (hỏi máy chủ một lần). */
function useIsAdmin() {
  const profile = useAccount((a) => a.profile), [v, setV] = useState(adminCache ?? false)
  useEffect(() => { if (!profile) { setV(false); return } if (adminCache !== null) { setV(adminCache); return } rpc<boolean>('is_admin', {}).then((x) => { adminCache = !!x; setV(!!x) }).catch(() => undefined) }, [profile])
  return v
}

export function RoundHeader({ title, onOdds, onHistory, game }: { title: string; onOdds: () => void; onHistory: () => void; game?: Game }) {
  const admin = useIsAdmin()
  const close = useContext(EmbedClose)
  return (
    <header className="flex items-center gap-2">
      <button className="icon-btn" aria-label={close ? 'Đóng trò, về phòng' : 'Quay lại sảnh'} onClick={() => (close ? close() : go('home'))}><ChevronLeft size={20} /></button>
      <h1 className="title-gold min-w-0 flex-1 truncate text-[22px] leading-tight">{title}</h1>
      {admin && game && <button className="icon-btn" aria-label="Cài đặt mức cược (admin)" title="Cài đặt mức cược (chỉ admin)" onClick={() => go('admin', game)}><Settings2 size={18} /></button>}
      <button className="icon-btn" aria-label="Lịch sử của tôi" onClick={onHistory}><HistoryIcon size={18} /></button>
      <button className="icon-btn" aria-label="Bảng tỉ lệ" onClick={onOdds}><Percent size={17} /></button>
      <WalletBadge />
    </header>
  )
}

export function PhaseBar({ phase, into, bet, show, label, right }: { phase: 'bet' | 'show'; into: number; bet: number; show: number; label?: string; right?: ReactNode }) {
  const p = phase === 'bet' ? 1 - into / bet : 1 - (into - bet) / show
  return (
    <div className="flex items-center gap-2.5 text-xs font-extrabold">
      <span className="whitespace-nowrap text-[#f3c96a]" aria-live="polite">{label ?? (phase === 'bet' ? `Đặt cược · ${Math.max(0, Math.ceil(bet - into))}s` : 'Đang mở kết quả')}</span>
      <span className="h-2 flex-1 overflow-hidden rounded bg-[#2a0308] shadow-[inset_0_0_0_1px_#b8862f88]"><span className="block h-full bg-[linear-gradient(90deg,#fff2b8,#e0a42c)] transition-[width] duration-500 ease-linear" style={{ width: `${Math.max(0, Math.min(1, p)) * 100}%` }} /></span>
      {right}
    </div>
  )
}

export function ChipBar({ bets, chip, setChip, disabled, compact }: { bets: number[]; chip: number; setChip: (n: number) => void; disabled?: boolean; compact?: boolean }) {
  return (
    <div className={`flex ${compact ? (bets.length > 5 ? 'gap-1' : 'gap-1.5') : 'gap-2'}`} role="radiogroup" aria-label="Mức cược mỗi lần bấm">
      {bets.map((b) => (
        <button key={b} role="radio" aria-checked={chip === b} disabled={disabled} onClick={() => setChip(b)}
          className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl ${compact && bets.length > 6 ? 'text-[11px]' : compact && bets.length > 5 ? 'text-[12px]' : 'text-sm'} font-black ${chip === b ? 'btn-gold' : 'bg-[#2a0308] text-[#fff2b8] shadow-[inset_0_0_0_1.5px_#b8862f]'}`}>
          {!compact && <i className="coin !size-3.5" />}{compact && b >= 1e9 ? `${b / 1e9}B` : compact && b >= 1_000_000 ? `${b / 1_000_000}M` : compact && b >= 1000 ? `${b / 1000}K` : fmt(b)}
        </button>
      ))}
    </div>
  )
}

export function ResultCard({ icon, head, line, sub, left }: { icon?: ReactNode; head: string; line: string; sub?: string; left: number }) {
  return (
    <div role="status" className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+14px)] z-30 mx-auto flex max-w-md items-center gap-3 rounded-[22px] bg-[linear-gradient(#7d1222,#4e0912)] px-3.5 py-3 shadow-[0_0_0_1.5px_#f3c96a,0_0_0_3.5px_#2a0308,0_0_0_4.5px_#b8862f,0_10px_28px_#000c] pop">
      {icon && <span className="grid size-16 shrink-0 place-items-center rounded-full bg-[#fff8ea] shadow-[0_0_0_3px_#f3c96a,0_0_22px_#ffd56a]">{icon}</span>}
      <div className="min-w-0 flex-1">
        <b className="block font-slab text-xl font-black leading-tight text-[#fff2b8]">{head}</b>
        <p className="mt-1 text-xs text-[#ffd9c2]">{line}</p>
        {sub && <p className="mt-0.5 text-[10.5px] text-muted">{sub}</p>}
      </div>
      <span className="btn-gold grid h-12 place-items-center rounded-xl px-3 text-center text-[13px] font-black leading-tight">Ván sau<br />{Math.max(0, Math.ceil(left))} giây</span>
    </div>
  )
}

export function HistoryModal({ game, onClose, render }: { game: Game; onClose: () => void; render: (choices: string, result: unknown) => string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof history>> | null>(null), [err, setErr] = useState('')
  useEffect(() => { history(game).then(setData).catch((e) => setErr(e instanceof Error ? e.message : String(e))) }, [game])
  return (
    <Modal title="Lịch sử của tôi" onClose={onClose}>
      {err && <p className="text-sm text-[#ffb3bb]">{err}</p>}
      {!data && !err && <p className="text-sm text-muted">Đang tải…</p>}
      {data && <div className="space-y-5">
        <section>
          <h3 className="mb-2 font-extrabold text-[#f7d36b]">Ván của tôi</h3>
          {data.mine.length ? <ul className="space-y-1 text-sm">{data.mine.map((m) => (
            <li key={m.start_s} className="flex items-center justify-between gap-2 rounded-lg bg-[#2a0308] px-3 py-1.5">
              <span className="min-w-0"><span className="block text-xs text-muted">{new Date(m.start_s * 1000).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · {render(m.choices, m.result)}</span>Đặt {fmt(m.amount)}</span>
              <b className={m.payout > 0 ? 'text-[#7ee2a8]' : 'text-[#ff8a96]'}>{m.payout > 0 ? `+${fmt(m.payout)}` : 'Trượt'}</b>
            </li>))}</ul> : <p className="text-sm text-muted">Bạn chưa đặt ván nào.</p>}
        </section>
      </div>}
    </Modal>
  )
}

export function Offline({ err, retry }: { err: string; retry: () => void }) {
  return <div className="panel mt-6 space-y-3 p-5 text-center"><p>{err || 'Đang kết nối máy chủ…'}</p>{err && <button className="btn btn-gold" onClick={retry}>Thử lại</button>}</div>
}

/** Người đang chơi, cược của mọi người trong ván này và top hôm nay (xếp theo số xu ăn, nhiều nhất ở trên). */
const VN = { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false } as const
const clock = (s: number) => new Date(s * 1000).toLocaleTimeString('vi-VN', VN)

export function LivePanel({ st, online, now, label }: { st: RoundState; online: { uid: string; name: string }[]; now: number; label: (choice: string) => string }) {
  const [tab, setTab] = useState<'feed' | 'top'>('feed')
  const top = st.top ?? []
  // Gộp các lần bấm liền nhau của cùng một người vào cùng một ô.
  const [sheet, setSheet] = useState<{ uid: string; name: string } | null>(null)
  const feed: { uid?: string; name: string; choice: string; amount: number; payout: number | null; n: number }[] = []
  for (const f of st.feed ?? []) {
    const last = feed[feed.length - 1]
    if (last && last.name === f.name && last.choice === f.choice) { last.amount += Number(f.amount); last.payout = (last.payout ?? 0) + Number(f.payout ?? 0) || last.payout; last.n++ }
    else feed.push({ ...f, amount: Number(f.amount), n: 1 })
  }
  return (
    <section className="rounded-[20px] bg-[linear-gradient(#7d1222,#4e0912)] p-3 shadow-[0_0_0_1.5px_#f3c96a,0_0_0_3.5px_#2a0308,0_0_0_4.5px_#b8862f]">
      <JackpotTop st={st} online={online} now={now} onPick={setSheet} />
      {sheet && <PlayerSheet who={sheet} onClose={() => setSheet(null)} />}
      <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-[#2a0308] p-1" role="tablist">
        {([['feed', 'Lịch sử đặt cược'], ['top', 'Bảng xếp hạng tổng ăn']] as const).map(([k, t]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-9 rounded-lg text-xs font-extrabold ${tab === k ? 'btn-gold' : 'text-muted'}`}>{t}</button>))}
      </div>
      {tab === 'feed' ? (
        <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto text-[13px]">
          {feed.length ? feed.map((f, i) => (
            <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-[#00000033] px-2.5 py-1">
              <span className="min-w-0 truncate">{f.uid ? <button className="font-bold underline decoration-[#f3c96a66] underline-offset-2" onClick={() => setSheet({ uid: f.uid!, name: f.name })}>{f.name}</button> : <b>{f.name}</b>} đặt vào {label(f.choice)}{f.n > 1 ? <span className="text-muted"> ({f.n} lần)</span> : null}</span>
              <span className="shrink-0 font-extrabold text-[#f3c96a]">{fmt(f.amount)}{f.payout ? <span className="text-[#7ee2a8]"> → +{fmt(f.payout)}</span> : null}</span>
            </li>)) : <li className="py-2 text-center text-xs text-muted">Ván này chưa ai đặt cược.</li>}
        </ul>
      ) : (
        <ol className="mt-2 max-h-44 space-y-1 overflow-y-auto text-[13px]">
          {top.length ? top.map((t, i) => (
            <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-[#00000033] px-2.5 py-1">
              <span className="min-w-0 truncate"><b className={i < 3 ? 'text-[#f7d36b]' : ''}>{i + 1}.</b> {t.name}</span>
              <b className="shrink-0 text-[#7ee2a8]">+{fmt(t.won)}</b>
            </li>)) : <li className="py-2 text-center text-xs text-muted">Từ {clock(st.win_s ?? 0)} chưa ai ăn ván nào.</li>}
        </ol>
      )}
      {tab === 'top' && (
        <p className="mt-1.5 px-0.5 text-[11px] text-muted">Tổng xu ăn từ {clock(st.win_s ?? 0)}. Bảng làm mới mỗi ngày lúc 0h và 12h.</p>
      )}
    </section>
  )
}

const compact = short
const JP_TOP = 10
const hms = (sec: number) => { const t = Math.max(0, Math.floor(sec)); return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map((v) => String(v).padStart(2, '0')).join(':') }
const MEDAL = ['bg-[linear-gradient(#fff2b8,#e0a42c)] text-[#5a0a12]', 'bg-[linear-gradient(#ffffff,#b9c2cc)] text-[#2a3440]', 'bg-[linear-gradient(#f6c28f,#b0652c)] text-[#3a1606]']
const avatarColor = (n: string) => ['#c8102e', '#1f7a5a', '#6b2fa0', '#d0661c', '#2a6fd0', '#9a6235'][[...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 6]

/** Hũ Jackpot và Top đặt cược 12 giờ: mỗi người một dòng, cộng xu đã cược (không tính thắng thua), kèm phần hũ dự kiến. */
function JackpotTop({ st, online, now, onPick }: { st: RoundState; online: { uid: string; name: string }[]; now: number; onPick: (p: { uid: string; name: string }) => void }) {
  const myId = useAccount((s) => s.profile?.id)
  const on = new Set(online.map((o) => o.uid))
  const total = Number(st.win_total ?? 0), pot = Number(st.jackpot ?? 0), start = st.win_s ?? 0, end = st.win_e ?? 0
  // Chỉ Top 10 người cược nhiều nhất được chia hũ, theo tỉ lệ xu cược trong nhóm 10 người đó.
  const sorted = [...(st.bettors ?? [])].map((b) => ({ ...b, amount: Number(b.amount) })).sort((a, b) => b.amount - a.amount)
  const top10 = sorted.slice(0, JP_TOP).reduce((a, b) => a + b.amount, 0)
  const list = sorted.map((b, i) => ({ ...b, pct: total ? b.amount / total * 100 : 0, share: i < JP_TOP && top10 ? Math.floor(pot * b.amount / top10) : 0 }))
  const sty = useStyles(list.slice(0, 50).map((b) => b.uid))
  const last = st.last_jp, mineJp = st.my_jp && st.my_jp.window_s === last?.window_s ? Number(st.my_jp.xu) : 0
  const elapsed = end > start ? Math.min(1, Math.max(0, (now / 1000 - start) / (end - start))) : 0
  const card = (b: typeof list[number], i: number) => {
    const mine = b.uid === myId
    return (
      <li key={b.uid} className="shrink-0 snap-start"><button onClick={() => onPick({ uid: b.uid, name: b.name })} aria-label={`${b.name}: ${fmt(b.amount)} xu cược. Bấm để kết bạn hoặc tặng quà`} className={`relative flex w-[80px] flex-col items-center rounded-2xl px-1.5 pt-3 pb-2 text-center ${mine ? 'bg-[#f7d36b24] shadow-[inset_0_0_0_1.5px_#f3c96a]' : i < 3 ? 'bg-[#00000047] shadow-[inset_0_0_0_1px_#b8862f66]' : 'bg-[#00000029]'}`}>
        <span className={`absolute top-1 left-1 grid size-5 place-items-center rounded-full text-[10px] font-black ${i < 3 ? MEDAL[i] : 'bg-[#2a0308] text-[#f3c96a] shadow-[inset_0_0_0_1px_#b8862f]'}`}>{i + 1}</span>
        <Framed frame={sty(b.uid).frame} size={40}><span className={`relative grid size-9 place-items-center rounded-full font-black ${sty(b.uid).frame ? '' : 'shadow-[0_0_0_2px_#b8862f]'}`} style={{ background: avatarColor(b.name) }}>
          {b.name.slice(0, 1).toUpperCase()}
          {on.has(b.uid) && <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full bg-[#3fd17f] shadow-[0_0_0_2px_#4e0912]" title="Đang online" />}
        </span></Framed>
        <b className="mt-1 flex w-full items-center justify-center gap-0.5 text-[12px] leading-tight"><Badge lv={sty(b.uid).lv} size={11} /><span className="truncate">{mine ? 'Bạn' : b.name}</span></b>
        {!!sty(b.uid).vip && <VipTag n={sty(b.uid).vip!} small />}
        <b className="text-[13px] leading-tight tabular-nums text-[#fff2b8]" title={`${fmt(b.amount)} xu cược`}>{compact(b.amount)}</b>
        <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#00000059]"><span className="block h-full rounded-full bg-[linear-gradient(90deg,#e0a42c,#fff2b8)]" style={{ width: `${Math.max(4, b.pct)}%` }} /></span>
        <span className="mt-1 text-[10.5px] font-bold leading-tight text-[#7ee2a8]" title={i < JP_TOP ? `Dự kiến nhận ${fmt(b.share)} xu từ hũ` : 'Ngoài Top 10, chưa được chia hũ'}>{i < JP_TOP ? `hũ +${compact(b.share)}` : 'ngoài Top 10'}</span>
      </button></li>
    )
  }
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 px-0.5">
        <b className="text-sm text-[#f7d36b]">Top đặt cược 12 giờ</b>
        {end ? <span className="text-[11px] font-bold text-[#f3c96a]">Chia hũ {clock(end)} · còn <span className="font-mono tabular-nums">{hms(end - now / 1000)}</span></span> : null}
      </div>
      <span className="mx-0.5 mb-2 block h-1 overflow-hidden rounded-full bg-[#00000059]" aria-hidden><span className="block h-full bg-[#f3c96a]" style={{ width: `${elapsed * 100}%` }} /></span>
      <ol className="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Top đặt cược 12 giờ">
        {list.length ? list.map(card) : <li className="w-full rounded-xl bg-[#00000026] px-3 py-3 text-center text-xs text-muted">Từ {clock(start)} chưa ai đặt cược. Đặt cược để được chia hũ lúc {clock(end)}.</li>}
      </ol>
      <p className="mt-1.5 px-0.5 text-[11px] text-muted">{list.length} người đã cược {fmt(total)} xu. Hết giờ, cả hũ chia cho Top 10 người cược nhiều nhất từ {clock(start)}, theo tỉ lệ xu cược của mỗi người trong Top 10, không tính thắng thua.</p>
      {last && Number(last.pot) > 0 ? (
        <p className="mt-1.5 rounded-lg bg-[#00000033] px-2.5 py-1.5 text-[11px]">
          Lần chia trước ({clock(last.window_s)}–{clock(last.window_s + 43200)}): <b className="text-[#f3c96a]">{fmt(Number(last.pot))} xu</b> cho {last.players} người
          {mineJp > 0 ? <>, bạn nhận <b className="text-[#7ee2a8]">+{fmt(mineJp)}</b></> : null}.
        </p>) : null}
    </div>
  )
}
