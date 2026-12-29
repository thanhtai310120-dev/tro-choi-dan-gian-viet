/**
 * Thang xu mới (29/12/2026): mọi giá quà, giá VIP, mốc cấp quyến rũ và cấp phòng đổi theo cùng một đường cong
 * sq(x) = 1000·(x/10.000)^0,62 để hợp với mức xu hiện tại. Phải khớp mg.sq / mg.px trên máy chủ (0068_econ_scale.sql).
 */
export const sq = (x: number) => (x <= 0 ? 0 : 1000 * Math.pow(x / 10000, 0.62))
/** Giá mới làm tròn đẹp: dưới 1 triệu giữ 2 chữ số đầu, từ 1 triệu giữ 4 chữ số đầu. */
export const px = (x: number) => {
  if (x <= 0) return 0
  const y = sq(x), d = Math.pow(10, Math.floor(Math.log10(y)) - (y < 1e6 ? 1 : 3))
  return Math.floor(y / d + 0.5) * d
}
/** Mốc cấp (quyến rũ, phòng) đổi theo đường cong, không làm tròn đẹp. */
export const pt = (x: number) => Math.floor(sq(x))
