import { describe, expect, it } from 'vitest'
import { bigRoad } from '../src/games/rounds/Road'
describe('cầu bò Rồng Hổ', () => {
  it('cùng bên đi xuống, đổi bên sang cột mới, hòa ghi vào ô trước', () => {
    const c = bigRoad(['r', 'r', 'd', 'h', 'r', 'r', 'r'])
    expect(c.map((x) => [x.c, x.r, x.w])).toEqual([[0, 0, 'r'], [0, 1, 'r'], [1, 0, 'h'], [2, 0, 'r'], [2, 1, 'r'], [2, 2, 'r']])
    expect(c[1].ties).toBe(1)
  })
  it('cột đầy 6 ô thì rẽ ngang', () => {
    const c = bigRoad(Array(8).fill('h'))
    expect(c.slice(5).map((x) => [x.c, x.r])).toEqual([[0, 5], [1, 5], [2, 5]])
  })
})
