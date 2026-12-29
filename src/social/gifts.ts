/**
 * 100 món quà mặc định, giá từ 10.000 đến 2.000.000.000 xu. Máy chủ giữ cùng bảng giá (mg.gift_items, sinh từ danh sách này).
 * Năm món có hình vẽ riêng (mai, banh, lixi, phao, rong); các món còn lại vẽ bằng biểu tượng trong khung theo hạng.
 */
import { VIP_GIFTS } from './vip'
import { px } from '../lib/econ'

export type Tier = 1 | 2 | 3 | 4 | 5 | 6
export interface GiftItem { k: string; name: string; price: number; e: string; vip?: number }

/** Quà Tân Binh: không bán, chỉ có trong túi quà (gói tân thủ), tặng miễn phí. */
export const NEWBIE_GIFT: GiftItem = { k: 'tanbinh', name: 'Sao Tân Binh', price: 10_000, e: '🌟' }

export const GIFTS: GiftItem[] = [
  { k: 'mai', name: 'Hoa mai', price: 10_000, e: '🌼' },
  { k: 'keo', name: 'Kẹo dừa', price: 10_000, e: '🍬' },
  { k: 'tim', name: 'Trái tim', price: 10_000, e: '❤️' },
  { k: 'trasua', name: 'Trà sữa', price: 20_000, e: '🧋' },
  { k: 'caphe', name: 'Cà phê sữa đá', price: 20_000, e: '☕' },
  { k: 'hong', name: 'Hoa hồng', price: 20_000, e: '🌹' },
  { k: 'banhmi', name: 'Bánh mì', price: 30_000, e: '🥖' },
  { k: 'duahau', name: 'Dưa hấu', price: 30_000, e: '🍉' },
  { k: 'xoai', name: 'Xoài cát', price: 30_000, e: '🥭' },
  { k: 'denlong', name: 'Đèn lồng', price: 40_000, e: '🏮' },
  { k: 'nonla', name: 'Nón lá', price: 40_000, e: '👒' },
  { k: 'banh', name: 'Bánh chưng', price: 50_000, e: '🟩' },
  { k: 'pho', name: 'Tô phở', price: 50_000, e: '🍜' },
  { k: 'dao', name: 'Hoa đào', price: 50_000, e: '🌸' },
  { k: 'quat', name: 'Quạt giấy', price: 60_000, e: '🪭' },
  { k: 'kem', name: 'Kem ốc quế', price: 70_000, e: '🍦' },
  { k: 'bongbay', name: 'Bóng bay', price: 80_000, e: '🎈' },
  { k: 'gau', name: 'Gấu bông', price: 100_000, e: '🧸' },
  { k: 'lixi', name: 'Bao lì xì', price: 100_000, e: '🧧' },
  { k: 'banhkem', name: 'Bánh kem', price: 150_000, e: '🎂' },
  { k: 'bohoa', name: 'Bó hoa', price: 200_000, e: '💐' },
  { k: 'meo', name: 'Mèo thần tài', price: 200_000, e: '😺' },
  { k: 'vang', name: 'Ly vang đỏ', price: 250_000, e: '🍷' },
  { k: 'dan', name: 'Đàn guitar', price: 300_000, e: '🎸' },
  { k: 'mic', name: 'Micro vàng', price: 300_000, e: '🎤' },
  { k: 'kinh', name: 'Kính râm', price: 350_000, e: '😎' },
  { k: 'xedap', name: 'Xe đạp', price: 400_000, e: '🚲' },
  { k: 'phao', name: 'Pháo hoa', price: 500_000, e: '🎆' },
  { k: 'vong', name: 'Vòng ngọc', price: 500_000, e: '📿' },
  { k: 'nhan', name: 'Nhẫn kim cương', price: 600_000, e: '💍' },
  { k: 'dongho', name: 'Đồng hồ', price: 700_000, e: '⌚' },
  { k: 'vali', name: 'Vali du lịch', price: 800_000, e: '🧳' },
  { k: 'xemay', name: 'Xe máy', price: 1_000_000, e: '🛵' },
  { k: 'dt', name: 'Điện thoại', price: 1_000_000, e: '📱' },
  { k: 'vuongmien', name: 'Vương miện', price: 1_500_000, e: '👑' },
  { k: 'rong', name: 'Rồng vàng', price: 2_000_000, e: '🐉' },
  { k: 'kimcuong', name: 'Kim cương', price: 2_000_000, e: '💎' },
  { k: 'ruong', name: 'Rương vàng', price: 2_500_000, e: '💰' },
  { k: 'ngua', name: 'Ngựa phi', price: 3_000_000, e: '🐎' },
  { k: 'thiennga', name: 'Thiên nga', price: 3_000_000, e: '🦢' },
  { k: 'sieuxe', name: 'Siêu xe', price: 4_000_000, e: '🏎️' },
  { k: 'khongtuoc', name: 'Khổng tước', price: 4_000_000, e: '🦚' },
  { k: 'duthuyen', name: 'Du thuyền', price: 5_000_000, e: '🛥️' },
  { k: 'maybay', name: 'Máy bay riêng', price: 6_000_000, e: '🛩️' },
  { k: 'laudai', name: 'Lâu đài', price: 7_000_000, e: '🏰' },
  { k: 'tenlua', name: 'Tên lửa', price: 8_000_000, e: '🚀' },
  { k: 'trang', name: 'Cung trăng', price: 8_000_000, e: '🌕' },
  { k: 'kylan', name: 'Kỳ lân', price: 9_000_000, e: '🦄' },
  { k: 'hanhtinh', name: 'Hành tinh', price: 10_000_000, e: '🪐' },
  { k: 'thantai', name: 'Hũ thần tài', price: 10_000_000, e: '🏺' },
  { k: 'thuyenrong', name: 'Thuyền rồng', price: 12_000_000, e: '🛶' },
  { k: 'denkeoquan', name: 'Đèn kéo quân', price: 15_000_000, e: '🎠' },
  { k: 'trongdong', name: 'Trống đồng', price: 18_000_000, e: '🥁' },
  { k: 'dantranh', name: 'Đàn tranh vàng', price: 20_000_000, e: '🪕' },
  { k: 'kieuhoa', name: 'Kiệu hoa', price: 25_000_000, e: '💮' },
  { k: 'khinhkhicau', name: 'Diều sáo', price: 30_000_000, e: '🪁' },
  { k: 'xeco', name: 'Xe cổ', price: 35_000_000, e: '🚘' },
  { k: 'moto', name: 'Mô tô phân khối lớn', price: 40_000_000, e: '🏍️' },
  { k: 'ngua_o', name: 'Ngựa ô', price: 45_000_000, e: '🐴' },
  { k: 'voichien', name: 'Voi chiến', price: 50_000_000, e: '🐘' },
  { k: 'hotrang', name: 'Hổ trắng', price: 60_000_000, e: '🐅' },
  { k: 'caytien', name: 'Cây tiền', price: 70_000_000, e: '🌳' },
  { k: 'thacvang', name: 'Thác vàng', price: 80_000_000, e: '🌊' },
  { k: 'senvang', name: 'Hoa sen vàng', price: 90_000_000, e: '🪷' },
  { k: 'longbao', name: 'Long bào', price: 100_000_000, e: '👘' },
  { k: 'anngoc', name: 'Ấn ngọc', price: 120_000_000, e: '🟢' },
  { k: 'kiemthan', name: 'Kiếm thần', price: 150_000_000, e: '🗡️' },
  { k: 'ngaivang', name: 'Ngai vàng', price: 180_000_000, e: '🪑' },
  { k: 'tauhoa', name: 'Tàu hoả tốc hành', price: 200_000_000, e: '🚄' },
  { k: 'tructhang', name: 'Trực thăng', price: 250_000_000, e: '🚁' },
  { k: 'taungam', name: 'Tàu ngầm', price: 300_000_000, e: '🛳️' },
  { k: 'bietthu', name: 'Biệt thự', price: 350_000_000, e: '🏡' },
  { k: 'toathap', name: 'Toà tháp', price: 400_000_000, e: '🗼' },
  { k: 'daorieng', name: 'Đảo riêng', price: 450_000_000, e: '🏝️' },
  { k: 'nuivang', name: 'Núi vàng', price: 500_000_000, e: '⛰️' },
  { k: 'mokimcuong', name: 'Mỏ kim cương', price: 550_000_000, e: '💠' },
  { k: 'cauvong', name: 'Cầu vồng', price: 600_000_000, e: '🌈' },
  { k: 'saobang', name: 'Sao băng', price: 650_000_000, e: '🌠' },
  { k: 'phuonglua', name: 'Phượng hoàng lửa', price: 700_000_000, e: '🔥' },
  { k: 'rongbang', name: 'Rồng băng', price: 750_000_000, e: '❄️' },
  { k: 'ronglua', name: 'Rồng lửa', price: 800_000_000, e: '🐲' },
  { k: 'longcung', name: 'Long cung', price: 850_000_000, e: '🐚' },
  { k: 'cungdienbang', name: 'Cung điện băng', price: 900_000_000, e: '🧊' },
  { k: 'thanden', name: 'Thần đèn', price: 950_000_000, e: '🪔' },
  { k: 'phithuyen', name: 'Phi thuyền', price: 1_000_000_000, e: '🛸' },
  { k: 'tramvutru', name: 'Trạm vũ trụ', price: 1_050_000_000, e: '🛰️' },
  { k: 'mattroi', name: 'Mặt trời', price: 1_100_000_000, e: '☀️' },
  { k: 'saochoi', name: 'Sao chổi', price: 1_200_000_000, e: '☄️' },
  { k: 'lockimcuong', name: 'Lốc kim cương', price: 1_300_000_000, e: '🌀' },
  { k: 'banhxe', name: 'Bánh xe vận mệnh', price: 1_400_000_000, e: '🎡' },
  { k: 'thienthach', name: 'Thiên thạch vàng', price: 1_500_000_000, e: '🪨' },
  { k: 'rongchindau', name: 'Núi lửa thần', price: 1_600_000_000, e: '🌋' },
  { k: 'hoangthanh', name: 'Hoàng thành', price: 1_700_000_000, e: '🏯' },
  { k: 'thienha', name: 'Thiên hà', price: 1_750_000_000, e: '🌌' },
  { k: 'kimtuthap', name: 'Kim tự tháp', price: 1_800_000_000, e: '🔺' },
  { k: 'tinhvan', name: 'Tinh vân', price: 1_850_000_000, e: '✨' },
  { k: 'thanlong', name: 'Thần long', price: 1_900_000_000, e: '🀄' },
  { k: 'nganha', name: 'Ngân hà', price: 1_950_000_000, e: '💫' },
  { k: 'thiencung', name: 'Thiên cung', price: 2_000_000_000, e: '⛩️' },
  { k: 'vutru', name: 'Vạn tinh tú', price: 2_000_000_000, e: '🌟' },
]
// Thang xu mới: đổi giá theo đường cong chung (khớp máy chủ).
for (const g of [NEWBIE_GIFT, ...GIFTS]) g.price = px(g.price)
/** Tra cứu mọi món (kể cả quà VIP; quà VIP không nằm trong danh sách thường). */
export const GIFT = Object.fromEntries([[NEWBIE_GIFT.k, NEWBIE_GIFT], ...GIFTS.map((g) => [g.k, g]), ...VIP_GIFTS.map((g) => [g.k, { k: g.k, name: g.name, price: g.price, e: g.glyph, vip: g.n }])]) as Record<string, GiftItem>
const TIER_AT = [1e9, 12_000_000, 4_000_000, 600_000, 60_000].map(px)
export const tierOf = (price: number): Tier => (price >= TIER_AT[0] ? 6 : price >= TIER_AT[1] ? 5 : price >= TIER_AT[2] ? 4 : price >= TIER_AT[3] ? 3 : price >= TIER_AT[4] ? 2 : 1)
export const TIER_NAME: Record<Tier, string> = { 1: 'Bình dân', 2: 'Sang', 3: 'Quý', 4: 'Huyền thoại', 5: 'Thần thoại', 6: 'Chí tôn' }
export const priceLabel = (n: number) => (n >= 1e9 ? `${(n / 1e9).toLocaleString('vi-VN')} tỷ` : n >= 1e6 ? `${(n / 1e6).toLocaleString('vi-VN')}M` : `${n / 1e3}K`)

/** Điểm quyến rũ người nhận được: 20% giá quà. */
export const charmOf = (price: number, qty = 1) => Math.floor(price * qty * 0.2)
