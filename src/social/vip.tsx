/**
 * VIP 1–20: giá, quyền lợi, quà độc quyền (mỗi món một huy chương vẽ riêng), viền avatar và khung chat
 * (mỗi mã một kiểu vẽ riêng, kể cả đồ của điểm quyến rũ). Mã đồ < 100 mở theo cấp quyến rũ, 100 + n mở khi có VIP n.
 */
import type { CSSProperties } from 'react'

export const vipPrice = (n: number) => (n === 1 ? 1e9 : 5e9 * (n - 1))
export const VIP_NAME: Record<number, string> = {
  1: 'Đồng Hành', 2: 'Lưu Ly', 3: 'Hoàng Bào', 4: 'Kim Bài', 5: 'Thất Tinh', 6: 'Ngự Giá', 7: 'Khải Hoàn', 8: 'Bảo Tháp', 9: 'Bồng Lai',
  10: 'Hoàng Kim', 11: 'Bạch Ngọc', 12: 'Hồng Liên', 13: 'Thanh Long', 14: 'Bạch Hổ', 15: 'Chu Tước', 16: 'Huyền Vũ', 17: 'Lân Ngọc', 18: 'Kim Phụng', 19: 'Cửu Long', 20: 'Chí Tôn',
}

/** Quà độc quyền VIP: tên, chữ/biểu tượng giữa huy chương, hình khung, ba màu, hoạ tiết quanh. */
export interface VipGift { n: number; k: string; name: string; price: number; glyph: string; shape: string; c: [string, string, string]; orn: string }
export const VIP_GIFTS: VipGift[] = [
  { n: 4, k: 'vip4', name: 'Ấn Tín Kim Bài', price: 1e8, glyph: '印', shape: 'plaque', c: ['#fff1a8', '#d39a12', '#8a0f1f'], orn: 'laurel' },
  { n: 5, k: 'vip5', name: 'Bảo Hạp Thất Tinh', price: 2e9, glyph: '🎁', shape: 'octagon', c: ['#e6dcff', '#6b4fd8', '#22125a'], orn: 'stars7' },
  { n: 6, k: 'vip6', name: 'Ngự Giá Long Xa', price: 5e9, glyph: '🛞', shape: 'shield', c: ['#ffe2b0', '#c8102e', '#4e0912'], orn: 'banners' },
  { n: 7, k: 'vip7', name: 'Thiên Môn Khải Hoàn', price: 1e10, glyph: '🌅', shape: 'arch', c: ['#fff6d6', '#ff8a3c', '#5a1a0a'], orn: 'clouds' },
  { n: 8, k: 'vip8', name: 'Bảo Tháp Lưu Ly', price: 2e10, glyph: '🔮', shape: 'tower', c: ['#d6f4ff', '#2a8fe0', '#0a2a5a'], orn: 'rays' },
  { n: 9, k: 'vip9', name: 'Ngọc Sơn Bồng Lai', price: 3e10, glyph: '🏔️', shape: 'mountain', c: ['#e6fff4', '#20b486', '#063a2a'], orn: 'waves' },
  { n: 10, k: 'vip10', name: 'Kim Long Bảo Tọa', price: 4e10, glyph: '🏆', shape: 'star8', c: ['#fff7cf', '#e0a42c', '#6e3f06'], orn: 'coins' },
  { n: 11, k: 'vip11', name: 'Ngọc Tỷ Truyền Quốc', price: 5.5e10, glyph: '璽', shape: 'seal', c: ['#f2fff9', '#7fd1b3', '#1d5a46'], orn: 'tassel' },
  { n: 12, k: 'vip12', name: 'Liên Hoa Bảo Đài', price: 7e10, glyph: '☸️', shape: 'lotus', c: ['#fff0f7', '#e8579a', '#5a0a32'], orn: 'petals' },
  { n: 13, k: 'vip13', name: 'Thanh Long Giáng Thế', price: 8.5e10, glyph: '龍', shape: 'diamond', c: ['#d9f6ff', '#1a5fc8', '#061a40'], orn: 'lightning' },
  { n: 14, k: 'vip14', name: 'Bạch Hổ Hộ Pháp', price: 1e11, glyph: '虎', shape: 'hex', c: ['#ffffff', '#9aa4b8', '#1a1d26'], orn: 'stripes' },
  { n: 15, k: 'vip15', name: 'Chu Tước Thiêng Hỏa', price: 1.15e11, glyph: '雀', shape: 'flame', c: ['#ffe9a8', '#ff3c1e', '#5a0800'], orn: 'flames' },
  { n: 16, k: 'vip16', name: 'Huyền Vũ Trấn Hải', price: 1.3e11, glyph: '龜', shape: 'shell', c: ['#d6fff6', '#2a9d8a', '#0d0a1f'], orn: 'tide' },
  { n: 17, k: 'vip17', name: 'Lân Ngọc Cát Tường', price: 1.45e11, glyph: '麟', shape: 'crystal', c: ['#f0e6ff', '#9b5cff', '#2a0a52'], orn: 'shards' },
  { n: 18, k: 'vip18', name: 'Kim Phụng Triều Dương', price: 1.6e11, glyph: '鳳', shape: 'circle', c: ['#fff2b8', '#ff6a3c', '#6e0a1a'], orn: 'wings' },
  { n: 19, k: 'vip19', name: 'Cửu Long Tranh Châu', price: 1.8e11, glyph: '珠', shape: 'sun12', c: ['#fff7cf', '#ffd56a', '#2a0a3a'], orn: 'orbs9' },
  { n: 20, k: 'vip20', name: 'Vạn Thọ Chí Tôn', price: 2e11, glyph: '壽', shape: 'crest', c: ['#ffffff', '#ff2e63', '#1d0330'], orn: 'crown' },
]
export const VIP_GIFT = Object.fromEntries(VIP_GIFTS.map((g) => [g.k, g])) as Record<string, VipGift>

const pts = (n: number, r: number, cx: number, cy: number, rot = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [cx + Math.cos(rot + i * 2 * Math.PI / n) * r, cy + Math.sin(rot + i * 2 * Math.PI / n) * r])
const poly = (p: number[][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + 'Z'
const star = (n: number, r1: number, r2: number) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r2 : r1; return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r] }))
const SHAPE: Record<string, string> = {
  plaque: 'M22 18h56a6 6 0 0 1 6 6v52a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6V24a6 6 0 0 1 6-6Z',
  octagon: poly(pts(8, 36, 50, 50, -Math.PI / 8)),
  shield: 'M50 12 82 22v26c0 20-14 34-32 42C32 82 18 68 18 48V22Z',
  arch: 'M18 86V44a32 32 0 0 1 64 0v42Z',
  tower: 'M50 8 66 26v54l8 8H26l8-8V26Z',
  mountain: 'M12 82 38 30l10 14 12-24 28 62Z',
  star8: star(8, 40, 28),
  seal: 'M20 20h60v60H20Z',
  lotus: Array.from({ length: 8 }, (_, i) => { const a = i * 45; return `M50 50 C${50 + 30 * Math.cos((a - 25) * Math.PI / 180)} ${50 + 30 * Math.sin((a - 25) * Math.PI / 180)} ${50 + 40 * Math.cos(a * Math.PI / 180)} ${50 + 40 * Math.sin(a * Math.PI / 180)} ${50 + 40 * Math.cos(a * Math.PI / 180)} ${50 + 40 * Math.sin(a * Math.PI / 180)} C${50 + 40 * Math.cos(a * Math.PI / 180)} ${50 + 40 * Math.sin(a * Math.PI / 180)} ${50 + 30 * Math.cos((a + 25) * Math.PI / 180)} ${50 + 30 * Math.sin((a + 25) * Math.PI / 180)} 50 50Z` }).join(''),
  diamond: 'M50 8 86 50 50 92 14 50Z',
  hex: poly(pts(6, 38, 50, 50, 0)),
  flame: 'M50 6c10 18 30 26 30 50a30 30 0 0 1-60 0c0-14 8-20 12-30 4 8 8 10 10 10-2-12 2-22 8-30Z',
  shell: 'M50 10c26 0 40 18 40 40S76 90 50 90 10 72 10 50s14-40 40-40Z',
  crystal: 'M50 6 70 30 64 88H36L30 30Z',
  circle: 'M50 12a38 38 0 1 1 0 76a38 38 0 1 1 0-76Z',
  sun12: star(12, 40, 32),
  crest: 'M50 6 60 20 78 14 76 34 90 46 76 58 78 80 58 76 50 94 42 76 22 80 24 58 10 46 24 34 22 14 40 20Z',
}
const ORN = (o: string, c: [string, string, string]) => {
  const g = c[1], l = c[0]
  switch (o) {
    case 'laurel': return [0, 1].map((s) => `<g transform="translate(${s ? 100 : 0} 0) scale(${s ? -1 : 1} 1)">${Array.from({ length: 6 }, (_, i) => `<ellipse cx="${12 + i * 1.5}" cy="${30 + i * 9}" rx="3.2" ry="7" fill="${g}" transform="rotate(${-30 + i * 8} ${12 + i * 1.5} ${30 + i * 9})"/>`).join('')}</g>`).join('')
    case 'stars7': return pts(7, 47, 50, 50).map(([x, y]) => `<path d="M${x} ${y - 5}l1.6 3.4 3.6.4-2.7 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.7-2.5 3.6-.4Z" fill="${l}"/>`).join('')
    case 'banners': return [18, 82].map((x) => `<path d="M${x} 8v26l6-5 6 5V8Z" fill="#c8102e" stroke="${l}" stroke-width="1" transform="translate(${x > 50 ? -6 : -6} 0)"/>`).join('')
    case 'clouds': return [[14, 78], [86, 78], [50, 6]].map(([x, y]) => `<g fill="#fff" opacity=".9"><circle cx="${x}" cy="${y}" r="6"/><circle cx="${x - 6}" cy="${y + 2}" r="4.5"/><circle cx="${x + 6}" cy="${y + 2}" r="4.5"/></g>`).join('')
    case 'rays': return Array.from({ length: 16 }, (_, i) => `<path d="M50 50 L${50 + 49 * Math.cos(i * Math.PI / 8 - .06)} ${50 + 49 * Math.sin(i * Math.PI / 8 - .06)} L${50 + 49 * Math.cos(i * Math.PI / 8 + .06)} ${50 + 49 * Math.sin(i * Math.PI / 8 + .06)}Z" fill="${l}" opacity=".5"/>`).join('')
    case 'waves': return `<path d="M4 88q8-6 16 0t16 0 16 0 16 0 16 0 12 0" fill="none" stroke="${l}" stroke-width="3"/><path d="M4 94q8-6 16 0t16 0 16 0 16 0 16 0 12 0" fill="none" stroke="${g}" stroke-width="3"/>`
    case 'coins': return pts(10, 46, 50, 50).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2" fill="#e0a42c" stroke="#fff2b8" stroke-width="1"/>`).join('')
    case 'tassel': return `<path d="M50 80v8" stroke="#c8102e" stroke-width="2"/><path d="M45 88h10l-2 10h-6Z" fill="#c8102e"/><circle cx="50" cy="86" r="3" fill="${l}"/>`
    case 'petals': return pts(12, 46, 50, 50).map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="5" fill="#ffb3d1" transform="rotate(${i * 30} ${x} ${y})"/>`).join('')
    case 'lightning': return [[10, 20], [86, 70]].map(([x, y]) => `<path d="M${x} ${y}l6-10-2 8h5l-7 12 2-8Z" fill="#a8e6ff" stroke="#fff" stroke-width=".6"/>`).join('')
    case 'stripes': return pts(14, 46, 50, 50).map(([x, y], i) => `<rect x="${x - 1.2}" y="${y - 5}" width="2.4" height="10" fill="#1a1d26" transform="rotate(${i * 360 / 14} ${x} ${y})"/>`).join('')
    case 'flames': return pts(9, 44, 50, 52).map(([x, y], i) => `<path d="M${x} ${y - 7}c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7Z" fill="${i % 2 ? '#ffd56a' : '#ff6a00'}"/>`).join('')
    case 'tide': return `<path d="M6 80c10-8 20 8 30 0s20 8 30 0 20 8 28 0" fill="none" stroke="#5fd0c0" stroke-width="3"/>` + pts(6, 30, 50, 50, 0).map(([x, y]) => `<path d="M${x} ${y}l4 2v4l-4 2-4-2v-4Z" fill="none" stroke="${l}" stroke-width=".8" opacity=".7"/>`).join('')
    case 'shards': return pts(8, 46, 50, 50).map(([x, y], i) => `<path d="M${x} ${y - 6}l3 6-3 6-3-6Z" fill="${i % 2 ? '#e6d6ff' : '#b48cff'}"/>`).join('')
    case 'wings': return [0, 1].map((s) => `<g transform="translate(${s ? 100 : 0} 0) scale(${s ? -1 : 1} 1)">${Array.from({ length: 5 }, (_, i) => `<ellipse cx="${16 - i}" cy="${28 + i * 8}" rx="12" ry="3.4" fill="${i % 2 ? '#ffd56a' : '#ff8a5c'}" transform="rotate(${-20 + i * 10} ${16 - i} ${28 + i * 8})"/>`).join('')}</g>`).join('')
    case 'orbs9': return pts(9, 46, 50, 50).map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4" fill="${['#ff4d6d', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff', '#fff', '#ff9a3c', '#5fe0d0', '#ff9ad5'][i]}" stroke="#fff8" stroke-width=".8"/>`).join('')
    case 'crown': return `<path d="M32 14l6 8 6-12 6 12 6-12 6 12 6-8-3 14H35Z" fill="#ffd56a" stroke="#fff" stroke-width="1"/><circle cx="50" cy="12" r="2.4" fill="#ff2e63"/>` + Array.from({ length: 24 }, (_, i) => `<path d="M50 50L${50 + 50 * Math.cos(i * Math.PI / 12)} ${50 + 50 * Math.sin(i * Math.PI / 12)}" stroke="${['#ff2e63', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff'][i % 5]}" stroke-width="1.2" opacity=".55"/>`).join('')
    default: return ''
  }
}
/** Huy chương quà VIP dạng SVG (chuỗi, dùng cả trong hiệu ứng). */
export function vipSvg(k: string, size = 64) {
  const g = VIP_GIFT[k]; if (!g) return ''
  const [l, m, d] = g.c, id = `v${g.n}`, cjk = /[\u4e00-\u9fff]/.test(g.glyph)
  const back = ['rays', 'crown', 'coins', 'orbs9', 'stripes', 'petals', 'stars7', 'flames', 'shards'].includes(g.orn)
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><radialGradient id="${id}a" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${m}" stop-opacity=".75"/><stop offset="1" stop-color="${m}" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${l}"/><stop offset=".55" stop-color="${m}"/><stop offset="1" stop-color="${d}"/></linearGradient>
<linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7cf"/><stop offset=".5" stop-color="#e0a42c"/><stop offset="1" stop-color="#8a5a10"/></linearGradient></defs>
<circle cx="50" cy="50" r="50" fill="url(#${id}a)"/>${back ? ORN(g.orn, g.c) : ''}
<path d="${SHAPE[g.shape]}" fill="url(#${id}b)" stroke="url(#${id}c)" stroke-width="3.4" stroke-linejoin="round"/>
<path d="${SHAPE[g.shape]}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1" transform="translate(50 50) scale(.86) translate(-50 -50)"/>
${cjk ? `<text x="50" y="62" text-anchor="middle" font-size="34" font-weight="900" font-family="'Noto Serif CJK SC','Songti SC',serif" fill="#fff7cf" stroke="${d}" stroke-width="1.6" paint-order="stroke">${g.glyph}</text>`
    : `<text x="50" y="62" text-anchor="middle" font-size="32">${g.glyph}</text>`}
${back ? '' : ORN(g.orn, g.c)}
<path d="M28 84h44l-4 8H32Z" fill="url(#${id}c)"/><text x="50" y="91" text-anchor="middle" font-size="7.5" font-weight="900" fill="#4e0912" font-family="system-ui">VIP ${g.n}</text>
</svg>`
}
export const VipArt = ({ k, size = 64 }: { k: string; size?: number }) => <span className="inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: vipSvg(k, size) }} />

/** Nhãn VIP cạnh tên. */
export function VipTag({ n, small }: { n: number; small?: boolean }) {
  if (!n) return null
  return <span className={`vip-tag ${n >= 10 ? 'vip-hi' : ''} ${small ? 'text-[9px]' : 'text-[10.5px]'}`} title={`VIP ${n} · ${VIP_NAME[n]}`}>VIP {n}</span>
}

// ---------- Viền avatar: mỗi mã một kiểu vẽ ----------
export const FRAME_NAME: Record<number, string> = { 0: 'Mặc định', 4: 'Ngọc Bích', 6: 'Kim Long', 8: 'Kỳ Lân', 10: 'Thần Thoại', 102: 'Lưu Ly VIP 2', 110: 'Hoàng Kim', 111: 'Bạch Ngọc', 112: 'Hồng Liên', 113: 'Thanh Long', 114: 'Bạch Hổ', 115: 'Chu Tước', 116: 'Huyền Vũ', 117: 'Lân Ngọc', 118: 'Kim Phụng', 119: 'Cửu Long', 120: 'Chí Tôn' }
const ring = (r: number, w: number, stroke: string, extra = '') => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}" ${extra}/>`
export function frameSvg(code: number) {
  const P = (n: number, r: number, rot = -Math.PI / 2) => pts(n, r, 50, 50, rot)
  const grad = (id: string, stops: string[]) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`
  let body = '', defs = '', spin = ''
  switch (code) {
    case 4: defs = grad('f4', ['#c9ffe9', '#118a6a']); body = ring(45, 5, 'url(#f4)') + [0, 1, 2].map((i) => `<g transform="rotate(${i * 120} 50 50)"><ellipse cx="50" cy="4" rx="3" ry="6" fill="#2f7d32"/><ellipse cx="45" cy="6" rx="2.6" ry="5" fill="#66bb6a" transform="rotate(-40 45 6)"/><ellipse cx="55" cy="6" rx="2.6" ry="5" fill="#66bb6a" transform="rotate(40 55 6)"/></g>`).join(''); break
    case 6: defs = grad('f6', ['#fff7cf', '#c8901a', '#fff1a8']); body = ring(45, 6, 'url(#f6)') + ring(45, 6, '#6e3f06', 'stroke-dasharray="1.5 5" opacity=".6"') + `<text x="50" y="12" text-anchor="middle" font-size="14">🐉</text>`; break
    case 8: defs = grad('f8', ['#c9b8ff', '#6b2fa0', '#ff9ad5']); spin = P(12, 46).map(([x, y], i) => `<path d="M${x} ${y}l2.5 -5 2.5 5Z" fill="#e6d6ff" transform="rotate(${i * 30} ${x} ${y})"/>`).join(''); body = ring(44, 5, 'url(#f8)') + `<text x="50" y="11" text-anchor="middle" font-size="12">🦄</text>`; break
    case 10: defs = grad('f10', ['#ff2e63', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff']); spin = Array.from({ length: 12 }, (_, i) => `<path d="M50 0l2 6h-4Z" fill="#fff2b8" transform="rotate(${i * 30} 50 50)"/>`).join(''); body = ring(44, 6, 'url(#f10)') + `<text x="50" y="12" text-anchor="middle" font-size="15">👑</text>`; break
    case 102: defs = grad('f102', ['#d6f0ff', '#1a5fc8', '#0a2a5a']); body = ring(46, 2.5, '#e0a42c') + ring(42, 4, 'url(#f102)') + P(8, 44).map(([x, y]) => `<path d="M${x} ${y - 3.4}l3 3.4-3 3.4-3-3.4Z" fill="#a8e6ff" stroke="#fff" stroke-width=".7"/>`).join('') + `<rect x="38" y="88" width="24" height="9" rx="3" fill="#e0a42c"/><text x="50" y="95" text-anchor="middle" font-size="6.5" font-weight="900" fill="#4e0912">VIP 2</text>`; break
    case 110: spin = P(16, 45).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="#e0a42c" stroke="#fff2b8" stroke-width="1.2"/><rect x="${x - 1.2}" y="${y - 1.2}" width="2.4" height="2.4" fill="#8a5a10"/>`).join(''); body = ring(45, 2, '#ffd56a'); break
    case 111: body = P(22, 45).map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${i % 2 ? '#f2fff9' : '#9fe3c8'}" stroke="#1d5a46" stroke-width=".5"/>`).join('') + `<path d="M50 94v5" stroke="#c8102e" stroke-width="2"/><path d="M46 99h8" stroke="#c8102e" stroke-width="3"/>`; break
    case 112: body = P(14, 44).map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="7" fill="${i % 2 ? '#ffb3d1' : '#e8579a'}" transform="rotate(${i * 360 / 14} ${x} ${y})"/>`).join('') + ring(40, 1.5, '#fff0f7'); break
    case 113: body = `<path d="${Array.from({ length: 73 }, (_, i) => { const a = i * 5 * Math.PI / 180, r = 44 + Math.sin(i * .9) * 3.5; return `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}` }).join('')}" fill="none" stroke="#1a5fc8" stroke-width="5"/><path d="${Array.from({ length: 73 }, (_, i) => { const a = i * 5 * Math.PI / 180, r = 44 + Math.sin(i * .9) * 3.5; return `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}` }).join('')}" fill="none" stroke="#a8e6ff" stroke-width="1.5" stroke-dasharray="3 3"/><text x="86" y="20" font-size="13">🐲</text>`; break
    case 114: body = ring(44, 7, '#f4f6fb') + P(18, 44).map(([x, y], i) => `<rect x="${x - 1}" y="${y - 4}" width="2.2" height="8" fill="#1a1d26" transform="rotate(${i * 20} ${x} ${y})"/>`).join('') + `<text x="50" y="98" text-anchor="middle" font-size="11">🐯</text>`; break
    case 115: spin = P(12, 44).map(([x, y], i) => `<path d="M${x} ${y - 8}c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9Z" fill="${i % 2 ? '#ffd56a' : '#ff3c1e'}" transform="rotate(${i * 30} ${x} ${y})"/>`).join(''); body = ring(42, 3, '#ff6a00'); break
    case 116: body = ring(44, 7, '#0d3a36') + P(12, 44).map(([x, y]) => `<path d="${poly(pts(6, 3.6, x, y, 0))}" fill="none" stroke="#5fd0c0" stroke-width="1"/>`).join('') + `<text x="8" y="96" font-size="11">🐢</text>`; break
    case 117: spin = P(10, 45).map(([x, y], i) => `<path d="M${x} ${y - 6}l3.4 6-3.4 6-3.4-6Z" fill="${i % 2 ? '#f0e6ff' : '#9b5cff'}" stroke="#fff" stroke-width=".5"/>`).join(''); body = ring(42, 2.4, '#b48cff') + `<path d="M50 -2l3 10h-6Z" fill="#ffd56a"/>`; break
    case 118: body = ring(44, 4, '#e0a42c') + Array.from({ length: 11 }, (_, i) => { const a = (-160 + i * 14) * Math.PI / 180; return `<ellipse cx="${50 + Math.cos(a) * 46}" cy="${50 + Math.sin(a) * 46}" rx="2.6" ry="9" fill="${i % 2 ? '#ffd56a' : '#ff6a3c'}" transform="rotate(${-160 + i * 14 + 90} ${50 + Math.cos(a) * 46} ${50 + Math.sin(a) * 46})"/>` }).join(''); break
    case 119: spin = P(9, 46).map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4.4" fill="${['#ff4d6d', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff', '#fff', '#ff9a3c', '#5fe0d0', '#ff9ad5'][i]}" stroke="#fff" stroke-width=".8"/>`).join(''); body = ring(43, 3, '#ffd56a') + ring(43, 3, '#c8102e', 'stroke-dasharray="6 6"'); break
    case 120: defs = grad('f120', ['#ff2e63', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff', '#ff2e63']); spin = Array.from({ length: 24 }, (_, i) => `<path d="M50 -1l1.6 7h-3.2Z" fill="${['#ff2e63', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff'][i % 5]}" transform="rotate(${i * 15} 50 50)"/>`).join(''); body = ring(43, 6, 'url(#f120)') + ring(43, 1, '#fff') + P(6, 43).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff" stroke="#ff2e63" stroke-width="1"/>`).join('') + `<text x="50" y="13" text-anchor="middle" font-size="17">👑</text>`; break
    default: return ''
  }
  return `<svg viewBox="-6 -6 112 112" width="100%" height="100%" style="position:absolute;inset:-6%;width:112%;height:112%;overflow:visible" aria-hidden="true"><defs>${defs}</defs>${spin ? `<g class="charm-spin" style="transform-origin:50px 50px">${spin}</g>` : ''}${body}</svg>`
}

// ---------- Khung chat: mỗi mã một kiểu ----------
export interface BubbleSkin { name: string; style: CSSProperties; icon: string; cls?: string }
export const BUBBLE: Record<number, BubbleSkin> = {
  0: { name: 'Mặc định', style: { background: '#0004' }, icon: '' },
  2: { name: 'Hoa Đào', style: { background: 'radial-gradient(circle at 8px 8px,#ffb3c755 2px,#0000 3px) 0 0/14px 14px, linear-gradient(90deg,#ffb3c733,#0006)', boxShadow: 'inset 0 0 0 1.5px #ffb3c7' }, icon: '🌸' },
  5: { name: 'Hổ Phách', style: { background: 'linear-gradient(90deg,#b4560f88,#3a1a04cc)', boxShadow: 'inset 0 0 0 1.5px #ffc27a, inset 0 -6px 10px #ffc27a33', borderRadius: '6px 16px 16px 16px' }, icon: '🔶' },
  7: { name: 'Phượng Hoàng', style: { background: 'linear-gradient(90deg,#c8102e99,#4e0912cc)', boxShadow: 'inset 0 0 0 2px #ff9a8a, 0 0 12px #ff4d6d66', borderRadius: '18px 4px 18px 18px' }, icon: '🔥' },
  9: { name: 'Thiên Hậu', style: { background: 'linear-gradient(90deg,#1a5fc8bb,#3a0610cc)', boxShadow: 'inset 0 0 0 2px #a8e6ff, 0 0 16px #6fb6ff88', borderRadius: '20px' }, icon: '💎' },
  102: { name: 'Viền Lưu Ly VIP 2', style: { background: '#0a1a33cc', border: '2px dashed #e0a42c', boxShadow: 'inset 0 0 0 1px #6fb6ff' }, icon: '🔷' },
  103: { name: 'Hoàng Bào VIP 3', style: { background: 'linear-gradient(100deg,#5a0a2a,#c8102e 45%,#e0a42c)', boxShadow: 'inset 0 0 0 2px #fff2b8, 0 0 16px #ffd56a88' }, icon: '👑', cls: 'bub-shine' },
  110: { name: 'Hoàng Kim', style: { background: 'linear-gradient(135deg,#fff7cf,#e0a42c 40%,#fff1a8 60%,#c8901a)', color: '#3a2404', boxShadow: '0 0 0 1px #6e3f06, 0 0 12px #ffd56a99' }, icon: '🪙', cls: 'bub-dark bub-shine' },
  111: { name: 'Bạch Ngọc', style: { background: 'linear-gradient(135deg,#ffffff,#d9f5ea 50%,#9fe3c8)', color: '#163f31', boxShadow: '0 0 0 1.5px #7fd1b3', borderRadius: '22px' }, icon: '💠', cls: 'bub-dark' },
  112: { name: 'Hồng Liên', style: { background: 'radial-gradient(circle at 0 100%,#ffb3d1aa,#0000 40%), linear-gradient(90deg,#8a1a52,#e8579a)', boxShadow: 'inset 0 0 0 1.5px #ffd1e6', borderRadius: '24px 24px 24px 6px' }, icon: '🪷' },
  113: { name: 'Thanh Long', style: { background: 'radial-gradient(circle at 50% 0,#5fe0d055 3px,#0000 4px) 0 0/10px 8px, linear-gradient(90deg,#061a40,#1a5fc8)', boxShadow: 'inset 0 0 0 2px #5fe0d0, 0 0 14px #1a5fc899' }, icon: '🐲' },
  114: { name: 'Bạch Hổ', style: { background: '#1a1d26', border: '3px solid', borderImage: 'repeating-linear-gradient(45deg,#fff 0 6px,#1a1d26 6px 10px) 3' }, icon: '🐯' },
  115: { name: 'Chu Tước', style: { background: 'linear-gradient(90deg,#5a0800,#ff3c1e,#ffb347,#ff3c1e)', backgroundSize: '200% 100%', boxShadow: '0 0 14px #ff6a00aa' }, icon: '🔥', cls: 'bub-flow' },
  116: { name: 'Huyền Vũ', style: { background: 'linear-gradient(30deg,#0000 47%,#5fd0c033 48% 52%,#0000 53%) 0 0/16px 14px, linear-gradient(90deg,#0d0a1f,#0d3a36)', boxShadow: 'inset 0 0 0 2px #2a9d8a' }, icon: '🐢' },
  117: { name: 'Lân Ngọc', style: { background: 'radial-gradient(circle,#fff 1px,#0000 1.5px) 0 0/12px 12px, linear-gradient(120deg,#2a0a52,#9b5cff)', boxShadow: 'inset 0 0 0 1.5px #e6d6ff, 0 0 14px #b48cff88' }, icon: '🦄', cls: 'bub-shine' },
  118: { name: 'Kim Phụng', style: { background: 'repeating-linear-gradient(-30deg,#ff6a3c 0 8px,#e0a42c 8px 16px)', color: '#2a0404', boxShadow: '0 0 0 2px #fff2b8, 0 0 14px #ff8a5c99', borderRadius: '18px 18px 4px 18px' }, icon: '🦅', cls: 'bub-dark' },
  119: { name: 'Cửu Long', style: { background: '#14031f', border: '2px solid', borderImage: 'linear-gradient(90deg,#ff4d6d,#ffd56a,#7ee2a8,#6fb6ff,#d78bff,#ff9a3c,#5fe0d0,#ff9ad5,#fff) 2', boxShadow: '0 0 18px #ffd56a55' }, icon: '🐉' },
  120: { name: 'Chí Tôn', style: { background: 'linear-gradient(#14031fcc,#14031fcc) padding-box, linear-gradient(90deg,#ff2e63,#ffd56a,#7ee2a8,#6fb6ff,#d78bff,#ff2e63) border-box', backgroundSize: '100% 100%, 200% 100%', border: '2.5px solid transparent', boxShadow: '0 0 20px #ff2e6377' }, icon: '👑', cls: 'bub-flow' },
}
export const VIP1_BG = { name: 'Hoàng Cung Đêm Hội (VIP 1)', bg: 'radial-gradient(50% 30% at 50% 100%,#ffd56a66,#0000),repeating-linear-gradient(90deg,#0000 0 46px,#ffd56a14 46px 48px),linear-gradient(#1a0420,#5a0a2a 55%,#8a1a1a)', deco: '🏮 🏯 🏮' }
