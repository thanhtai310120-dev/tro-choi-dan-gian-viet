/**
 * Điểm quyến rũ: người nhận quà được 20% giá quà (tự tặng cũng tính). Lên cấp theo mốc, mở huy hiệu,
 * viền avatar, khung chat và nền phòng. Đồ đeo là "cấp mở khoá" của món (0 là mặc định).
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { rpc } from '../online/backend'

export interface Style { pts: number; lv: number; frame: number; bubble: number; bg: number }
export const NO_STYLE: Style = { pts: 0, lv: 0, frame: 0, bubble: 0, bg: 0 }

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

export const FRAMES: Record<number, { name: string; g: string; top: string; side: string; spin?: boolean }> = {
  0: { name: 'Mặc định', g: '', top: '', side: '' },
  4: { name: 'Ngọc Bích', g: 'conic-gradient(#8ef0d0,#118a6a,#8ef0d0)', top: '🍃', side: '🍃' },
  6: { name: 'Kim Long', g: 'conic-gradient(#fff1a8,#c8901a,#fff1a8,#c8901a,#fff1a8)', top: '🐉', side: '✨' },
  8: { name: 'Kỳ Lân', g: 'conic-gradient(#c9b8ff,#6b2fa0,#ff9ad5,#6b2fa0,#c9b8ff)', top: '🦄', side: '⭐', spin: true },
  10: { name: 'Thần Thoại', g: 'conic-gradient(#ff2e63,#ffd56a,#7ee2a8,#6fb6ff,#d78bff,#ff2e63)', top: '👑', side: '🔥', spin: true },
}
export const BUBBLES: Record<number, { name: string; style: CSSProperties; icon: string }> = {
  0: { name: 'Mặc định', style: { background: '#0004' }, icon: '' },
  2: { name: 'Hoa Đào', style: { background: 'linear-gradient(90deg,#ffb3c733,#0006)', boxShadow: 'inset 0 0 0 1.5px #ffb3c7' }, icon: '🌸' },
  5: { name: 'Hổ Phách', style: { background: 'linear-gradient(90deg,#b4560f66,#0006)', boxShadow: 'inset 0 0 0 1.5px #ffc27a' }, icon: '🔶' },
  7: { name: 'Phượng Hoàng', style: { background: 'linear-gradient(90deg,#c8102e88,#4e0912aa)', boxShadow: 'inset 0 0 0 2px #ff9a8a, 0 0 12px #ff4d6d66' }, icon: '🔥' },
  9: { name: 'Thiên Hậu', style: { background: 'linear-gradient(90deg,#1a5fc8aa,#3a0610cc)', boxShadow: 'inset 0 0 0 2px #a8e6ff, 0 0 16px #6fb6ff88' }, icon: '💎' },
}
export const ROOM_BG: Record<number, { name: string; bg: string; deco: string }> = {
  0: { name: 'Mặc định', bg: '', deco: '' },
  6: { name: 'Sân Đình', bg: 'radial-gradient(60% 30% at 50% 100%,#e0a42c44,#0000),linear-gradient(#6a0c18,#2a0408)', deco: '🏮 🏮 🏮' },
  8: { name: 'Cung Trăng', bg: 'radial-gradient(circle 44px at 82% 9%,#fff8d6,#f3d77a 80%,#0000 84%),linear-gradient(#0a1440,#1c0a3a 70%,#2a0a30)', deco: '✨ 🐇 ✨' },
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
  const f = FRAMES[frame]
  if (!f || !frame) return <>{children}</>
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <span className={`charm-ring ${f.spin ? 'charm-spin' : ''}`} style={{ background: f.g, padding: Math.max(3, size * .07) }} aria-hidden />
      {children}
      <span className="pointer-events-none absolute left-1/2 -translate-x-1/2" style={{ top: -size * .14, fontSize: size * .26 }} aria-hidden>{f.top}</span>
      <span className="pointer-events-none absolute" style={{ right: -size * .04, bottom: -size * .04, fontSize: size * .2 }} aria-hidden>{f.side}</span>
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
