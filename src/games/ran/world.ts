/** Rắn Săn Mồi .io: luật di chuyển, mồi, va chạm và rắn máy. Không phụ thuộc mạng hay giao diện. */
export const ARENA = 2400, SEG = 7, BASE_LEN = 24, FOODS = 520
export const COLORS = ['#ffd23a', '#ff4d5e', '#3ad07a', '#3a8aff', '#a85aff', '#ff9a2a', '#2ad0d0', '#ff7ac8', '#c8e04a', '#ffffff']

export interface Snake { id: string; name: string; col: number; x: number; y: number; a: number; target: number; boost: boolean; len: number; body: number[]; bot?: boolean; dead?: boolean; best?: number; born: number }
export interface Food { x: number; y: number; v: number; c: number }

const hash = (n: number) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
/** Mồi thứ i ở thế hệ g: vị trí cố định theo số, mọi máy tính ra cùng một chỗ mà không cần gửi qua mạng. */
export const foodAt = (i: number, g: number): Food => ({ x: 40 + hash(i * 7919 + g * 104729 + 1) * (ARENA - 80), y: 40 + hash(i * 6271 + g * 130363 + 2) * (ARENA - 80), v: 1, c: Math.floor(hash(i * 31 + g) * 8) })

export function spawn(id: string, name: string, col: number, rnd = Math.random, bot = false): Snake {
  const x = 300 + rnd() * (ARENA - 600), y = 300 + rnd() * (ARENA - 600), a = rnd() * Math.PI * 2
  const body: number[] = []
  for (let k = 0; k < BASE_LEN; k++) body.push(x - Math.cos(a) * k * SEG, y - Math.sin(a) * k * SEG)
  return { id, name, col, x, y, a, target: a, boost: false, len: BASE_LEN, body, bot, born: Date.now() }
}
export const radius = (s: Snake) => Math.min(22, 7 + Math.sqrt(s.len) * 0.55)
export const score = (s: Snake) => Math.round((s.len - BASE_LEN) * 4) + 10

/** Một khung hình: quay đầu về hướng muốn đi (có giới hạn), tiến lên, cập nhật thân. Tăng tốc thì tốn chiều dài. */
export function move(s: Snake) {
  let d = s.target - s.a; d = Math.atan2(Math.sin(d), Math.cos(d))
  const turn = 0.11 - Math.min(0.06, s.len / 4000)
  s.a += Math.max(-turn, Math.min(turn, d))
  const boost = s.boost && s.len > BASE_LEN + 4, sp = boost ? 5.2 : 2.7
  s.x += Math.cos(s.a) * sp; s.y += Math.sin(s.a) * sp
  if (boost) s.len -= 0.12
  // Thân: các đốt cách đều SEG phía sau đầu.
  const pts = [s.x, s.y]
  let px = s.x, py = s.y, need = Math.round(s.len)
  for (let i = 0; i < s.body.length && pts.length / 2 < need; i += 2) {
    const bx = s.body[i], by = s.body[i + 1], dx = bx - px, dy = by - py, dist = Math.hypot(dx, dy)
    if (dist < SEG) continue
    const t = SEG / dist; px += dx * t; py += dy * t; pts.push(px, py); i -= 2
  }
  while (pts.length / 2 < need) { const n = pts.length; pts.push(pts[n - 2] - Math.cos(s.a) * SEG * 0.5, pts[n - 1] - Math.sin(s.a) * SEG * 0.5) }
  s.body = pts
}

/** Đầu rắn s đâm vào tường hoặc thân rắn khác? */
export function crashed(s: Snake, others: Snake[]): boolean {
  const r = radius(s)
  if (s.x < r || s.y < r || s.x > ARENA - r || s.y > ARENA - r) return true
  for (const o of others) {
    if (o.id === s.id || o.dead) continue
    const ro = radius(o), lim = (r * 0.6 + ro) ** 2
    if (Math.abs(o.x - s.x) > 600 || Math.abs(o.y - s.y) > 600) { if (o.body.length < 200) continue }
    for (let i = 2; i < o.body.length; i += 2) { const dx = o.body[i] - s.x, dy = o.body[i + 1] - s.y; if (dx * dx + dy * dy < lim) return true }
  }
  return false
}

/** Rắn máy: đi tìm mồi gần nhất, tránh tường và thân rắn phía trước. */
export function botThink(s: Snake, foods: Food[], others: Snake[], rnd = Math.random) {
  let best = -1, bd = 1e9
  for (let i = 0; i < foods.length; i += 3) { const f = foods[i]; if (!f) continue; const d = (f.x - s.x) ** 2 + (f.y - s.y) ** 2; if (d < bd) { bd = d; best = i } }
  let want = best >= 0 ? Math.atan2(foods[best].y - s.y, foods[best].x - s.x) : s.a
  const danger = (ang: number) => {
    const lx = s.x + Math.cos(ang) * 70, ly = s.y + Math.sin(ang) * 70
    if (lx < 60 || ly < 60 || lx > ARENA - 60 || ly > ARENA - 60) return true
    for (const o of others) { if (o.id === s.id || o.dead) continue; for (let i = 0; i < o.body.length; i += 4) if ((o.body[i] - lx) ** 2 + (o.body[i + 1] - ly) ** 2 < 900) return true }
    return false
  }
  if (danger(want)) { for (const off of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6]) if (!danger(s.a + off)) { want = s.a + off; break } }
  s.target = want + (rnd() - 0.5) * 0.15
  s.boost = s.len > 60 && rnd() < 0.01
}

/** Ăn mồi trong tầm miệng. Trả về chỉ số mồi đã ăn. */
export function eat(s: Snake, foods: (Food | null)[]): number[] {
  const r = radius(s) + 10, got: number[] = []
  for (let i = 0; i < foods.length; i++) { const f = foods[i]; if (!f) continue; if ((f.x - s.x) ** 2 + (f.y - s.y) ** 2 < r * r) { got.push(i); s.len += f.v } }
  return got
}
/** Rắn chết rơi thành mồi dọc theo thân. */
export const remains = (s: Snake): Food[] => { const out: Food[] = []; for (let i = 0; i < s.body.length; i += 6) out.push({ x: s.body[i] + (Math.random() - 0.5) * 10, y: s.body[i + 1] + (Math.random() - 0.5) * 10, v: 2.2, c: s.col % 8 }); return out }
