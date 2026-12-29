/** Gói quà tân thủ: tự nhận khi đăng nhập lần đầu (cả tài khoản cũ, mỗi người một lần), hiện hộp quà chào mừng. */
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { rpc } from '../online/backend'
import { useAccount } from '../online/account'
import { useWallet } from '../games/wallet'
import { sfx } from '../audio/sfx'
import { BUBBLE, NEWBIE } from './vip'
import { Framed, forgetStyle } from './charm'

/** Túi quà: các món tặng miễn phí đang có (hiện chỉ có Sao Tân Binh). */
export const useBag = create<{ bag: Record<string, number>; load(): Promise<void> }>((set) => ({
  bag: {},
  load: async () => { try { set({ bag: await rpc<Record<string, number>>('bag_get', {}) }) } catch { /* chưa đăng nhập */ } },
}))

export function NewbieGift() {
  const profile = useAccount((a) => a.profile)
  const [open, setOpen] = useState<null | { until: string }>(null)
  useEffect(() => {
    if (!profile) return
    let off = false
    rpc<{ claimed: boolean; until?: string; xu?: number }>('newbie_claim', {}).then((r) => {
      void useBag.getState().load()
      if (off || !r.claimed) return
      if (r.xu !== undefined) useWallet.getState().set(Number(r.xu))
      forgetStyle(profile.id); setOpen({ until: r.until ?? '' }); sfx.win()
    }).catch(() => undefined)
    return () => { off = true }
  }, [profile])
  if (!open || !profile) return null
  const items = [
    { art: <span className="text-4xl">🪙</span>, name: '1.000.000 xu', note: 'Vào ví ngay' },
    { art: <Framed frame={NEWBIE} size={50}><span className="grid size-[44px] place-items-center rounded-full bg-[#2a6fd0] text-lg font-black text-white">{profile.display_name.slice(0, 1).toUpperCase()}</span></Framed>, name: 'Viền avatar Tân Thủ', note: '7 ngày · đã đeo' },
    { art: <span className="grid h-10 w-[74px] place-items-center rounded-xl text-xs text-white" style={BUBBLE[NEWBIE].style}>🌱 Xin chào!</span>, name: 'Khung chat Tân Thủ', note: '7 ngày · đã dùng' },
    { art: <span className="text-4xl drop-shadow-[0_0_10px_#ffd56a]">🌟</span>, name: 'Sao Tân Binh ×1', note: 'Tặng miễn phí trong phòng' },
  ]
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/70 p-5" role="dialog" aria-modal="true" aria-label="Gói quà tân thủ">
      <div className="enter relative w-full max-w-sm overflow-hidden rounded-[28px] bg-[linear-gradient(170deg,#1f8a4a,#0e4a2a_55%,#2a0308)] p-5 text-center text-white shadow-[0_0_0_3px_#f3c96a,0_0_0_6px_#2a0308,0_20px_50px_#000c]">
        <div className="pointer-events-none absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-[repeating-conic-gradient(#fff2_0_8deg,#0000_8deg_20deg)] motion-safe:animate-[spin_14s_linear_infinite]" />
        <p className="relative text-6xl">🎁</p>
        <h2 className="relative mt-1 font-slab text-2xl font-black text-[#fff2b8]">Quà Tân Thủ</h2>
        <p className="relative text-sm text-[#d8ffd0]">Chào mừng {profile.display_name} đến với Trò Chơi Dân Gian Việt!</p>
        <div className="relative mt-4 grid grid-cols-2 gap-2.5">
          {items.map((it) => (
            <div key={it.name} className="flex flex-col items-center gap-1.5 rounded-2xl bg-[#00000040] px-2 py-3 shadow-[inset_0_0_0_1.5px_#a8f08a66]">
              <div className="grid h-14 place-items-center">{it.art}</div>
              <b className="text-[13px] leading-tight">{it.name}</b><span className="text-[11px] text-[#bfe8b0]">{it.note}</span>
            </div>))}
        </div>
        <button className="btn btn-gold relative mt-5 w-full" onClick={() => setOpen(null)}>Nhận quà</button>
        <p className="relative mt-2 text-[11px] text-[#bfe8b0]">Xu chỉ để chơi vui, không đổi ra tiền.</p>
      </div>
    </div>
  )
}
