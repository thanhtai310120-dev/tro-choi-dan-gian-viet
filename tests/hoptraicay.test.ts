import { describe, expect, it } from 'vitest'
import { drop, FRUITS, H, newWorld, nextKind, step, W } from '../src/games/hoptraicay/physics'
describe('hợp trái cây', () => {
  it('hai trái giống nhau chạm thì gộp thành trái lớn hơn và có điểm', () => {
    const w = newWorld(); drop(w, 2, 100); for (let i = 0; i < 90; i++) step(w); drop(w, 2, 104); for (let i = 0; i < 120; i++) step(w)
    expect(w.fruits.length).toBe(1); expect(w.fruits[0].k).toBe(3); expect(w.score).toBe(10)
  })
  it('thả ngẫu nhiên: trái luôn nằm trong hũ, không lỗi số, cuối cùng tràn hũ', () => {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const w = newWorld(); let frames = 0
    while (!w.over && frames < 60 * 60 * 20) { if (frames % 40 === 0) drop(w, nextKind(rnd), rnd() * W); step(w); frames++
      for (const f of w.fruits) { expect(Number.isFinite(f.x + f.y)).toBe(true); expect(f.x).toBeGreaterThanOrEqual(FRUITS[f.k].r - 2); expect(f.y).toBeLessThanOrEqual(H - FRUITS[f.k].r + 2) } }
    expect(w.over).toBe(true); expect(w.score).toBeGreaterThan(100)
  })
})
