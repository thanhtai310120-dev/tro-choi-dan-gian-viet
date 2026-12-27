/**
 * VIP 1–20: giá, quyền lợi, quà độc quyền (mỗi món một huy chương vẽ riêng), viền avatar và khung chat
 * (mỗi mã một kiểu vẽ riêng, kể cả đồ của điểm quyến rũ). Mã đồ < 100 mở theo cấp quyến rũ, 100 + n mở khi có VIP n.
 */
import type { CSSProperties } from 'react'

export const VIP_MAX = 100
export const vipPrice = (n: number) => (n === 1 ? 1e9 : n <= 20 ? 5e9 * (n - 1) : 95e9 + 10e9 * (n - 20))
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
/** VIP 21–100: chữ thư pháp riêng, tên riêng; hình khung, hoạ tiết và màu ghép không trùng nhau. */
const MORE: [number, string, string, number][] = [[21, "福", "Phúc Mãn Kim Đường", 222500000000], [22, "祿", "Lộc Tồn Bảo Khố", 245000000000], [23, "喜", "Song Hỷ Lâm Môn", 267500000000], [24, "財", "Thần Tài Tụ Bảo", 290000000000], [25, "吉", "Đại Cát Như Ý", 312500000000], [26, "祥", "Cát Tường Vân Hải", 335000000000], [27, "瑞", "Thụy Khí Thiên Thành", 357500000000], [28, "寶", "Vạn Bảo Triều Tông", 380000000000], [29, "金", "Kim Ngọc Mãn Đường", 402500000000], [30, "玉", "Bạch Ngọc Linh Lung", 425000000000], [31, "鶴", "Tiên Hạc Diên Niên", 447500000000], [32, "仙", "Bát Tiên Quá Hải", 470000000000], [33, "聖", "Thánh Quang Phổ Chiếu", 492500000000], [34, "皇", "Hoàng Triều Thịnh Thế", 515000000000], [35, "帝", "Đế Vương Ngự Tọa", 537500000000], [36, "尊", "Tôn Vinh Thiên Hạ", 560000000000], [37, "王", "Vương Giả Quy Lai", 582500000000], [38, "天", "Thiên Địa Hợp Nhất", 605000000000], [39, "地", "Địa Linh Nhân Kiệt", 627500000000], [40, "日", "Kim Ô Thăng Thiên", 650000000000], [41, "月", "Ngọc Thố Cung Hằng", 672500000000], [42, "星", "Thất Tinh Hội Tụ", 695000000000], [43, "雲", "Tường Vân Bạch Hạc", 717500000000], [44, "雷", "Lôi Thần Giáng Thế", 740000000000], [45, "風", "Phong Vân Tế Hội", 762500000000], [46, "火", "Hỏa Phượng Liêu Nguyên", 785000000000], [47, "水", "Thủy Long Ngâm", 807500000000], [48, "山", "Thái Sơn Bất Động", 830000000000], [49, "海", "Tứ Hải Thăng Bình", 852500000000], [50, "花", "Bách Hoa Tề Phóng", 875000000000], [51, "春", "Xuân Mãn Càn Khôn", 897500000000], [52, "夏", "Hạ Nhật Hồng Liên", 920000000000], [53, "秋", "Thu Nguyệt Thanh Phong", 942500000000], [54, "冬", "Đông Tuyết Hàn Mai", 965000000000], [55, "德", "Đức Trọng Như Sơn", 987500000000], [56, "仁", "Nhân Tâm Quảng Đại", 1010000000000], [57, "義", "Nghĩa Bạc Vân Thiên", 1032500000000], [58, "禮", "Lễ Nhạc Thái Bình", 1055000000000], [59, "智", "Trí Tuệ Quang Minh", 1077500000000], [60, "信", "Tín Nghĩa Kim Lan", 1100000000000], [61, "忠", "Trung Can Nghĩa Đảm", 1122500000000], [62, "孝", "Hiếu Đạo Thiên Thu", 1145000000000], [63, "安", "An Khang Thịnh Vượng", 1167500000000], [64, "康", "Khang Ninh Vạn Đại", 1190000000000], [65, "樂", "Lạc Dương Hoa Hội", 1212500000000], [66, "和", "Hòa Khí Sinh Tài", 1235000000000], [67, "平", "Thiên Hạ Thái Bình", 1257500000000], [68, "泰", "Tam Dương Khai Thái", 1280000000000], [69, "興", "Hưng Long Đại Phát", 1302500000000], [70, "旺", "Vượng Khí Đông Lai", 1325000000000], [71, "隆", "Long Hưng Vĩnh Thịnh", 1347500000000], [72, "昌", "Xương Thịnh Nghìn Năm", 1370000000000], [73, "盛", "Thịnh Thế Hoa Niên", 1392500000000], [74, "榮", "Vinh Hoa Phú Quý", 1415000000000], [75, "華", "Hoa Hạ Cẩm Tú", 1437500000000], [76, "貴", "Quý Nhân Phù Trợ", 1460000000000], [77, "富", "Phú Giáp Thiên Hạ", 1482500000000], [78, "豪", "Hào Kiệt Anh Hùng", 1505000000000], [79, "雄", "Hùng Bá Thiên Hạ", 1527500000000], [80, "威", "Uy Chấn Bát Phương", 1550000000000], [81, "武", "Võ Thánh Quan Đao", 1572500000000], [82, "光", "Quang Huy Vạn Trượng", 1595000000000], [83, "明", "Minh Châu Dạ Quang", 1617500000000], [84, "輝", "Huy Hoàng Cung Điện", 1640000000000], [85, "耀", "Diệu Nhật Kim Quang", 1662500000000], [86, "靈", "Linh Thú Hộ Mệnh", 1685000000000], [87, "神", "Thần Long Bái Vĩ", 1707500000000], [88, "禪", "Thiền Tâm Bồ Đề", 1730000000000], [89, "道", "Đạo Pháp Tự Nhiên", 1752500000000], [90, "心", "Tâm Đầu Ý Hợp", 1775000000000], [91, "夢", "Mộng Hoa Tiên Cảnh", 1797500000000], [92, "緣", "Thiên Duyên Tiền Định", 1820000000000], [93, "愛", "Ái Tình Vĩnh Cửu", 1842500000000], [94, "美", "Mỹ Nhân Như Họa", 1865000000000], [95, "麗", "Lệ Thủy Kim Sơn", 1887500000000], [96, "宙", "Vũ Trụ Hồng Hoang", 1910000000000], [97, "極", "Thái Cực Lưỡng Nghi", 1932500000000], [98, "無", "Vô Cực Càn Khôn", 1955000000000], [99, "萬", "Vạn Thế Bất Diệt", 1977500000000], [100, "至", "Chí Tôn Vô Thượng", 2000000000000]]
const SHAPES = ['plaque', 'octagon', 'shield', 'arch', 'tower', 'mountain', 'star8', 'seal', 'lotus', 'diamond', 'hex', 'flame', 'shell', 'crystal', 'circle', 'sun12', 'crest']
const ORNS = ['laurel', 'stars7', 'banners', 'clouds', 'rays', 'waves', 'coins', 'tassel', 'petals', 'lightning', 'stripes', 'flames', 'tide', 'shards', 'wings', 'orbs9', 'crown']
const hsl = (h: number, s: number, l: number) => `hsl(${h} ${s}% ${l}%)`
for (const [n, glyph, name, price] of MORE) {
  const h = (n * 47) % 360
  VIP_GIFTS.push({ n, k: `vip${n}`, name, price, glyph, shape: SHAPES[(n * 5) % 17], c: [hsl(h, 90, 92), hsl(h, 80, 52), hsl((h + 20) % 360, 70, 14)], orn: ORNS[(n * 11) % 17] })
}
for (const [n, , name] of MORE) VIP_NAME[n] = name.split(' ').slice(0, 2).join(' ')
// Mỗi mốc 10 cấp: huy chương bề thế hơn (khung lớn, hào quang hoặc vương miện).
const DECADE: Record<number, [string, string, [string, string, string]]> = {
  30: ['sun12', 'rays', ['#eef2ff', '#4a5cff', '#0a0a3a']], 40: ['star8', 'rays', ['#fff3d6', '#ff9a3c', '#3a1a06']], 50: ['crystal', 'shards', ['#f0fbff', '#5fc8f0', '#063a5a']],
  60: ['flame', 'flames', ['#ffe6cc', '#ff4d00', '#4a0a00']], 70: ['diamond', 'lightning', ['#f2e6ff', '#9b4dff', '#1a0640']], 80: ['arch', 'clouds', ['#fffbe8', '#f0c040', '#5a4006']],
  90: ['circle', 'orbs9', ['#ffffff', '#30343c', '#000000']], 100: ['sun12', 'crown', ['#fffbe0', '#ffb000', '#2a0a3a']],
}
for (const g of VIP_GIFTS) if (DECADE[g.n]) { const [shape, orn, c] = DECADE[g.n]; g.shape = shape; g.orn = orn; g.c = c }
export const VIP_SETS: Record<number, string> = { 30: 'Tinh Hà', 40: 'Nhật Nguyệt', 50: 'Băng Tuyết', 60: 'Hỏa Diệm', 70: 'Lôi Điện', 80: 'Cửu Thiên', 90: 'Hỗn Độn', 100: 'Vô Cực' }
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
export const FRAME_NAME: Record<number, string> = { 0: 'Mặc định', 4: 'Ngọc Bích', 6: 'Kim Long', 8: 'Kỳ Lân', 10: 'Thần Thoại', 102: 'Lưu Ly VIP 2', 110: 'Hoàng Kim', 111: 'Bạch Ngọc', 112: 'Hồng Liên', 113: 'Thanh Long', 114: 'Bạch Hổ', 115: 'Chu Tước', 116: 'Huyền Vũ', 117: 'Lân Ngọc', 118: 'Kim Phụng', 119: 'Cửu Long', 120: 'Chí Tôn', 130: 'Tinh Hà', 140: 'Nhật Nguyệt', 150: 'Băng Tuyết', 160: 'Hỏa Diệm', 170: 'Lôi Điện', 180: 'Cửu Thiên', 190: 'Hỗn Độn', 200: 'Vô Cực' }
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
    case 130: body = ring(44, 6, '#2a3cff') + ring(44, 2, '#cfe4ff'); spin = P(18, 44).map(([x, y], i) => `<path d="M${x} ${y - 3}l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z" fill="${i % 3 ? '#fff' : '#ffd56a'}"/>`).join(''); break
    case 140: body = `<path d="M50 4a46 46 0 0 0 0 92" fill="none" stroke="#ffb347" stroke-width="7"/><path d="M50 4a46 46 0 0 1 0 92" fill="none" stroke="#dfe6f2" stroke-width="7"/>` + Array.from({ length: 9 }, (_, i) => { const a = (100 + i * 20) * Math.PI / 180; return `<path d="M${50 + Math.cos(a) * 49} ${50 + Math.sin(a) * 49}L${50 + Math.cos(a) * 56} ${50 + Math.sin(a) * 56}" stroke="#ffd56a" stroke-width="2.4"/>` }).join('') + `<path d="M92 14a10 10 0 1 0 6 16 8 8 0 1 1-6-16Z" fill="#fff"/>`; break
    case 150: body = ring(44, 4, '#bfe9ff') + P(8, 45).map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 45})" stroke="#fff" stroke-width="1.4"><path d="M0 -6V6M-5.2 -3 5.2 3M-5.2 3 5.2 -3"/></g>`).join(''); break
    case 160: spin = P(16, 44).map(([x, y], i) => `<path d="M${x} ${y - 10}c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" fill="${['#ff2e00', '#ff9a3c', '#ffd56a'][i % 3]}" transform="rotate(${i * 22.5} ${x} ${y})"/>`).join(''); body = ring(40, 3, '#ff4d00'); break
    case 170: body = ring(44, 2, '#7a5cff') + `<path d="${Array.from({ length: 37 }, (_, i) => { const a = i * 10 * Math.PI / 180, r = 44 + (i % 2 ? 4 : -4); return `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}` }).join('')}" fill="none" stroke="#7ef9ff" stroke-width="2.2"/>`; break
    case 180: body = ring(44, 4, '#fff2b8') + P(9, 46).map(([x, y]) => `<g fill="#fff"><circle cx="${x}" cy="${y}" r="4"/><circle cx="${x - 3.6}" cy="${y + 1.4}" r="2.8"/><circle cx="${x + 3.6}" cy="${y + 1.4}" r="2.8"/></g>`).join('') + [0, 1].map((m) => `<path d="M6 50c-8-10-6-22 4-26-2 8 0 14 6 18" fill="#fff2b8" stroke="#e0a42c" ${m ? 'transform="translate(100 0) scale(-1 1)"' : ''}/>`).join(''); break
    case 190: spin = `<path d="M50 4a46 46 0 0 1 0 92a23 23 0 0 1 0-46a23 23 0 0 0 0-46Z" fill="#14031f" stroke="#ff2e63" stroke-width="2" opacity=".55"/><circle cx="50" cy="27" r="4" fill="#fff"/><circle cx="50" cy="73" r="4" fill="#14031f" stroke="#fff"/>`; body = ring(46, 3, '#ff2e63') + ring(42, 1.5, '#fff'); break
    case 200: defs = grad('f200', ['#ff2e63', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff', '#ff2e63']); spin = Array.from({ length: 36 }, (_, i) => `<path d="M50 -3l1.4 8h-2.8Z" fill="${['#ff2e63', '#ffd56a', '#7ee2a8', '#6fb6ff', '#d78bff', '#fff'][i % 6]}" transform="rotate(${i * 10} 50 50)"/>`).join('') + P(8, 50).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fff"/>`).join(''); body = ring(44, 7, 'url(#f200)') + ring(39, 2, '#fff') + P(12, 44).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#fff" stroke="#ff2e63" stroke-width=".8"/>`).join('') + `<text x="50" y="12" text-anchor="middle" font-size="19">👑</text>`; break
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
  130: { name: 'Tinh Hà', style: { background: 'radial-gradient(circle,#fff 1px,#0000 1.4px) 0 0/9px 11px, linear-gradient(90deg,#050a2a,#1a2a7a)', boxShadow: 'inset 0 0 0 1.5px #6fb6ff, 0 0 14px #6fb6ff66' }, icon: '🌌' },
  140: { name: 'Nhật Nguyệt', style: { background: 'linear-gradient(90deg,#ff9a3c,#ffd56a 45%,#c9d6ea 55%,#5a6a8a)', color: '#201010', boxShadow: '0 0 0 1.5px #fff2b8' }, icon: '🌓', cls: 'bub-dark' },
  150: { name: 'Băng Tuyết', style: { background: 'linear-gradient(135deg,#e9f8ff,#9fd8ff)', color: '#0a2a4a', boxShadow: '0 0 0 1.5px #fff, 0 0 14px #bfe9ff', borderRadius: '6px 20px 6px 20px' }, icon: '❄️', cls: 'bub-dark bub-shine' },
  160: { name: 'Hỏa Diệm', style: { background: 'linear-gradient(0deg,#ff2e00,#ff9a3c 60%,#ffd56a)', color: '#2a0400', boxShadow: '0 0 18px #ff6a00cc' }, icon: '🔥', cls: 'bub-dark bub-shine' },
  170: { name: 'Lôi Điện', style: { background: 'linear-gradient(90deg,#14032a,#3a1a8a)', border: '2px solid #7ef9ff', boxShadow: '0 0 12px #7ef9ff99, inset 0 0 10px #7a5cff' }, icon: '⚡', cls: 'bub-shine' },
  180: { name: 'Cửu Thiên', style: { background: 'linear-gradient(180deg,#ffffff,#fff2b8)', color: '#5a3a06', boxShadow: '0 0 0 2px #e0a42c, 0 0 16px #fff8', borderRadius: '24px' }, icon: '☁️', cls: 'bub-dark' },
  190: { name: 'Hỗn Độn', style: { background: 'linear-gradient(90deg,#000 0 50%,#2a0410 50%)', border: '2px solid #ff2e63', boxShadow: '0 0 14px #ff2e6388' }, icon: '☯️' },
  200: { name: 'Vô Cực', style: { background: 'linear-gradient(#0a0214e6,#0a0214e6) padding-box, conic-gradient(from 0deg,#ff2e63,#ffd56a,#7ee2a8,#6fb6ff,#d78bff,#ff2e63) border-box', border: '3px solid transparent', boxShadow: '0 0 24px #ffd56a88, 0 0 40px #ff2e6355' }, icon: '♾️', cls: 'bub-shine' },
}
export const VIP_BG: Record<number, { name: string; bg: string; deco: string }> = {
  130: { name: 'Tinh Hà (VIP 30)', bg: 'radial-gradient(circle,#fff 1px,#0000 1.5px) 0 0/23px 29px,radial-gradient(60% 40% at 30% 20%,#3a5aff55,#0000),linear-gradient(#020414,#0a1440 60%,#1a0a3a)', deco: '✨ 🌌 ✨' },
  140: { name: 'Nhật Nguyệt (VIP 40)', bg: 'radial-gradient(circle 40px at 18% 10%,#ffd56a,#ff9a3c 70%,#0000 74%),radial-gradient(circle 32px at 84% 12%,#fff,#c9d6ea 70%,#0000 74%),linear-gradient(#3a1a40,#0a1440)', deco: '☀️ 🌙 ☀️' },
  150: { name: 'Băng Tuyết (VIP 50)', bg: 'radial-gradient(circle,#fff 1.4px,#0000 2px) 0 0/31px 37px,linear-gradient(#0a2a4a,#3a7ab0 70%,#bfe9ff)', deco: '❄️ 🏔️ ❄️' },
  160: { name: 'Hỏa Diệm (VIP 60)', bg: 'radial-gradient(90% 50% at 50% 105%,#ff6a00,#ff2e0055 50%,#0000),linear-gradient(#1a0200,#5a0800)', deco: '🔥 🌋 🔥' },
  170: { name: 'Lôi Điện (VIP 70)', bg: 'repeating-linear-gradient(115deg,#0000 0 60px,#7ef9ff10 60px 62px),linear-gradient(#05021a,#2a0a6a)', deco: '⚡ 🌩️ ⚡' },
  180: { name: 'Cửu Thiên (VIP 80)', bg: 'radial-gradient(70% 40% at 50% 0,#fff8,#0000),linear-gradient(#4a8ad0,#8ab6e0 50%,#d8b860)', deco: '☁️ 🏯 ☁️' },
  190: { name: 'Hỗn Độn (VIP 90)', bg: 'conic-gradient(from 0deg at 50% 30%,#000,#2a0410,#000,#14031f,#000),#000', deco: '☯️ 🌀 ☯️' },
  200: { name: 'Vô Cực (VIP 100)', bg: 'radial-gradient(60% 40% at 50% 20%,#ffd56a44,#0000),conic-gradient(from 0deg at 50% 30%,#ff2e6333,#ffd56a33,#7ee2a833,#6fb6ff33,#d78bff33,#ff2e6333),#05020d', deco: '👑 ♾️ 👑' },
}
export const VIP1_BG = { name: 'Hoàng Cung Đêm Hội (VIP 1)', bg: 'radial-gradient(50% 30% at 50% 100%,#ffd56a66,#0000),repeating-linear-gradient(90deg,#0000 0 46px,#ffd56a14 46px 48px),linear-gradient(#1a0420,#5a0a2a 55%,#8a1a1a)', deco: '🏮 🏯 🏮' }
