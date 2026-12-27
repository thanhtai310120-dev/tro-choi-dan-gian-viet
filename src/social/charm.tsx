/**
 * Điểm quyến rũ: người nhận quà được 20% giá quà (tự tặng cũng tính). Lên cấp theo mốc, mở huy hiệu,
 * viền avatar, khung chat và nền phòng. Đồ đeo là "cấp mở khoá" của món (0 là mặc định).
 */
import { useEffect, useState, type ReactNode } from 'react'
import { rpc } from '../online/backend'
import { BUBBLE, FRAME_NAME, VIP1_BG, frameSvg } from './vip'

export interface Style { pts: number; lv: number; vip?: number; frame: number; bubble: number; bg: number }
export const NO_STYLE: Style = { pts: 0, lv: 0, vip: 0, frame: 0, bubble: 0, bg: 0 }
/** Món đã mở chưa: mã < 100 theo cấp quyến rũ, mã 100 + n theo VIP n. */
export const unlocked = (code: number, st: Style) => code === 0 || (code >= 100 ? (st.vip ?? 0) >= code - 100 : st.lv >= code)
export const needText = (code: number) => (code >= 100 ? `VIP ${code - 100}` : `Cấp ${code}`)

export const LEVELS = [
  { name: 'Mầm Xuân', at: 2_000, a: '#9fd38a', b: '#3e7d32' },
  { name: 'Hoa Đào', at: 20_000, a: '#ffb3c7', b: '#d14d72' },
  { name: 'Hoa Mai', at: 100_000, a: '#ffe27a', b: '#d39a12' },
  { name: 'Ngọc Bích', at: 500_000, a: '#8ef0d0', b: '#118a6a' },
  { name: 'Hổ Phách', at: 2_000_000, a: '#ffc27a', b: '#b4560f' },
  { name: 'Kim Long', at: 10_000_000, a: '#fff1a8', b: '#c8901a' },
  { name: 'Phượng Hoàng', at: 50_000_000, a: '#ff9a8a', b: '#c8102e' },
  { name: 'Kỳ Lân', at: 200_000_000, a: '#c9b8ff', b: '#6b2fa0' },
  { name: 'Thiên Hậu', at: 1_000_000_000, a: '#a8e6ff', b: '#1a5fc8' },
  { name: 'Thần Thoại', at: 5_000_000_000, a: '#ffffff', b: '#ff2e63' },
]
export const levelOf = (pts: number) => LEVELS.filter((l) => pts >= l.at).length

export const FRAMES: Record<number, { name: string }> = Object.fromEntries(Object.entries(FRAME_NAME).map(([k, v]) => [k, { name: v }]))
export const BUBBLES = BUBBLE
export const ROOM_BG: Record<number, { name: string; bg: string; deco: string }> = {
  0: { name: 'Mặc định', bg: '', deco: '' },
  6: { name: 'Sân Đình', bg: 'radial-gradient(60% 30% at 50% 100%,#e0a42c44,#0000),linear-gradient(#6a0c18,#2a0408)', deco: '🏮 🏮 🏮' },
  8: { name: 'Cung Trăng', bg: 'radial-gradient(circle 44px at 82% 9%,#fff8d6,#f3d77a 80%,#0000 84%),linear-gradient(#0a1440,#1c0a3a 70%,#2a0a30)', deco: '✨ 🐇 ✨' },
  101: VIP1_BG,
  10: { name: 'Thiên Cung', bg: 'radial-gradient(80% 40% at 50% 105%,#ffd56a77,#0000),linear-gradient(#2a0a52,#6b2fa0 60%,#8d3fc8)', deco: '☁️ ⛩️ ☁️' },
}

/** Huy hiệu lục giác có số cấp. */
export function Badge({ lv, size = 18 }: { lv: number; size?: number }) {
  if (lv < 1) return null
  const l = LEVELS[lv - 1]
  return (
    <span title={`Quyến rũ cấp ${lv}: ${l.name}`} className={`charm-badge ${lv >= 8 ? 'charm-shine' : ''}`}
      style={{ width: size, height: size * 1.13, fontSize: size * .55, background: `linear-gradient(160deg, ${l.a}, ${l.b})` }}>{lv}</span>
  )
}

/** Viền avatar quanh một hình tròn (children), kích thước theo `size`. */
export function Framed({ frame, size, children }: { frame: number; size: number; children: ReactNode }) {
  const svg = frame ? frameSvg(frame) : ''
  if (!svg) return <>{children}</>
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      {children}
      <span className="pointer-events-none absolute inset-0" dangerouslySetInnerHTML={{ __html: svg }} />
    </span>
  )
}

/** Cấp và đồ đeo của nhiều người (Top, bạn bè), có bộ nhớ tạm 60 giây. */
const cache = new Map<string, { s: Style; t: number }>()
export function useStyles(uids: string[]) {
  const key = [...new Set(uids)].sort().join()
  const [, bump] = useState(0)
  useEffect(() => {
    const need = key ? key.split(',').filter((u) => { const c = cache.get(u); return !c || Date.now() - c.t > 60_000 }) : []
    if (!need.length) return
    void rpc<Record<string, Style>>('charm_of', { p_uids: need }).then((r) => { for (const u of need) cache.set(u, { s: r[u] ?? NO_STYLE, t: Date.now() }); bump((n) => n + 1) }).catch(() => undefined)
  }, [key])
  return (uid: string) => cache.get(uid)?.s ?? NO_STYLE
}

export const forgetStyle = (uid: string) => { cache.delete(uid) }
