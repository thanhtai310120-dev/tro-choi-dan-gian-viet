/** Trang Bạn bè: mã số của mình, thêm bạn bằng mã, lời mời, danh sách bạn (online, đang ở trò nào), tặng quà và tặng xu nhanh. */
import { useEffect, useState } from 'react'
import { Copy, Gift, Coins, UserPlus, X } from 'lucide-react'
import { Modal, Page } from '../components/ui'
import { rpc } from '../online/backend'
import { useAccount } from '../online/account'
import { useWallet } from '../games/wallet'
import { go, toast } from '../store/ui'
import { PAGE_NAME, useBurst, useFriends, type Friend } from './store'
import { GiftShop } from './GiftShop'

const color = (n: string) => ['#c8102e', '#1f7a5a', '#6b2fa0', '#d0661c', '#2a6fd0', '#9a6235'][[...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 6]
const Avatar = ({ name, on }: { name: string; on?: boolean }) => (
  <span className="relative grid size-11 shrink-0 place-items-center rounded-full text-base font-black shadow-[0_0_0_2px_#b8862f]" style={{ background: color(name) }}>
    {name.slice(0, 1).toUpperCase()}{on && <span className="absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full bg-[#3fd17f] shadow-[0_0_0_2.5px_#4e0912]" />}
  </span>)

export function FriendsPage() {
  const me = useAccount((s) => s.profile), { friends, incoming, outgoing, online, refresh } = useFriends()
  const [code, setCode] = useState(''), [who, setWho] = useState<{ code: string; name: string | null } | null>(null), [busy, setBusy] = useState(false)
  const [gift, setGift] = useState<Friend | null>(null), [coin, setCoin] = useState<Friend | null>(null)
  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    if (!/^\d{6}$/.test(code)) { setWho(null); return }
    let dead = false
    rpc<{ name: string } | null>('gift_lookup', { p_code: code }).then((r) => { if (!dead) setWho({ code, name: r?.name ?? null }) }).catch(() => undefined)
    return () => { dead = true }
  }, [code])
  if (!me) return <Page title="Bạn bè"><div className="panel space-y-3 p-5"><p>Đăng nhập bằng tài khoản để kết bạn và tặng quà.</p><button className="btn btn-gold" onClick={() => go('account')}>Đăng nhập</button></div></Page>
  const add = async () => {
    setBusy(true)
    try { const r = await rpc<{ status: string; name: string }>('friend_request', { p_target: code }); toast(r.status === 'friends' ? `Bạn và ${r.name} đã là bạn bè.` : `Đã gửi lời mời tới ${r.name}.`, 'good'); setCode(''); void refresh() }
    catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }
  const respond = async (uid: string, ok: boolean) => { try { const r = await rpc<{ friends: Friend[]; incoming: Friend[]; outgoing: Friend[] }>('friend_respond', { p_other: uid, p_accept: ok }); useFriends.getState().set(r); if (ok) toast('Đã thành bạn bè.', 'good') } catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } }
  const remove = async (f: Friend) => { if (!confirmRemove(f.name)) return; try { const r = await rpc<{ friends: Friend[]; incoming: Friend[]; outgoing: Friend[] }>('friend_remove', { p_other: f.uid }); useFriends.getState().set(r) } catch { /* */ } }
  const sorted = [...friends].sort((a, b) => Number(!!online[b.uid]) - Number(!!online[a.uid]) || a.name.localeCompare(b.name, 'vi'))
  const onCount = friends.filter((f) => online[f.uid]).length

  return (
    <Page title="Bạn bè">
      <div className="mx-auto max-w-md space-y-3">
        <section className="panel p-4">
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 text-sm">Mã số của bạn <b className="ml-1 font-mono text-lg tracking-[0.15em] text-[#f3c96a]">{me.code}</b></span>
            <button className="btn btn-soft btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(me.code ?? ''); toast('Đã chép mã số.', 'good') } catch { toast(`Mã số: ${me.code}`) } }}><Copy size={15} /> Chép</button>
          </div>
          <div className="mt-3 flex gap-2">
            <input className="field min-w-0 flex-1 font-mono tracking-[0.2em] placeholder:font-sans placeholder:tracking-normal" inputMode="numeric" maxLength={6} value={code} placeholder="Mã số 6 chữ số" aria-label="Mã số người muốn kết bạn" onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
            <button className="btn btn-gold shrink-0" disabled={busy || !who?.name || who.code !== code} onClick={() => void add()}><UserPlus size={18} /> Kết bạn</button>
          </div>
          {who?.code === code && <p className={`mt-1.5 text-sm font-semibold ${who.name ? 'text-[#7ee2a8]' : 'text-[#ffb3bb]'}`}>{who.name ? `Gửi lời mời tới ${who.name}` : 'Không có tài khoản nào có mã số này.'}</p>}
        </section>

        {incoming.length > 0 && <section className="panel p-4">
          <h2 className="mb-2 font-extrabold text-[#f7d36b]">Lời mời kết bạn ({incoming.length})</h2>
          <ul className="space-y-1.5">{incoming.map((f) => (
            <li key={f.uid} className="flex items-center gap-2.5 rounded-xl bg-[#00000033] p-2"><Avatar name={f.name} on={!!online[f.uid]} />
              <b className="min-w-0 flex-1 truncate">{f.name}</b>
              <button className="btn btn-gold btn-sm" onClick={() => void respond(f.uid, true)}>Đồng ý</button>
              <button className="icon-btn" aria-label={`Từ chối ${f.name}`} onClick={() => void respond(f.uid, false)}><X size={17} /></button>
            </li>))}</ul>
        </section>}

        <section className="panel p-4">
          <div className="mb-2 flex items-baseline justify-between"><h2 className="font-extrabold text-[#f7d36b]">Bạn bè ({friends.length})</h2><span className="text-xs text-[#7ee2a8]">{onCount} đang online</span></div>
          {sorted.length ? <ul className="space-y-1.5">{sorted.map((f) => {
            const o = online[f.uid], where = o && PAGE_NAME[o.page]
            return (
              <li key={f.uid} className="rounded-2xl bg-[#00000033] p-2.5">
                <div className="flex items-center gap-2.5">
                  <Avatar name={f.name} on={!!o} />
                  <button className="min-w-0 flex-1 text-left leading-tight" onClick={() => go('u', f.uid)}><b className="block truncate">{f.name}</b>
                    <span className={`text-xs ${o ? 'text-[#7ee2a8]' : 'text-muted'}`}>{o ? (where ? `Đang ở ${where}` : 'Đang online') : 'Ngoại tuyến'}</span></button>
                  {o && ['dq', 'rh', 'tx'].includes(o.page) && <button className="btn btn-gold btn-sm" onClick={() => go(o.page as 'dq')}>Vào cùng</button>}
                </div>
                <div className="mt-2 grid grid-cols-[1fr_1fr_auto] gap-1.5 [&>button]:whitespace-nowrap [&>button]:text-[13px]">
                  <button className="btn btn-soft btn-sm" onClick={() => setGift(f)}><Gift size={16} /> Tặng quà</button>
                  <button className="btn btn-soft btn-sm" onClick={() => setCoin(f)}><Coins size={16} /> Tặng xu</button>
                  <button className="btn btn-soft btn-sm !px-2.5 text-xs text-muted" onClick={() => void remove(f)}>Hủy bạn</button>
                </div>
              </li>)
          })}</ul> : <p className="py-3 text-center text-sm text-muted">Chưa có bạn nào. Nhập mã số ở trên, hoặc bấm vào tên người chơi trong Đu Quay, Rồng Hổ, Tài Xỉu để kết bạn.</p>}
        </section>

        {outgoing.length > 0 && <section className="panel p-4">
          <h2 className="mb-2 text-sm font-extrabold text-[#f7d36b]">Đang chờ đồng ý</h2>
          <ul className="flex flex-wrap gap-1.5">{outgoing.map((f) => <li key={f.uid} className="rounded-full bg-[#00000033] px-3 py-1 text-sm">{f.name}</li>)}</ul>
        </section>}
      </div>
      {gift && <GiftShop to={gift} onClose={() => setGift(null)} />}
      {coin && <CoinGift to={coin} onClose={() => setCoin(null)} />}
    </Page>
  )
}
const confirmRemove = (name: string) => window.confirm(`Hủy kết bạn với ${name}?`)

/** Tặng xu nhanh cho bạn (dùng tính năng tặng xu theo mã số đã có). */
function CoinGift({ to, onClose }: { to: Friend; onClose: () => void }) {
  const [n, setN] = useState(100_000), [busy, setBusy] = useState(false), xu = useWallet((w) => w.xu)
  const send = async () => {
    setBusy(true)
    try {
      const r = await rpc<{ xu: number; to: string; amount: number }>('gift_xu', { p_id: crypto.randomUUID(), p_to: to.code, p_amount: n })
      useWallet.getState().set(Number(r.xu)); onClose(); useBurst.getState().push({ item: null, qty: 1, amount: r.amount, line: `Bạn tặng ${r.to} xu` })
    } catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }
  return (
    <Modal title={`Tặng xu cho ${to.name}`} onClose={onClose}>
      <div className="mt-4 flex flex-wrap gap-1.5">{[10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000].map((q) => (
        <button key={q} onClick={() => setN(q)} className={`min-h-9 rounded-lg px-3 text-sm font-extrabold ${n === q ? 'btn-gold' : 'bg-panel2 hover:bg-panel'}`}>{q >= 1e6 ? `${q / 1e6}M` : `${q / 1e3}K`}</button>))}</div>
      <button className="btn btn-gold mt-4 w-full" disabled={busy || n > xu} onClick={() => void send()}>{n > xu ? 'Không đủ xu' : `Tặng ${n.toLocaleString('vi-VN')} xu`}</button>
      <p className="mt-2 text-xs text-muted">Mỗi ngày tặng xu tối đa 50.000.000 xu. Quà tặng không tính vào hạn mức này.</p>
    </Modal>
  )
}
