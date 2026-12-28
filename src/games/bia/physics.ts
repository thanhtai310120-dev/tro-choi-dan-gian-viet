/** Vật lý bàn bi-a 8 bi (bàn dựng dọc 500×1000) và máy tính nước đánh. Không phụ thuộc giao diện để dễ kiểm thử. */
export const W = 500, H = 1000, R = 14
export const POCKETS = [[6, 6], [W - 6, 6], [-4, H / 2], [W + 4, H / 2], [6, H - 6], [W - 6, H - 6]] as const
const POCKET_R = 27, FRICTION = 0.986, MIN = 0.04, SUB = 4

export interface Ball { n: number; x: number; y: number; vx: number; vy: number; in: boolean }
export type Group = 'tron' | 'soc'
export const groupOf = (n: number): Group | null => (n >= 1 && n <= 7 ? 'tron' : n >= 9 ? 'soc' : null)

export function rack(): Ball[] {
  // Thứ tự xếp: bi 8 ở giữa hàng 3, hai góc cuối một trơn một sọc.
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15]
  const out: Ball[] = [{ n: 0, x: W / 2, y: H * 0.75, vx: 0, vy: 0, in: false }]
  let k = 0
  for (let r = 0; r < 5; r++) for (let i = 0; i <= r; i++) {
    out.push({ n: order[k++], x: W / 2 + (i - r / 2) * (2 * R + 0.6), y: H * 0.3 - r * (2 * R + 0.6) * 0.866, vx: 0, vy: 0, in: false })
  }
  return out
}

export interface StepEvents { firstHit: number | null; potted: number[]; cushions: number }
export const moving = (bs: Ball[]) => bs.some((b) => !b.in && (Math.abs(b.vx) > MIN || Math.abs(b.vy) > MIN))

/** Chạy một khung hình (khoảng 1/60 giây). Ghi lại bi chạm đầu tiên và bi rơi lỗ. */
export function step(bs: Ball[], ev: StepEvents) {
  for (let s = 0; s < SUB; s++) {
    for (const b of bs) { if (b.in) continue; b.x += b.vx / SUB; b.y += b.vy / SUB }
    // Va chạm giữa các bi (khối lượng bằng nhau).
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j]; if (a.in || b.in) continue
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy
      if (d2 >= 4 * R * R || d2 === 0) continue
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = 2 * R - d
      a.x -= nx * over / 2; a.y -= ny * over / 2; b.x += nx * over / 2; b.y += ny * over / 2
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
      if (rel <= 0) continue
      const imp = rel * 0.97
      a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny
      if (ev.firstHit === null) { if (a.n === 0) ev.firstHit = b.n; else if (b.n === 0) ev.firstHit = a.n }
    }
    for (const b of bs) {
      if (b.in) continue
      if (POCKETS.some(([px, py]) => (b.x - px) ** 2 + (b.y - py) ** 2 < POCKET_R ** 2)) { b.in = true; b.vx = b.vy = 0; ev.potted.push(b.n); continue }
      if (b.x < R) { b.x = R; b.vx = -b.vx * 0.82; ev.cushions++ } else if (b.x > W - R) { b.x = W - R; b.vx = -b.vx * 0.82; ev.cushions++ }
      if (b.y < R) { b.y = R; b.vy = -b.vy * 0.82; ev.cushions++ } else if (b.y > H - R) { b.y = H - R; b.vy = -b.vy * 0.82; ev.cushions++ }
    }
  }
  for (const b of bs) {
    if (b.in) continue
    b.vx *= FRICTION; b.vy *= FRICTION
    if (Math.hypot(b.vx, b.vy) < MIN * 3) { b.vx = 0; b.vy = 0 }
  }
}

/** Điểm đầu tiên bi cái chạm vào một bi khác theo hướng (dx, dy), để vẽ đường ngắm. */
export function aimHit(bs: Ball[], dx: number, dy: number): { x: number; y: number; ball: Ball | null } {
  const c = bs[0], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len
  let best = Infinity, hit: Ball | null = null
  for (const b of bs) {
    if (b.n === 0 || b.in) continue
    const px = b.x - c.x, py = b.y - c.y, t = px * ux + py * uy
    if (t <= 0) continue
    const d2 = px * px + py * py - t * t
    if (d2 > 4 * R * R) continue
    const tt = t - Math.sqrt(4 * R * R - d2)
    if (tt < best) { best = tt; hit = b }
  }
  if (!hit) {
    const tx = ux > 0 ? (W - R - c.x) / ux : ux < 0 ? (R - c.x) / ux : Infinity, ty = uy > 0 ? (H - R - c.y) / uy : uy < 0 ? (R - c.y) / uy : Infinity
    best = Math.min(tx, ty)
  }
  return { x: c.x + ux * best, y: c.y + uy * best, ball: hit }
}

function clear(bs: Ball[], ax: number, ay: number, bx: number, by: number, skip: number[]) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1
  return bs.every((b) => {
    if (b.in || skip.includes(b.n)) return true
    const t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / L2))
    return (b.x - ax - t * dx) ** 2 + (b.y - ay - t * dy) ** 2 > (2 * R - 1) ** 2
  })
}

/** Máy chọn nước đánh: thử mọi bi của mình với mọi lỗ, chọn góc dễ nhất; sai số theo độ khó. */
export function botShot(bs: Ball[], targets: number[], noise: number, rnd = Math.random): { dx: number; dy: number; power: number } {
  const c = bs[0]
  let best: { dx: number; dy: number; power: number; score: number } | null = null
  for (const n of targets) {
    const t = bs.find((b) => b.n === n && !b.in); if (!t) continue
    for (const [px, py] of POCKETS) {
      const tx = px - t.x, ty = py - t.y, tl = Math.hypot(tx, ty), ux = tx / tl, uy = ty / tl
      const gx = t.x - ux * 2 * R, gy = t.y - uy * 2 * R, ax = gx - c.x, ay = gy - c.y, al = Math.hypot(ax, ay)
      const cos = (ax * ux + ay * uy) / al
      if (cos < 0.25) continue
      if (!clear(bs, c.x, c.y, gx, gy, [0, n]) || !clear(bs, t.x, t.y, px, py, [0, n])) continue
      const score = cos * 2 - (al + tl) / 900
      const power = Math.min(1, Math.max(0.25, (al + tl / (cos * cos)) / 1100))
      if (!best || score > best.score) best = { dx: ax, dy: ay, power, score }
    }
  }
  if (!best) {
    // Không có đường đẹp: đánh thẳng vào bi gần nhất của mình cho chạm hợp lệ.
    const t = bs.filter((b) => targets.includes(b.n) && !b.in).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0]
    best = t ? { dx: t.x - c.x, dy: t.y - c.y, power: 0.55, score: 0 } : { dx: 0, dy: -1, power: 0.5, score: 0 }
  }
  const a = Math.atan2(best.dy, best.dx) + (rnd() - 0.5) * 2 * noise
  return { dx: Math.cos(a), dy: Math.sin(a), power: Math.min(1, best.power * (0.92 + rnd() * 0.16)) }
}

export const MAX_SPEED = 34
export function shoot(bs: Ball[], dx: number, dy: number, power: number) {
  const l = Math.hypot(dx, dy) || 1, v = MAX_SPEED * Math.max(0.05, Math.min(1, power))
  bs[0].vx = (dx / l) * v; bs[0].vy = (dy / l) * v
}
