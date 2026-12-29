/**
 * Điểm quyến rũ: người nhận quà được 20% giá quà (tự tặng cũng tính). Lên cấp theo mốc, mở huy hiệu,
 * viền avatar, khung chat và nền phòng. Đồ đeo là "cấp mở khoá" của món (0 là mặc định).
 */
import { useEffect, useState, type ReactNode } from 'react'
import { rpc } from '../online/backend'
import { BUBBLE, FRAME_NAME, VIP1_BG, VIP_BG, frameSvg } from './vip'
import { pt } from '../lib/econ'

export interface Perk { kind: 'frame' | 'bubble'; code: number; until: string }
export interface Style { pts: number; lv: number; vip?: number; frame: number; bubble: number; bg: number; perks?: Perk[] }
export const NO_STYLE: Style = { pts: 0, lv: 0, vip: 0, frame: 0, bubble: 0, bg: 0 }
/** Món đã mở chưa: mã < 100 theo cấp quyến rũ, mã 100 + n theo VIP n. */
/** Đồ quyến rũ (mã 2–10) mở ở cấp mã × 10 − 9. */
export const charmNeed = (code: number) => code * 10 - 9
export const perkUntil = (code: number, st: Style) => st.perks?.find((p) => p.code === code && new Date(p.until).getTime() > Date.now())?.until
export const unlocked = (code: number, st: Style) => code === 0 || (code >= 900 ? !!perkUntil(code, st) : code >= 100 ? (st.vip ?? 0) >= code - 100 : st.lv >= charmNeed(code))
export const needText = (code: number) => (code >= 900 ? 'Gói tân thủ' : code >= 100 ? `VIP ${code - 100}` : `Cấp ${charmNeed(code)}`)

/** 200 cấp: cấp 1 từ 200 triệu điểm; tới cấp 100 (200.000 tỷ) mỗi cấp hơn khoảng 23%, từ cấp 101 hơn khoảng 3,3%, cấp 200 là 5.000.000 tỷ. 40 bậc, mỗi bậc 5 cấp (I–V). */
const AT = [200000000, 250000000, 300000000, 370000000, 460000000, 570000000, 700000000, 870000000, 1100000000, 1300000000, 1600000000, 2000000000, 2500000000, 3000000000, 3700000000, 4600000000, 5700000000, 7000000000, 8700000000, 11000000000, 13000000000, 16000000000, 20000000000, 25000000000, 30000000000, 37000000000, 46000000000, 57000000000, 70000000000, 87000000000, 110000000000, 130000000000, 160000000000, 200000000000, 250000000000, 300000000000, 370000000000, 460000000000, 570000000000, 700000000000, 870000000000, 1100000000000, 1300000000000, 1600000000000, 2000000000000, 2500000000000, 3000000000000, 3700000000000, 4600000000000, 5700000000000, 7000000000000, 8700000000000, 11000000000000, 13000000000000, 16000000000000, 20000000000000, 25000000000000, 30000000000000, 37000000000000, 46000000000000, 57000000000000, 70000000000000, 87000000000000, 110000000000000, 130000000000000, 160000000000000, 200000000000000, 250000000000000, 300000000000000, 370000000000000, 460000000000000, 570000000000000, 700000000000000, 870000000000000, 1100000000000000, 1300000000000000, 1600000000000000, 2000000000000000, 2500000000000000, 3000000000000000, 3700000000000000, 4600000000000000, 5700000000000000, 7000000000000000, 8700000000000000, 11000000000000000, 13000000000000000, 16000000000000000, 20000000000000000, 25000000000000000, 30000000000000000, 37000000000000000, 46000000000000000, 57000000000000000, 70000000000000000, 87000000000000000, 110000000000000000, 130000000000000000, 160000000000000000, 200000000000000000, 207000000000000000, 213000000000000000, 220000000000000000, 227000000000000000, 235000000000000000, 243000000000000000, 251000000000000000, 259000000000000000, 267000000000000000, 276000000000000000, 285000000000000000, 294000000000000000, 304000000000000000, 314000000000000000, 324000000000000000, 335000000000000000, 346000000000000000, 357000000000000000, 369000000000000000, 381000000000000000, 393000000000000000, 406000000000000000, 419000000000000000, 433000000000000000, 447000000000000000, 462000000000000000, 477000000000000000, 493000000000000000, 509000000000000000, 525000000000000000, 542000000000000000, 560000000000000000, 579000000000000000, 597000000000000000, 617000000000000000, 637000000000000000, 658000000000000000, 680000000000000000, 702000000000000000, 725000000000000000, 748000000000000000, 773000000000000000, 798000000000000000, 824000000000000000, 851000000000000000, 879000000000000000, 908000000000000000, 938000000000000000, 968000000000000000, 1000000000000000000, 1030000000000000000, 1070000000000000000, 1100000000000000000, 1140000000000000000, 1170000000000000000, 1210000000000000000, 1250000000000000000, 1290000000000000000, 1340000000000000000, 1380000000000000000, 1420000000000000000, 1470000000000000000, 1520000000000000000, 1570000000000000000, 1620000000000000000, 1670000000000000000, 1730000000000000000, 1780000000000000000, 1840000000000000000, 1900000000000000000, 1970000000000000000, 2030000000000000000, 2100000000000000000, 2170000000000000000, 2240000000000000000, 2310000000000000000, 2380000000000000000, 2460000000000000000, 2540000000000000000, 2630000000000000000, 2710000000000000000, 2800000000000000000, 2890000000000000000, 2990000000000000000, 3090000000000000000, 3190000000000000000, 3290000000000000000, 3400000000000000000, 3510000000000000000, 3620000000000000000, 3740000000000000000, 3860000000000000000, 3990000000000000000, 4120000000000000000, 4260000000000000000, 4400000000000000000, 4540000000000000000, 4690000000000000000, 4840000000000000000, 5000000000000000000].map(pt)
export const TIERS = [
  { name: 'Mầm Xuân', a: '#d9f2c4', b: '#4e8a3a', c: '#2a5a1a' }, { name: 'Hoa Đào', a: '#ffe0ea', b: '#e0668f', c: '#8a1f45' },
  { name: 'Hoa Mai', a: '#fff4c2', b: '#e0a42c', c: '#7a4a06' }, { name: 'Ngọc Bích', a: '#d6fff0', b: '#18a07a', c: '#06473a' },
  { name: 'Hổ Phách', a: '#ffe2b8', b: '#d0661c', c: '#5a2404' }, { name: 'Kim Long', a: '#fff7cf', b: '#e8b032', c: '#6e3f06' },
  { name: 'Phượng Hoàng', a: '#ffd6c8', b: '#e8322e', c: '#5a0410' }, { name: 'Kỳ Lân', a: '#ece2ff', b: '#8b4fe0', c: '#2a0a5a' },
  { name: 'Thiên Hậu', a: '#e0f6ff', b: '#2a7fe0', c: '#06204a' }, { name: 'Thần Thoại', a: '#ffffff', b: '#ff2e63', c: '#2a0430' },
  { name: 'Tinh Tú', a: '#e6ecff', b: '#4a5cff', c: '#0a0a3a' }, { name: 'Nhật Nguyệt', a: '#fff3d6', b: '#ff9a3c', c: '#3a1a06' },
  { name: 'Băng Ngọc', a: '#f0fbff', b: '#5fc8f0', c: '#063a5a' }, { name: 'Hỏa Phụng', a: '#ffe6cc', b: '#ff4d00', c: '#4a0a00' },
  { name: 'Lôi Thần', a: '#f2e6ff', b: '#9b4dff', c: '#1a0640' }, { name: 'Cửu Thiên', a: '#fffbe8', b: '#f0c040', c: '#5a4006' },
  { name: 'Vạn Thọ', a: '#ffe8f0', b: '#d6246e', c: '#40061e' }, { name: 'Hỗn Nguyên', a: '#e8fff4', b: '#00b48a', c: '#002a1e' },
  { name: 'Thái Cực', a: '#ffffff', b: '#30343c', c: '#000000' }, { name: 'Vô Cực Chí Tôn', a: '#ffffff', b: '#ff2e63', c: '#14031f' },
  { name: 'Thanh Thiên', a: '#e8f6ff', b: '#3aa8ff', c: '#0a3a7a' }, { name: 'Hồng Liên', a: '#ffe6ee', b: '#ff4f8a', c: '#5a0420' },
  { name: 'Lục Ngọc', a: '#e6fff0', b: '#18c070', c: '#04402a' }, { name: 'Tử Vi', a: '#f2e6ff', b: '#9b4dff', c: '#2a0a52' },
  { name: 'Kim Ô', a: '#fff7cf', b: '#ffb000', c: '#6e3f06' }, { name: 'Bạch Hạc', a: '#ffffff', b: '#b8c6dc', c: '#3a4660' },
  { name: 'Huyết Long', a: '#ffe0e0', b: '#c8102e', c: '#2a0006' }, { name: 'Thiên Sứ', a: '#ffffff', b: '#ffe9a8', c: '#8a6a20' },
  { name: 'Tinh Không', a: '#e6ecff', b: '#5a4dff', c: '#05021a' }, { name: 'Vĩnh Hằng', a: '#ffffff', b: '#ffd56a', c: '#2a0a3a' },
  { name: 'Thần Phong', a: '#e6fffb', b: '#22c3b0', c: '#033a34' }, { name: 'Hải Vương', a: '#e0f4ff', b: '#1f6fd6', c: '#031a40' },
  { name: 'Sơn Thần', a: '#f3ecdf', b: '#9a7a4a', c: '#2e2010' }, { name: 'Lôi Vương', a: '#f7f2ff', b: '#7a5cff', c: '#140636' },
  { name: 'Hỏa Thần', a: '#fff0d6', b: '#ff5a1f', c: '#4a0a00' }, { name: 'Băng Hậu', a: '#f2fdff', b: '#7fd6ff', c: '#0a3048' },
  { name: 'Nguyệt Thần', a: '#f5f7ff', b: '#aab4e6', c: '#1a1e40' }, { name: 'Nhật Thần', a: '#fffbe0', b: '#ffc21a', c: '#5a3000' },
  { name: 'Thiên Đế', a: '#ffffff', b: '#e0a42c', c: '#3a0a12' }, { name: 'Chí Tôn Vĩnh Hằng', a: '#ffffff', b: '#ff2e63', c: '#05020d' },
]
const ROMAN = ['I', 'II', 'III', 'IV', 'V']
export const LEVELS = AT.map((at, i) => ({ at, name: `${TIERS[Math.floor(i / 5)].name} ${ROMAN[i % 5]}`, a: TIERS[Math.floor(i / 5)].a, b: TIERS[Math.floor(i / 5)].b }))
export const levelOf = (pts: number) => LEVELS.filter((l) => pts >= l.at).length

export const FRAMES: Record<number, { name: string }> = Object.fromEntries(Object.entries(FRAME_NAME).map(([k, v]) => [k, { name: v }]))
export const BUBBLES = BUBBLE
export const ROOM_BG: Record<number, { name: string; bg: string; deco: string }> = {
  0: { name: 'Mặc định', bg: '', deco: '' },
  6: { name: 'Sân Đình', bg: 'radial-gradient(60% 30% at 50% 100%,#e0a42c44,#0000),linear-gradient(#6a0c18,#2a0408)', deco: '🏮 🏮 🏮' },
  8: { name: 'Cung Trăng', bg: 'radial-gradient(circle 44px at 82% 9%,#fff8d6,#f3d77a 80%,#0000 84%),linear-gradient(#0a1440,#1c0a3a 70%,#2a0a30)', deco: '✨ 🐇 ✨' },
  101: VIP1_BG,
  ...VIP_BG,
  10: { name: 'Thiên Cung', bg: 'radial-gradient(80% 40% at 50% 105%,#ffd56a77,#0000),linear-gradient(#2a0a52,#6b2fa0 60%,#8d3fc8)', deco: '☁️ ⛩️ ☁️' },
}

/** Huy hiệu quyến rũ: mỗi bậc một hình riêng, càng cao càng nhiều hoạ tiết (ngọc, cánh, vương miện, hào quang); số chấm ngọc là cấp trong bậc. */
const BADGE_SHAPE = [
  'M20 3 35 11v20L20 43 5 31V11Z', // lục giác
  'M20 3 36 9v14c0 11-7 18-16 22C11 41 4 34 4 23V9Z', // khiên
  'M20 2l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1Z', // sao
  'M13 3h14l10 10v14L27 37H13L3 27V13Z', // bát giác
  'M20 1 38 22 20 45 2 22Z', // thoi
  'M20 2c8 5 16 6 16 6v15c0 12-9 19-16 22C13 42 4 35 4 23V8s8-1 16-6Z', // huy hiệu cong
  'M20 1l4 7 8-3-1 8 8 3-6 6 4 7-8 1-1 8-8-4-8 4-1-8-8-1 4-7-6-6 8-3-1-8 8 3Z', // mặt trời
  'M20 2c6 6 15 6 15 14 0 6-4 9-4 15 0 8-6 13-11 13S9 39 9 31c0-6-4-9-4-15C5 8 14 8 20 2Z', // ngọc lân
  'M20 1l6 6h8v8l6 6-6 6v8h-8l-6 6-6-6H6v-8l-6-6 6-6V7h8Z', // pháp ấn
  'M20 0l4 6 7-2 1 7 7 2-3 6 5 5-6 3 1 7-7 0-2 7-7-3-7 3-2-7-7 0 1-7-6-3 5-5-3-6 7-2 1-7 7 2Z', // tinh tú
]
export function Badge({ lv, size = 18 }: { lv: number; size?: number }) {
  if (lv < 1) return null
  const i = Math.min(200, lv) - 1, t = Math.floor(i / 5), sub = i % 5, T = TIERS[t], id = `cb${lv}`, hi = t >= 10, top = t >= 20, rb = t % 10 === 9
  const pips = Array.from({ length: sub + 1 }, (_, k) => 20 + (k - sub / 2) * 5.2)
  return (
    <svg width={size} height={size * 1.15} viewBox={top ? "-10 -12 60 68" : "-6 -8 52 60"} className={`inline-block shrink-0 align-[-0.25em] ${t >= 7 ? 'charm-shine' : ''}`} role="img" aria-label={`Quyến rũ cấp ${lv}: ${LEVELS[i].name}`}>
      <title>{`Quyến rũ cấp ${lv}: ${LEVELS[i].name}`}</title>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={T.a} /><stop offset=".55" stopColor={T.b} /><stop offset="1" stopColor={T.c} /></linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff7cf" /><stop offset=".5" stopColor="#e0a42c" /><stop offset="1" stopColor="#7a4a06" /></linearGradient>
        {rb && <linearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff2e63" /><stop offset=".25" stopColor="#ffd56a" /><stop offset=".5" stopColor="#7ee2a8" /><stop offset=".75" stopColor="#6fb6ff" /><stop offset="1" stopColor="#d78bff" /></linearGradient>}
      </defs>
      {top && <path d={BADGE_SHAPE[(t + 7) % 10]} fill="none" stroke={rb ? `url(#${id}h)` : T.b} strokeWidth="2" transform="translate(20 22) scale(1.5) translate(-20 -22)" opacity=".75" />}
      {top && Array.from({ length: 8 }, (_, k) => { const a = (k * 45 - 90) * Math.PI / 180; return <circle key={`g${k}`} cx={20 + Math.cos(a) * 27} cy={22 + Math.sin(a) * 27} r="2.2" fill={k % 2 ? T.a : T.b} stroke="#fff" strokeWidth=".6" /> })}
      {hi && <path d={BADGE_SHAPE[(t + 3) % 10]} fill={T.c} stroke={rb ? `url(#${id}h)` : T.a} strokeWidth="1.6" transform="translate(20 22) scale(1.3) translate(-20 -22)" opacity=".85" />}
      {(t % 10) >= 8 && <circle cx="20" cy="22" r="25" fill="none" stroke={rb ? `url(#${id}h)` : T.b} strokeWidth="2.4" strokeDasharray="3 3" opacity=".9" className="charm-spin" style={{ transformOrigin: '20px 22px' }} />}
      {((t % 10) >= 5 || hi) && [0, 1].map((m) => <path key={m} d="M4 18c-6-2-9 3-10 8 4-1 6 0 8 2-3 1-4 3-4 6 4-2 7-2 9 0" fill={T.a} stroke={T.c} strokeWidth=".8" transform={m ? 'translate(40 0) scale(-1 1)' : undefined} />)}
      <path d={BADGE_SHAPE[t % 10]} fill={`url(#${id}g)`} stroke={t >= 2 ? `url(#${id}r)` : T.c} strokeWidth={t >= 2 ? 2.6 : 1.8} strokeLinejoin="round" />
      <path d={BADGE_SHAPE[t % 10]} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth=".8" transform="translate(20 22) scale(.8) translate(-20 -22)" />
      {(t >= 3) && <circle cx="20" cy="8" r="2.6" fill={T.a} stroke="#fff" strokeWidth=".8" />}
      {((t % 10) >= 7 || hi) && <path d="M12 -5l3 4 5-6 5 6 3-4-1 7H13Z" fill="#ffd56a" stroke="#7a4a06" strokeWidth=".6" />}
      <text x="20" y="27" textAnchor="middle" fontSize={lv >= 100 ? 10.5 : lv >= 10 ? 13 : 15} fontWeight="900" fontFamily="Georgia,serif" fill="#fff" stroke={T.c} strokeWidth="2" paintOrder="stroke">{lv}</text>
      {pips.map((x, k) => <circle key={k} cx={x} cy="37" r="1.9" fill={t >= 6 ? '#fff2b8' : T.a} stroke={T.c} strokeWidth=".6" />)}
    </svg>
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
