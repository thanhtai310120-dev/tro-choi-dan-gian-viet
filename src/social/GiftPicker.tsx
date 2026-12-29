/** Chọn món quà (50 món, lọc theo hạng) và số lượng. Dùng chung cho tặng bạn bè, tự tặng và tặng trong phòng. */
import { useState } from 'react'
import { useWallet } from '../games/wallet'
import { GIFT, GIFTS, TIER_NAME, charmOf, priceLabel, tierOf, type Tier } from './gifts'
import { ItemArt } from './art'
import { VIP_GIFTS } from './vip'
import { useAccount } from '../online/account'
import { useStyles } from './charm'
import { useBag } from './Newbie'

const fmt = (n: number) => n.toLocaleString('vi-VN')

export function GiftPicker({ busy, disabled, label, onSend }: { busy: boolean; disabled?: boolean; label: (name: string, qty: number) => string; onSend: (item: string, qty: number) => void }) {
  const bag = useBag((b) => b.bag), xu = useWallet((w) => w.xu), me = useAccount((a) => a.profile?.id ?? ''), myVip = useStyles(me ? [me] : [])(me).vip ?? 0, [tier, setTier] = useState<Tier | 0 | 7 | 8>(0), [item, setItem] = useState('lixi'), [qty, setQty] = useState(1)
  const free = (bag[item] ?? 0) > 0, it = GIFT[item], total = free ? 0 : it.price * qty, list = tier === 8 ? Object.keys(bag).filter((k) => GIFT[k]).map((k) => GIFT[k]) : tier === 7 ? VIP_GIFTS.map((g) => GIFT[g.k]) : tier ? GIFTS.filter((g) => tierOf(g.price) === tier) : GIFTS, locked = (it.vip ?? 0) > myVip
  return (
    <>
      <div className="mt-3 flex gap-1 overflow-x-auto" role="tablist" aria-label="Hạng quà">
        {(Object.keys(bag).length ? [8, 0, 1, 2, 3, 4, 5, 6, 7] as const : [0, 1, 2, 3, 4, 5, 6, 7] as const).map((t) => <button key={t} role="tab" aria-selected={tier === t} onClick={() => setTier(t)}
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${tier === t ? 'bg-[linear-gradient(#fff2b8,#e0a42c)] text-[#5a0a12]' : 'bg-[#0004] text-[#ffe9c2]'}`}>{t === 8 ? '🎒 Túi quà' : t === 7 ? '👑 VIP' : t ? TIER_NAME[t] : 'Tất cả'}</button>)}
      </div>
      <div className="mt-2 grid max-h-[30vh] grid-cols-4 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-5" role="radiogroup" aria-label="Chọn món quà">
        {list.map((x) => (
          <button key={x.k} role="radio" aria-checked={item === x.k} onClick={() => setItem(x.k)}
            className={`flex flex-col items-center gap-1 rounded-2xl px-1 pt-2 pb-1.5 transition ${item === x.k ? 'bg-[linear-gradient(#fffaf0,#ffe7b0)] text-[#3a0610] shadow-[0_0_0_2.5px_#f3c96a,0_0_14px_#ffd56a88]' : 'bg-[#00000040] shadow-[inset_0_0_0_1px_#b8862f66]'}`}>
            <ItemArt k={x.k} size={38} />
            <b className="grid min-h-[2.2em] w-full place-items-center text-[10.5px] leading-[1.1]">{x.name}</b>
            <span className={`text-[11px] font-black ${item === x.k ? 'text-[#a00d24]' : 'text-[#f3c96a]'}`}>{bag[x.k] ? `Miễn phí ×${bag[x.k]}` : priceLabel(x.price)}</span>
            {(x.vip ?? 0) > myVip && <span className="text-[10px] font-bold text-[#ff9ec4]">🔒 VIP {x.vip}</span>}
          </button>))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-sm font-extrabold">Số lượng</span>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Số lượng">
          {(free ? [1] : [1, 5, 10, 99]).map((q) => <button key={q} role="radio" aria-checked={qty === q} onClick={() => setQty(q)} className={`min-h-9 min-w-11 rounded-lg px-2 text-sm font-extrabold ${qty === q ? 'btn-gold' : 'bg-panel2 hover:bg-panel'}`}>×{q}</button>)}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between rounded-xl bg-[#00000040] px-3 py-2 text-sm">
        <span>Tổng <span className="text-muted">(ví có {fmt(xu)})</span></span><b className="whitespace-nowrap text-lg text-[#fff2b8]">{fmt(total)} xu</b>
      </div>
      <p className="mt-1.5 text-center text-xs text-[#ff9ec4]">Người nhận +{fmt(charmOf(it.price, qty))} điểm quyến rũ</p>
      <button className="btn btn-gold mt-2 w-full" disabled={busy || disabled || locked || total > xu} onClick={() => { onSend(item, free ? 1 : qty); if (free) setTimeout(() => void useBag.getState().load(), 1500) }}>{locked ? `Cần VIP ${it.vip} để tặng quà này` : total > xu ? 'Không đủ xu' : busy ? 'Đang tặng…' : label(it.name, qty)}</button>
    </>
  )
}

export const LUCK_NOTE = 'Bạn trả đúng giá quà. Mỗi món nổ một tỉ lệ riêng từ 1% đến 500% (không món nào trùng tỉ lệ), lần tặng hên thì nhiều món nổ cao, xui thì nhiều món nổ thấp.'
