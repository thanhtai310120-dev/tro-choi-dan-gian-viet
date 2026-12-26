/** Các phần dùng chung của hai trò ván chung: thanh trên, thanh thời gian, chọn mức cược, khung kết quả, bảng lịch sử. */
import { useEffect, useState, type ReactNode } from 'react'
import { BarChart3, ChevronLeft, History as HistoryIcon, Percent } from 'lucide-react'
import { Modal } from '../../components/ui'
import { WalletBadge } from '../ui/Pages'
import { go } from '../../store/ui'
import { history, type Game } from './api'

export const fmt = (n: number) => Math.round(n).toLocaleString('vi-VN')
export const mulText = (m: number) => `×${String(m).replace('.', ',')}`

export function RoundHeader({ title, onOdds, onHistory }: { title: string; onOdds: () => void; onHistory: () => void }) {
  return (
    <header className="flex items-center gap-2">
      <button className="icon-btn" aria-label="Quay lại sảnh" onClick={() => go('home')}><ChevronLeft size={20} /></button>
      <h1 className="title-gold min-w-0 flex-1 truncate text-[22px] leading-tight">{title}</h1>
      <button className="icon-btn" aria-label="Lịch sử và xếp hạng" onClick={onHistory}><HistoryIcon size={18} /></button>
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
      <span className="h-2 flex-1 overflow-hidden rounded bg-[#2a0308] shadow-[inset_0_0_0_1px_#b8862f88]"><span className="block h-full bg-[linear-gradient(90deg,#fff2b8,#e0a42c)] transition-[width] duration-200" style={{ width: `${Math.max(0, Math.min(1, p)) * 100}%` }} /></span>
      {right}
    </div>
  )
}

export function ChipBar({ bets, chip, setChip, disabled, compact }: { bets: number[]; chip: number; setChip: (n: number) => void; disabled?: boolean; compact?: boolean }) {
  return (
    <div className={`flex ${compact ? 'gap-1.5' : 'gap-2'}`} role="radiogroup" aria-label="Mức cược mỗi lần bấm">
      {bets.map((b) => (
        <button key={b} role="radio" aria-checked={chip === b} disabled={disabled} onClick={() => setChip(b)}
          className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-black ${chip === b ? 'btn-gold' : 'bg-[#2a0308] text-[#fff2b8] shadow-[inset_0_0_0_1.5px_#b8862f]'}`}>
          {!compact && <i className="coin !size-3.5" />}{b >= 1000 && compact ? `${b / 1000}K` : fmt(b)}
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
    <Modal title="Lịch sử và xếp hạng" onClose={onClose}>
      {err && <p className="text-sm text-[#ffb3bb]">{err}</p>}
      {!data && !err && <p className="text-sm text-muted">Đang tải…</p>}
      {data && <div className="space-y-5">
        <section>
          <h3 className="mb-2 flex items-center gap-2 font-extrabold text-[#f7d36b]"><BarChart3 size={17} /> Xếp hạng hôm nay</h3>
          {data.top.length ? <ol className="space-y-1 text-sm">{data.top.map((t, i) => (
            <li key={i} className="flex justify-between rounded-lg bg-[#2a0308] px-3 py-1.5"><span>{i + 1}. {t.name}</span><b className={t.won >= 0 ? 'text-[#7ee2a8]' : 'text-[#ff8a96]'}>{t.won >= 0 ? '+' : ''}{fmt(t.won)}</b></li>))}</ol>
            : <p className="text-sm text-muted">Hôm nay chưa có ai chơi.</p>}
        </section>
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
