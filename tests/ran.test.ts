import { describe, expect, it } from 'vitest'
import { ARENA, botThink, crashed, eat, FOODS, foodAt, move, remains, spawn, type Food } from '../src/games/ran/world'
describe('rắn săn mồi', () => {
  it('mồi giống nhau trên mọi máy (theo số), nằm trong sân', () => { const a = foodAt(5, 2), b = foodAt(5, 2); expect(a).toEqual(b); expect(a.x).toBeGreaterThan(0); expect(a.x).toBeLessThan(ARENA) })
  it('rắn máy tự chơi: ăn được mồi, lớn lên, có lúc va chạm, không lỗi số', () => {
    let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const foods: (Food | null)[] = Array.from({ length: FOODS }, (_, i) => foodAt(i, 0)), gen = Array(FOODS).fill(0)
    let snakes = Array.from({ length: 8 }, (_, k) => spawn('b' + k, 'Máy', k, rnd, true)), deaths = 0, maxLen = 0
    for (let f = 0; f < 60 * 90; f++) {
      for (const s of snakes) { if (f % 6 === 0) botThink(s, foods as Food[], snakes, rnd); move(s); for (const i of eat(s, foods)) { gen[i]++; foods[i] = i < FOODS ? foodAt(i, gen[i]) : null } }
      for (const s of snakes) if (crashed(s, snakes)) { s.dead = true; deaths++; foods.push(...remains(s)) }
      snakes = snakes.map((s, k) => (s.dead ? spawn('b' + k + f, 'Máy', k, rnd, true) : s))
      for (const s of snakes) { expect(Number.isFinite(s.x + s.y)).toBe(true); maxLen = Math.max(maxLen, s.len) }
    }
    expect(maxLen).toBeGreaterThan(40); expect(deaths).toBeLessThan(60)
  })
})
