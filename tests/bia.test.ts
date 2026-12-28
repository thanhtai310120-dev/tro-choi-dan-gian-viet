import { it, expect } from 'vitest'
import { rack, step, moving, botShot, shoot } from '../src/games/bia/physics'
import { newTable, judge, targets } from '../src/games/bia/rules'
it('bi-a: máy đánh với máy luôn kết thúc ván, máy giỏi thắng nhiều hơn', () => {
  let shotsTot = 0, frames = 0, wins = [0, 0], unfinished = 0
  for (let g = 0; g < 60; g++) {
    const bs = rack(); let t = newTable((g % 2) as 0 | 1)
    let guard = 0
    while (t.winner === null && guard++ < 200) {
      const noise = t.turn === 0 ? 0.01 : 0.03
      const s = t.shots === 0 ? { dx: (Math.random() - 0.5) * 0.1, dy: -1, power: 1 } : botShot(bs, targets(t, bs, t.turn), noise)
      shoot(bs, s.dx, s.dy, s.power)
      const ev = { firstHit: null as number | null, potted: [] as number[], cushions: 0 }
      let f = 0; do { step(bs, ev); f++ } while (moving(bs) && f < 3000)
      frames += f
      t = judge(t, bs, ev, ['A', 'B'])
    }
    if (t.winner === null) unfinished++; else wins[t.winner]++
    shotsTot += t.shots
  }
  expect(wins[0]).toBeGreaterThan(wins[1]); expect(shotsTot / 60).toBeLessThan(80); expect(frames).toBeGreaterThan(0)
  expect(unfinished).toBeLessThan(10)
})
