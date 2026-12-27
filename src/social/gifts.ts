/**
 * 50 món quà mặc định, giá từ 10.000 đến 10.000.000 xu. Máy chủ giữ cùng bảng giá (mg.gift_items, sinh từ danh sách này).
 * Năm món có hình vẽ riêng (mai, banh, lixi, phao, rong); các món còn lại vẽ bằng biểu tượng trong khung theo hạng.
 */
export type Tier = 1 | 2 | 3 | 4
export interface GiftItem { k: string; name: string; price: number; e: string }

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
]
export const GIFT = Object.fromEntries(GIFTS.map((g) => [g.k, g])) as Record<string, GiftItem>
export const tierOf = (price: number): Tier => (price >= 4_000_000 ? 4 : price >= 600_000 ? 3 : price >= 60_000 ? 2 : 1)
export const TIER_NAME: Record<Tier, string> = { 1: 'Bình dân', 2: 'Sang', 3: 'Quý', 4: 'Huyền thoại' }
export const priceLabel = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('vi-VN')}M` : `${n / 1e3}K`)
