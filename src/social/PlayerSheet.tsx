/** Bấm vào tên người chơi trong phòng: kết bạn, hoặc tặng quà nếu đã là bạn. */
import { useState } from 'react'
import { UserPlus, Gift, Check } from 'lucide-react'
import { Modal } from '../components/ui'
import { rpc } from '../online/backend'
import { useAccount } from '../online/account'
import { go, toast } from '../store/ui'
import { useFriends } from './store'
import { GiftShop } from './GiftShop'

export function PlayerSheet({ who, onClose }: { who: { uid: string; name: string }; onClose: () => void }) {
  const me = useAccount((s) => s.profile), { friends, outgoing, incoming } = useFriends()
  const [busy, setBusy] = useState(false), [shop, setShop] = useState(false)
  const isFriend = friends.some((f) => f.uid === who.uid), sent = outgoing.some((f) => f.uid === who.uid), asked = incoming.some((f) => f.uid === who.uid)
  const add = async () => {
    setBusy(true)
    try { const r = await rpc<{ status: string; name: string }>('friend_request', { p_target: who.uid }); toast(r.status === 'friends' ? `Bạn và ${r.name} đã là bạn bè.` : `Đã gửi lời mời kết bạn tới ${r.name}.`, 'good'); void useFriends.getState().refresh() }
    catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }
  if (shop) return <GiftShop to={who} onClose={onClose} />
  return (
    <Modal title={who.name} onClose={onClose}>
      {!me ? <div className="mt-4 space-y-3"><p className="text-sm">Đăng nhập bằng tài khoản để kết bạn và tặng quà.</p><button className="btn btn-gold w-full" onClick={() => { onClose(); go('account') }}>Đăng nhập</button></div>
        : who.uid === me.id ? <p className="mt-4 text-sm text-muted">Đây là bạn.</p>
        : <div className="mt-4 space-y-2">
          {isFriend ? <>
            <p className="flex items-center gap-1.5 text-sm font-bold text-[#7ee2a8]"><Check size={16} /> Đã là bạn bè</p>
            <button className="btn btn-gold w-full" onClick={() => setShop(true)}><Gift size={18} /> Tặng quà</button>
          </> : <button className="btn btn-gold w-full" disabled={busy || sent} onClick={() => void add()}><UserPlus size={18} /> {sent ? 'Đã gửi lời mời, chờ đồng ý' : asked ? 'Đồng ý kết bạn' : 'Kết bạn'}</button>}
          <button className="btn btn-soft w-full" onClick={() => { onClose(); go('u', who.uid) }}>Xem trang cá nhân</button>
        </div>}
    </Modal>
  )
}
