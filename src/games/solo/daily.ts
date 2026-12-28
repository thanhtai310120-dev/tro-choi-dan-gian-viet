/** Tiện ích cho các trò chơi một mình: ngày theo giờ Việt Nam, đếm lượt trong ngày, lưu tiến độ trên máy. */
export const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10).replace(/-/g, '')

export function store<T>(key: string, init: T) {
  const read = (): T => { try { const v = localStorage.getItem(key); return v ? { ...init, ...JSON.parse(v) } : init } catch { return init } }
  const write = (v: T) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* trình duyệt chặn lưu */ } }
  return { read, write }
}

/** Đếm số lần đã dùng trong ngày (tự về 0 khi sang ngày mới). */
export function dailyCounter(key: string) {
  const s = store(key, { day: '', n: 0 })
  return {
    used: () => { const v = s.read(); return v.day === today() ? v.n : 0 },
    add: (k = 1) => { const v = s.read(), n = (v.day === today() ? v.n : 0) + k; s.write({ day: today(), n }); return n },
  }
}

export const shuffle = <T,>(a: T[], rnd = Math.random) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
export const vn = (n: number) => n.toLocaleString('vi-VN')
