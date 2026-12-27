/** Tặng xu cho bạn cùng chơi: tìm theo tên đăng nhập, máy chủ trừ và cộng trong cùng một lần. */
import { useCallback, useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Gift } from 'lucide-react'
import { Modal } from '../components/ui'
import { useAccount } from '../online/account'
import { connect, OnlineError, rpc } from '../online/backend'
import { useWallet } from '../games/wallet'
import { toast } from '../store/ui'
import { sfx } from '../audio/sfx'
import { ITEMS, useBurst, type ItemKey } from '../social/store'

export const GIFT_MAX = 10_000_000
export const GIFT_DAY = 50_000_000
const CONFIRM_FROM = 1_000_000
const QUICK = [10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000]
const fmt = (n: number) => Math.round(n).toLocaleString('vi-VN')
const short = (n: number) => (n >= 1_000_000 ? `${n / 1_000_000}M` : `${n / 1000}K`)

interface Item { id: string; dir: 'in' | 'out'; amount: number; t: number; name: string | null; username: string | null }

export function GiftPanel() {
  const me = useAccount((s) => s.profile)!, xu = useWallet((w) => w.xu)
  const [to, setTo] = useState(''), [amt, setAmt] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const [hist, setHist] = useState<{ left_today: number; items: Item[] } | null>(null), [ask, setAsk] = useState<{ to: string; n: number } | null>(null)
  const n = Math.round(Number(amt.replace(/\D/g, '')) || 0), left = hist?.left_today ?? GIFT_DAY
  const [who, setWho] = useState<{ code: string; name: string | null; self?: boolean } | null>(null)
  useEffect(() => {
    if (!/^\d{6}$/.test(to)) { setWho(null); return }
    let dead = false
    rpc<{ name: string; self: boolean } | null>('gift_lookup', { p_code: to }).then((r) => { if (!dead) setWho({ code: to, name: r?.name ?? null, self: r?.self }) }).catch(() => undefined)
    return () => { dead = true }
  }, [to])
  const load = useCallback(() => void connect().then(() => rpc<{ left_today: number; items: Item[] }>('gift_history', {})).then(setHist).catch(() => undefined), [])
  useEffect(() => { load(); addEventListener('gift-received', load); return () => removeEventListener('gift-received', load) }, [load])

  const check = () => {
    if (!/^\d{6}$/.test(to)) return 'Nhập đủ 6 chữ số mã người nhận.'
    if (to === me.code || who?.self) return 'Không tặng cho chính mình được.'
    if (who && who.code === to && !who.name) return 'Không có tài khoản nào có mã số này.'
    if (n < 1) return 'Nhập số xu muốn tặng.'
    if (n > GIFT_MAX) return `Mỗi lần tặng tối đa ${fmt(GIFT_MAX)} xu.`
    if (n > left) return `Hôm nay bạn chỉ còn tặng được ${fmt(left)} xu.`
    if (n > xu) return 'Bạn không đủ xu để tặng số này.'
    return ''
  }
  const send = async (u: string, x: number) => {
    setBusy(true); setErr('')
    try {
      const r = await rpc<{ xu: number; to: string; amount: number }>('gift_xu', { p_id: crypto.randomUUID(), p_to: u, p_amount: x })
      useWallet.getState().set(Number(r.xu)); sfx.win()
      toast(`Đã tặng ${fmt(r.amount)} xu cho ${r.to}.`, 'good'); setTo(''); setAmt(''); load()
    } catch (e) {
      const code = e instanceof OnlineError ? e.code : ''
      setErr(code === 'NO_XU' ? 'Bạn không đủ xu để tặng số này.' : e instanceof Error ? e.message : String(e)); sfx.error()
    } finally { setBusy(false); setAsk(null) }
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const bad = check(); if (bad) { setErr(bad); return }
    if (n >= CONFIRM_FROM) setAsk({ to, n }); else void send(to, n)
  }

  return (
    <section className="panel p-5" aria-labelledby="gift-h">
      <h2 id="gift-h" className="flex items-center gap-2 font-slab text-xl font-black"><Gift size={20} className="text-[#f3c96a]" /> Tặng xu</h2>
      <p className="mt-1 text-sm text-muted">Nhập mã số của bạn mình (xem trong trang Tài khoản của họ) và số xu. Hôm nay còn tặng được <b className="text-ink">{fmt(left)}</b> xu.</p>
      <form className="mt-3 space-y-3" onSubmit={submit} noValidate>
        <label className="block text-sm font-extrabold">Mã số người nhận
          <input className="field mt-1.5 font-mono tracking-[0.2em]" inputMode="numeric" autoComplete="off" maxLength={6} value={to} onChange={(e) => { setTo(e.target.value.replace(/\D/g, '').slice(0, 6)); setErr('') }} placeholder="6 chữ số, ví dụ 482915" /></label>
        {who && who.code === to && <p className={`-mt-1 text-sm font-semibold ${who.name && !who.self ? 'text-[#7ee2a8]' : 'text-[#ffb3bb]'}`} aria-live="polite">
          {who.self ? 'Đây là mã số của bạn.' : who.name ? <>Người nhận: <b>{who.name}</b></> : 'Không có tài khoản nào có mã số này.'}</p>}
        <label className="block text-sm font-extrabold">Số xu
          <input className="field mt-1.5 tabular-nums" inputMode="numeric" value={n ? fmt(n) : amt} onChange={(e) => { setAmt(e.target.value.replace(/\D/g, '').slice(0, 8)); setErr('') }} placeholder={`Tối đa ${fmt(GIFT_MAX)}`} /></label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn nhanh số xu">
          {QUICK.map((q) => <button key={q} type="button" onClick={() => { setAmt(String(q)); setErr('') }} aria-pressed={n === q}
            className={`min-h-9 rounded-lg px-2.5 text-sm font-extrabold ${n === q ? 'btn-gold' : 'bg-panel2 hover:bg-panel'}`}>{short(q)}</button>)}
        </div>
        {err && <p role="alert" className="rounded-xl bg-[#2a0308] px-3 py-2 text-sm font-semibold text-[#ffb3bb] shadow-[inset_0_0_0_1px_#ff6b7a88]">{err}</p>}
        <button className="btn btn-gold w-full" disabled={busy}>{busy ? 'Đang tặng…' : n ? `Tặng ${fmt(n)} xu` : 'Tặng xu'}</button>
      </form>

      <h3 className="mt-5 text-sm font-extrabold text-[#f7d36b]">Lịch sử tặng và nhận</h3>
      <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto text-sm">
        {hist?.items.length ? hist.items.map((g) => (
          <li key={g.id} className="flex items-center gap-2 rounded-lg bg-[#00000033] px-2.5 py-1.5">
            {g.dir === 'in' ? <ArrowDownLeft size={16} className="shrink-0 text-[#7ee2a8]" /> : <ArrowUpRight size={16} className="shrink-0 text-[#ff8a96]" />}
            <span className="min-w-0 flex-1 truncate">{g.dir === 'in' ? 'Nhận từ' : 'Tặng'} <b>{g.name ?? 'người chơi'}</b>
              <span className="block text-[11px] text-muted">{new Date(g.t * 1000).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</span></span>
            <b className={`shrink-0 tabular-nums ${g.dir === 'in' ? 'text-[#7ee2a8]' : 'text-[#ff8a96]'}`}>{g.dir === 'in' ? '+' : '−'}{fmt(g.amount)}</b>
          </li>)) : <li className="py-2 text-center text-xs text-muted">{hist ? 'Chưa tặng hay nhận lần nào.' : 'Đang tải…'}</li>}
      </ul>

      {ask && <Modal title="Xác nhận tặng xu" onClose={() => setAsk(null)}>
        <p className="mt-4 text-pretty">Tặng <b className="text-[#f3c96a]">{fmt(ask.n)} xu</b> cho <b>{who?.name ?? 'người chơi'}</b> (mã số {ask.to})? Xu đã tặng không lấy lại được.</p>
        <div className="mt-4 flex gap-2">
          <button className="btn btn-soft flex-1" onClick={() => setAsk(null)}>Thôi</button>
          <button className="btn btn-gold flex-[1.4]" disabled={busy} onClick={() => void send(ask.to, ask.n)}>{busy ? 'Đang tặng…' : 'Tặng luôn'}</button>
        </div>
      </Modal>}
    </section>
  )
}

/** Báo quà mới nhận khi đang dùng web (tài khoản đã đăng nhập). */
export function useGiftInbox() {
  const profile = useAccount((s) => s.profile)
  useEffect(() => {
    if (!profile) return
    let dead = false
    const check = () => void rpc<{ name: string | null; amount: number; item: ItemKey | null; qty: number; pct: number | null; pcts: number[] | null }[]>('gift_inbox', {}).then((list) => {
      if (dead || !list.length) return
      // Mỗi lần được tặng (quà hoặc xu) hiện một lần nổ xu; nhiều quá thì gộp phần còn lại thành một lần.
      const show = list.slice(0, 4), rest = list.slice(4)
      for (const g of show) {
        const it = ITEMS.find((x) => x.k === g.item)
        useBurst.getState().push({ item: g.item, qty: g.qty ?? 1, amount: Number(g.amount), pct: g.pct, pcts: g.pcts, line: `${g.name ?? 'Một người chơi'} tặng bạn ${it ? `${(g.qty ?? 1) > 1 ? `${g.qty} ` : ''}${it.name}` : 'xu'}` })
      }
      if (rest.length) useBurst.getState().push({ item: null, qty: 1, amount: rest.reduce((t, g) => t + Number(g.amount), 0), line: `Và ${rest.length} món quà khác` })
      void useWallet.getState().refresh(); dispatchEvent(new Event('gift-received'))
    }).catch(() => undefined)
    check(); const i = setInterval(check, 20_000)
    const vis = () => { if (!document.hidden) check() }
    document.addEventListener('visibilitychange', vis)
    return () => { dead = true; clearInterval(i); document.removeEventListener('visibilitychange', vis) }
  }, [profile])
}
