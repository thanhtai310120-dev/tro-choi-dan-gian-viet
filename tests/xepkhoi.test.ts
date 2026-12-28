import { describe, expect, it } from 'vitest'
import { anyFit, deal, empty, fits, N, place, type Piece } from '../src/games/xepkhoi/logic'
const bar: Piece = { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: 1, w: 4, h: 1 }
describe('xếp khối', () => {
  it('đầy một hàng thì nổ và được điểm', () => {
    const b = empty(); for (let x = 0; x < 4; x++) b[x] = 0
    const r = place(b, bar, 4, 0, 0)
    expect(r.lines).toBe(1); expect(r.board.slice(0, N).every((c) => c === null)).toBe(true); expect(r.points).toBe(4 + 10)
  })
  it('không đặt chồng hoặc ra ngoài bảng', () => { const b = empty(); b[0] = 2; expect(fits(b, bar, 0, 0)).toBe(false); expect(fits(b, bar, 5, 0)).toBe(false); expect(fits(b, bar, 4, 0)).toBe(true) })
  it('chia khối mới luôn có ít nhất một khối đặt được khi bảng trống', () => { for (let k = 0; k < 50; k++) expect(deal(empty()).some((p) => anyFit(empty(), p))).toBe(true) })
})
