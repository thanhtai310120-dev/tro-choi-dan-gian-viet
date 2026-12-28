/** Vật lý Hợp Trái Cây: trái rơi trong hũ, va chạm vòng tròn, hai trái cùng loại chạm nhau thì gộp. Hàm thuần để kiểm thử. */
export const W = 360, H = 560, LINE = 92
export const FRUITS = [
  { e: '🍒', r: 15, c: '#e8314a' }, { e: '🍓', r: 20, c: '#ff4d6a' }, { e: '🍇', r: 26, c: '#8a4ad0' }, { e: '🍊', r: 32, c: '#ff9a2a' },
  { e: '🍎', r: 39, c: '#e83a2a' }, { e: '🍐', r: 46, c: '#b8d040' }, { e: '🍑', r: 54, c: '#ffb08a' }, { e: '🍍', r: 62, c: '#ffd23a' },
  { e: '🍈', r: 72, c: '#9ae06a' }, { e: '🍉', r: 84, c: '#3ab04a' },
]
export const POINTS = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55]
export interface Fruit { id: number; k: number; x: number; y: number; vx: number; vy: number; age: number }
export interface World { fruits: Fruit[]; next: number; score: number; over: boolean; danger: number; merges: { x: number; y: number; k: number; t: number }[] }
export const newWorld = (): World => ({ fruits: [], next: 1, score: 0, over: false, danger: 0, merges: [] })

export function drop(w: World, k: number, x: number) {
  const r = FRUITS[k].r
  w.fruits.push({ id: w.next++, k, x: Math.max(r, Math.min(W - r, x)), y: r + 8, vx: 0, vy: 0, age: 0 })
}

/** Một khung hình (1/60 giây). */
export function step(w: World) {
  if (w.over) return
  const SUB = 3
  for (let s = 0; s < SUB; s++) {
    for (const f of w.fruits) { f.vy += 0.42 / SUB; f.vx *= 0.998; f.vy *= 0.998; f.x += f.vx / SUB; f.y += f.vy / SUB }
    for (let it = 0; it < 3; it++) {
      const gone = new Set<number>()
      for (let i = 0; i < w.fruits.length; i++) for (let j = i + 1; j < w.fruits.length; j++) {
        const a = w.fruits[i], b = w.fruits[j]; if (gone.has(a.id) || gone.has(b.id)) continue
        const ra = FRUITS[a.k].r, rb = FRUITS[b.k].r, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, R = ra + rb
        if (d2 >= R * R) continue
        const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d
        if (a.k === b.k) {
          // Gộp: hai trái biến thành một trái lớn hơn ở giữa (hai quả dưa hấu thì nổ mất, ăn điểm lớn).
          gone.add(a.id); gone.add(b.id)
          const k = a.k + 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
          w.score += k < FRUITS.length ? POINTS[k] : 100
          w.merges.push({ x: mx, y: my, k: Math.min(k, FRUITS.length - 1), t: 0 })
          if (k < FRUITS.length) w.fruits.push({ id: w.next++, k, x: mx, y: my, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2 - 0.5, age: 30 })
          continue
        }
        const over = R - d, ma = ra * ra, mb = rb * rb, sa = mb / (ma + mb), sb = ma / (ma + mb)
        a.x -= nx * over * sa; a.y -= ny * over * sa; b.x += nx * over * sb; b.y += ny * over * sb
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (rel < 0) { const imp = -1.15 * rel; a.vx -= imp * nx * sa; a.vy -= imp * ny * sa; b.vx += imp * nx * sb; b.vy += imp * ny * sb }
      }
      if (gone.size) w.fruits = w.fruits.filter((f) => !gone.has(f.id))
      for (const f of w.fruits) {
        const r = FRUITS[f.k].r
        if (f.x < r) { f.x = r; f.vx = Math.abs(f.vx) * 0.3 }
        if (f.x > W - r) { f.x = W - r; f.vx = -Math.abs(f.vx) * 0.3 }
        if (f.y > H - r) { f.y = H - r; f.vy = -Math.abs(f.vy) * 0.2; f.vx *= 0.96 }
      }
    }
  }
  for (const f of w.fruits) f.age++
  for (const m of w.merges) m.t++
  w.merges = w.merges.filter((m) => m.t < 24)
  // Trái đã nằm yên mà vẫn vượt vạch đỏ quá 2 giây thì thua.
  const high = w.fruits.some((f) => f.age > 60 && f.y - FRUITS[f.k].r < LINE && Math.abs(f.vy) < 1)
  w.danger = high ? w.danger + 1 : 0
  if (w.danger > 120) w.over = true
}

/** Trái tiếp theo: chỉ ra 5 loại nhỏ nhất, loại nhỏ ra nhiều hơn. */
export function nextKind(rnd = Math.random) { const x = rnd(); return x < 0.3 ? 0 : x < 0.55 ? 1 : x < 0.75 ? 2 : x < 0.9 ? 3 : 4 }
