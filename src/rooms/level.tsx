/** Cấp phòng trò chuyện: điểm quyến rũ của mọi món quà tặng trong phòng cộng dồn. Cấp 1 từ 2 tỷ, mỗi cấp sau thêm 50 tỷ, tối đa cấp 10. */
const fmt = (n: number) => (n >= 1e9 ? `${(n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ` : Math.round(n).toLocaleString('vi-VN'))

export const ROOM_MAX = 10
export const roomNeed = (lv: number) => 2e9 + (lv - 1) * 50e9
export const roomLv = (p = 0) => (p < 2e9 ? 0 : Math.min(ROOM_MAX, 1 + Math.floor((p - 2e9) / 50e9)))
const C = [['#8a6a4a', '#d8b48a'], ['#5f8a3a', '#b8e07a'], ['#2a8a6a', '#7ee2c4'], ['#2a6ad0', '#8ec2ff'], ['#6a3ad0', '#c4a2ff'],
  ['#b02a8a', '#ff9ae0'], ['#c8102e', '#ff8a8a'], ['#d0701a', '#ffd08a'], ['#b8860b', '#fff2b8'], ['#ff2e63', '#ffd56a']]
export const ROOM_LV_NAME = ['Mới mở', 'Đồng', 'Bạc', 'Vàng', 'Bạch Kim', 'Kim Cương', 'Tinh Anh', 'Cao Thủ', 'Đại Gia', 'Huyền Thoại', 'Chí Tôn']

/** Huy hiệu cấp phòng: khiên đổi màu theo cấp, cấp càng cao càng nhiều sao. */
export function RoomBadge({ charm = 0, size = 22 }: { charm?: number; size?: number }) {
  const lv = roomLv(charm)
  if (!lv) return null
  const [a, b] = C[lv - 1], id = `rb${lv}`
  return (
    <svg width={size * 1.6} height={size} viewBox="0 0 48 30" className="inline-block shrink-0 align-middle" role="img" aria-label={`Phòng cấp ${lv}`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={b} /><stop offset="1" stopColor={a} /></linearGradient></defs>
      <rect x="1" y="3" width="46" height="24" rx="12" fill={`url(#${id})`} stroke={lv >= 8 ? '#fff2b8' : '#0006'} strokeWidth={lv >= 8 ? 2 : 1} />
      {lv >= 9 && <path d="M14 3l3-4 3 3 4-4 4 4 3-3 3 4Z" fill="#ffd56a" stroke="#8a5a06" strokeWidth=".6" />}
      <text x="24" y="20.5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff" stroke="#0007" strokeWidth=".6" paintOrder="stroke">Lv {lv}</text>
    </svg>
  )
}

/** Thanh tiến độ lên cấp phòng kế tiếp. */
export function RoomProgress({ charm = 0 }: { charm?: number }) {
  const lv = roomLv(charm), next = lv >= ROOM_MAX ? null : roomNeed(lv + 1), from = lv ? roomNeed(lv) : 0
  const pct = next ? Math.max(2, Math.min(100, ((charm - from) / (next - from)) * 100)) : 100
  return (
    <div className="text-[11px] font-bold text-muted">
      <div className="flex justify-between"><span>Phòng cấp {lv} · {ROOM_LV_NAME[lv]}</span><span className="tabular-nums">{next ? `${fmt(charm)} / ${fmt(next)}` : 'Cấp tối đa'}</span></div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-[#2a0308]"><div className="h-full rounded bg-[linear-gradient(90deg,#fff2b8,#e0a42c)]" style={{ width: `${pct}%` }} /></div>
    </div>
  )
}
