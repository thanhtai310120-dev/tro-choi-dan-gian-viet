/** Hình các món quà (SVG vẽ tay, cùng phong cách Cung Đình). */
import { MonArt, DragonArt } from '../games/rounds/art'
import { GIFT, tierOf } from './gifts'
import { VIP_GIFT, VipArt } from './vip'

const RING = { 1: ['#f6e7c8', '#c9a66b'], 2: ['#eef4ff', '#8fb3e8'], 3: ['#fff2b8', '#e0a42c'], 4: ['#ffe0f4', '#c46bff'], 5: ['#d9fff1', '#20b486'], 6: ['#ffffff', '#ff4d6d'] } as const

export function ItemArt({ k, size = 56 }: { k: string | null; size?: number }) {
  if (k && VIP_GIFT[k]) return <VipArt k={k} size={size} />
  if (k === 'banh') return <MonArt k="bc" size={size} />
  if (k === 'phao') return <MonArt k="ph" size={size} />
  if (k === 'rong') return <span className="inline-grid place-items-center rounded-full bg-[radial-gradient(#fff2b8,#e0a42c)]" style={{ width: size, height: size }}><DragonArt size={size * 0.86} /></span>
  if (k === 'mai') return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <path d="M32 60c0-14 2-22 8-30" stroke="#6b3b1e" strokeWidth="3" fill="none" strokeLinecap="round" />
      {[[32, 22, 0], [18, 34, 1], [46, 36, 2]].map(([x, y, i]) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} rx="6.5" ry="10" cy="-8" fill="#ffcf2e" stroke="#e0a42c" strokeWidth="1" transform={`rotate(${r})`} />)}
          <circle r="4.2" fill="#e0662c" /><circle r="1.8" fill="#fff2b8" />
        </g>))}
    </svg>)
  if (k === 'lixi') return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <rect x="12" y="6" width="40" height="54" rx="6" fill="#d0162e" stroke="#8f0a1e" strokeWidth="2" />
      <path d="M12 14q20 16 40 0" fill="#b20f25" stroke="#8f0a1e" strokeWidth="2" />
      <circle cx="32" cy="34" r="10" fill="#f7d36b" stroke="#b8862f" strokeWidth="2" />
      <text x="32" y="38.5" textAnchor="middle" fontSize="12" fontWeight="900" fill="#8f0a1e" fontFamily="serif">福</text>
    </svg>)
  const g = k ? GIFT[k] : undefined
  if (g) {
    const [a, b] = RING[tierOf(g.price)]
    return (
      <span className="relative inline-grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: `radial-gradient(circle at 35% 30%, ${a}, ${b})`, boxShadow: `inset 0 -${size * .06}px 0 #0003, 0 0 0 ${Math.max(1, size * .035)}px ${b}` }} aria-hidden>
        <span style={{ fontSize: size * .58, lineHeight: 1, filter: 'drop-shadow(0 2px 1px #0005)' }}>{g.e}</span>
      </span>)
  }
  return <i className="coin inline-block" style={{ width: size, height: size }} />
}
