/** Quản trị: cấp xu cho một tài khoản theo mã số 6 chữ số. Máy chủ kiểm tra quyền quản trị cho từng lần cấp. */
import { useCallback, useEffect, useState } from 'react'
import { Coins } from 'lucide-react'
import { Modal } from '../components/ui'
import { rpc } from '../online/backend'
import { toast } from '../store/ui'
import { fmt } from '../games/rounds/kit'

const QUICK = [100_000_000, 1e9, 10e9, 100e9, 1000e9, 10_000e9, 100_000e9]
/** Tối đa mỗi lần: 9.000.000 tỷ (giới hạn số nguyên chính xác của trình duyệt), coi như không giới hạn. */
const MAX = 9_000_000_000_000_000
const short = (n: number) => (n >= 1e9 ? `${(n / 1e9).toLocaleString('vi-VN')}B` : `${n / 1_000_000}M`)
interface Row { id: number; name: string; username: string; code: string; amount: number; balance: number; t: number; note: string | null }

export function GrantPanel() {
  const [code, setCode] = useState(''), [amt, setAmt] = useState(''), [note, setNote] = useState('')
  const [who, setWho] = useState<{ code: string; name: string | null } | null>(null), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const n = Math.round(Number(amt) || 0)
  const load = useCallback(() => void rpc<Row[]>('admin_grants', { p_limit: 50 }).then(setRows).catch(() => undefined), [])
  useEffect(load, [load])
  useEffect(() => {
    if (!/^\d{6}$/.test(code)) { setWho(null); return }
    let dead = false
    rpc<{ name: string } | null>('gift_lookup', { p_code: code }).then((r) => { if (!dead) setWho({ code, name: r?.name ?? null }) }).catch(() => undefined)
    return () => { dead = true }
  }, [code])
  const ready = who?.code === code && !!who.name && n >= 1 && n <= MAX
  const grant = async () => {
    setBusy(true)
    try {
      const r = await rpc<{ name: string; xu: number; amount: number }>('admin_grant', { p_id: crypto.randomUUID(), p_code: code, p_amount: n, p_note: note || null })
      toast(`Đã cấp ${fmt(r.amount)} xu cho ${r.name}. Ví hiện có ${fmt(r.xu)} xu.`, 'good'); setAmt(''); setNote(''); setAsk(false); load()
    } catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }

  return (
    <section className="panel space-y-3 p-4 sm:p-5" aria-labelledby="grant-h">
      <h2 id="grant-h" className="flex items-center gap-2 font-slab text-xl font-black text-[#f7d36b]"><Coins size={20} /> Cấp xu</h2>
      <p className="text-sm text-muted">Nhập mã số nhận xu của người chơi (xem trong trang Tài khoản của họ). Cấp bao nhiêu cũng được (mỗi lần tối đa 9.000.000 tỷ xu).</p>
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr_1fr]">
        <label className="text-sm font-extrabold">Mã số
          <input className="field mt-1 font-mono tracking-[0.2em]" inputMode="numeric" maxLength={6} value={code} placeholder="469284" onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
        <label className="text-sm font-extrabold">Số xu
          <input className="field mt-1 tabular-nums" inputMode="numeric" value={n ? fmt(n) : ''} placeholder="Ví dụ 100.000.000" onChange={(e) => setAmt(e.target.value.replace(/\D/g, '').slice(0, 16))} /></label>
        <label className="text-sm font-extrabold">Ghi chú <span className="font-normal text-muted">(không bắt buộc)</span>
          <input className="field mt-1" maxLength={60} value={note} placeholder="Ví dụ: thưởng sự kiện" onChange={(e) => setNote(e.target.value)} /></label>
      </div>
      {who?.code === code && <p className={`text-sm font-semibold ${who.name ? 'text-[#7ee2a8]' : 'text-[#ffb3bb]'}`} aria-live="polite">{who.name ? <>Người nhận: <b>{who.name}</b></> : 'Không có tài khoản nào có mã số này.'}</p>}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn nhanh số xu">
        {QUICK.map((q) => <button key={q} type="button" onClick={() => setAmt(String(q))} aria-pressed={n === q}
          className={`min-h-9 rounded-lg px-3 text-sm font-extrabold ${n === q ? 'btn-gold' : 'bg-panel2 hover:bg-panel'}`}>{short(q)}</button>)}
      </div>
      <button className="btn btn-gold w-full sm:w-auto" disabled={!ready || busy} onClick={() => setAsk(true)}>{n ? `Cấp ${fmt(n)} xu` : 'Cấp xu'}</button>

      <h3 className="pt-2 text-sm font-extrabold text-[#f7d36b]">Các lần cấp gần đây</h3>
      <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm">
        <thead><tr className="text-left text-xs text-[#f3c96a]"><th>Giờ</th><th>Người nhận</th><th>Ghi chú</th><th className="text-right">Số xu</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id} className="border-t border-[#b8862f33]"><td className="py-1 text-xs">{new Date(r.t * 1000).toLocaleString('vi-VN')}</td>
            <td>{r.name} <span className="text-xs text-muted">(mã {r.code})</span></td><td className="text-xs text-muted">{r.note ?? ''}</td>
            <td className="text-right font-bold text-[#7ee2a8]">+{fmt(r.amount)}</td></tr>))}</tbody>
      </table>{!rows.length && <p className="py-3 text-center text-sm text-muted">Chưa cấp lần nào.</p>}</div>

      {ask && <Modal title="Xác nhận cấp xu" onClose={() => setAsk(false)}>
        <p className="mt-4 text-pretty">Cấp <b className="text-[#f3c96a]">{fmt(n)} xu</b> cho <b>{who?.name}</b> (mã số {code})?</p>
        <div className="mt-4 flex gap-2">
          <button className="btn btn-soft flex-1" onClick={() => setAsk(false)}>Thôi</button>
          <button className="btn btn-gold flex-[1.4]" disabled={busy} onClick={() => void grant()}>{busy ? 'Đang cấp…' : 'Cấp luôn'}</button>
        </div>
      </Modal>}
    </section>
  )
}
