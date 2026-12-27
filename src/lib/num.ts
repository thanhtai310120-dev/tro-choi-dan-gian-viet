/**
 * Số xu viết gọn: 300.000.000 → 300M, 1.000.000.000 → 1B, 98.400 → 98,4K, 136.850.673 → 136,8M.
 * Làm tròn xuống để không hiện nhiều hơn số thật. Dưới 1.000 giữ nguyên.
 */
export function short(n: number): string {
  const v = Math.round(Number(n) || 0), a = Math.abs(v), sign = v < 0 ? '−' : ''
  for (const [u, s] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const) {
    if (a >= u) { const x = a / u, r = x >= 100 ? Math.floor(x) : Math.floor(x * 10) / 10; return `${sign}${r.toLocaleString('vi-VN')}${s}` }
  }
  return `${sign}${a}`
}
/** Số đầy đủ có dấu chấm ngăn cách, dùng làm chú thích khi bấm giữ. */
export const full = (n: number) => Math.round(Number(n) || 0).toLocaleString('vi-VN')
