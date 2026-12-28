/** Đo cao độ giọng hát bằng tự tương quan (autocorrelation). Trả về Hz hoặc null nếu im lặng / không rõ. */
export function detectPitch(buf: Float32Array, rate: number): number | null {
  const n = buf.length
  let rms = 0
  for (let i = 0; i < n; i++) rms += buf[i] * buf[i]
  rms = Math.sqrt(rms / n)
  if (rms < 0.012) return null
  const minLag = Math.floor(rate / 1000), maxLag = Math.min(Math.floor(rate / 70), Math.floor(n * 0.6))
  let best = -1, bestLag = -1
  const corr = new Float32Array(maxLag + 2)
  for (let lag = minLag; lag <= maxLag; lag++) {
    let s = 0
    for (let i = 0; i < n - lag; i++) s += buf[i] * buf[i + lag]
    s *= n / (n - lag)
    corr[lag] = s
    if (s > best) { best = s; bestLag = lag }
  }
  let e0 = 0; for (let i = 0; i < n; i++) e0 += buf[i] * buf[i]
  if (bestLag < 0 || best / e0 < 0.45) return null
  // Chọn đỉnh sớm nhất gần bằng đỉnh cao nhất (tránh nhận nhầm quãng tám thấp).
  for (let lag = minLag; lag < bestLag; lag++) if (corr[lag] > best * 0.9 && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) { bestLag = lag; break }
  const a = corr[bestLag - 1] ?? 0, b = corr[bestLag], c = corr[bestLag + 1] ?? 0, d = a - 2 * b + c
  const shift = d ? (a - c) / (2 * d) : 0
  return rate / (bestLag + shift)
}
export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440)
export const midiToHz = (m: number) => 440 * 2 ** ((m - 69) / 12)
/** Khoảng cách cao độ không tính quãng tám (nam nữ hát cùng bài đều chấm được), đơn vị nửa cung, 0–6. */
export const pcDist = (a: number, b: number) => { const d = (((a - b) % 12) + 12) % 12; return Math.min(d, 12 - d) }
