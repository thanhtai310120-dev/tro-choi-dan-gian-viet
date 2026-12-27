/** Tặng quà cho bạn bè (hoặc tự tặng mình). Tặng xong hiện hiệu ứng nổ xu với tỉ lệ nổ của từng món. */
import { useState } from 'react'
import { Modal } from '../components/ui'
import { OnlineError, rpc } from '../online/backend'
import { useWallet } from '../games/wallet'
import { toast } from '../store/ui'
import { useBurst } from './store'
import { GIFT } from './gifts'
import { GiftPicker, LUCK_NOTE } from './GiftPicker'

export function GiftShop({ to, self, onClose }: { to: { uid: string; name: string }; self?: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const send = async (item: string, qty: number) => {
    setBusy(true)
    try {
      const r = await rpc<{ xu: number; to: string; amount: number; pct: number; pcts: number[] }>('send_gift', { p_id: crypto.randomUUID(), p_to: to.uid, p_item: item, p_qty: qty })
      useWallet.getState().set(Number(r.xu)); onClose(); dispatchEvent(new Event('gift-received'))
      const nm = `${qty > 1 ? `${qty} ` : ''}${GIFT[item].name}`
      useBurst.getState().push({ item, qty, amount: r.amount, pct: r.pct, pcts: r.pcts, line: self ? `Bạn tự tặng mình ${nm}` : `Bạn tặng ${r.to} ${nm}` })
    } catch (e) { toast(e instanceof OnlineError && e.code === 'NO_XU' ? 'Bạn không đủ xu để tặng quà này.' : e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }
  return (
    <Modal title={self ? 'Tự tặng quà cho mình' : `Tặng quà cho ${to.name}`} onClose={onClose}>
      <p className="mt-3 text-sm text-muted">{LUCK_NOTE}</p>
      <GiftPicker busy={busy} label={(n, q) => `${self ? 'Tự tặng' : 'Tặng'} ${q > 1 ? `${q} ` : ''}${n}`} onSend={(i, q) => void send(i, q)} />
    </Modal>
  )
}
