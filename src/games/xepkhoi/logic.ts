/** Luật Xếp Khối: bảng 8×8, đặt khối, đầy hàng hoặc cột thì nổ. Hàm thuần để kiểm thử. */
export const N = 8
export type Board = (number | null)[] // màu (chỉ số) hoặc trống
export interface Piece { cells: [number, number][]; color: number; w: number; h: number }

const S = (rows: string[]): [number, number][] => rows.flatMap((r, y) => [...r].map((c, x) => (c === 'x' ? [x, y] as [number, number] : null)).filter(Boolean) as [number, number][])
const SHAPES: [number, number][][] = [
  ['x'], ['xx'], ['x', 'x'], ['xxx'], ['x', 'x', 'x'], ['xxxx'], ['x', 'x', 'x', 'x'], ['xxxxx'], ['x', 'x', 'x', 'x', 'x'],
  ['xx', 'xx'], ['xxx', 'xxx', 'xxx'], ['xxx', 'xxx'], ['xx', 'xx', 'xx'],
  ['x.', 'x.', 'xx'], ['.x', '.x', 'xx'], ['xx', 'x.', 'x.'], ['xx', '.x', '.x'], ['xxx', 'x..'], ['xxx', '..x'], ['x..', 'xxx'], ['..x', 'xxx'],
  ['xxx', '.x.'], ['.x.', 'xxx'], ['x.', 'xx', 'x.'], ['.x', 'xx', '.x'],
  ['xx.', '.xx'], ['.xx', 'xx.'], ['x.', 'xx', '.x'], ['.x', 'xx', 'x.'],
  ['x.', 'xx'], ['.x', 'xx'], ['xx', 'x.'], ['xx', '.x'],
  ['x..', 'x..', 'xxx'], ['..x', '..x', 'xxx'], ['xxx', 'x..', 'x..'], ['xxx', '..x', '..x'],
].map((r) => S(r as string[]))
export const COLORS = 7

export const empty = (): Board => Array(N * N).fill(null)
export function makePiece(rnd = Math.random): Piece {
  const cells = SHAPES[Math.floor(rnd() * SHAPES.length)]
  return { cells, color: Math.floor(rnd() * COLORS), w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 }
}
export const fits = (b: Board, p: Piece, gx: number, gy: number) => p.cells.every(([x, y]) => { const X = gx + x, Y = gy + y; return X >= 0 && Y >= 0 && X < N && Y < N && b[Y * N + X] === null })
export const anyFit = (b: Board, p: Piece) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(b, p, x, y)) return true; return false }

/** Bộ 3 khối mới, cố gắng để ít nhất một khối đặt vừa. */
export function deal(b: Board, rnd = Math.random): Piece[] {
  let set: Piece[] = []
  for (let k = 0; k < 30; k++) { set = [makePiece(rnd), makePiece(rnd), makePiece(rnd)]; if (set.some((p) => anyFit(b, p))) break }
  return set
}

export interface PlaceResult { board: Board; cleared: number[]; lines: number; points: number }
/** Đặt khối và nổ hàng/cột đầy. combo: số lần nổ liên tiếp trước đó. */
export function place(b: Board, p: Piece, gx: number, gy: number, combo: number): PlaceResult {
  const nb = b.slice()
  for (const [x, y] of p.cells) nb[(gy + y) * N + gx + x] = p.color
  const rows: number[] = [], cols: number[] = []
  for (let i = 0; i < N; i++) {
    if ([...Array(N)].every((_, k) => nb[i * N + k] !== null)) rows.push(i)
    if ([...Array(N)].every((_, k) => nb[k * N + i] !== null)) cols.push(i)
  }
  const cleared = new Set<number>()
  for (const r of rows) for (let k = 0; k < N; k++) cleared.add(r * N + k)
  for (const c of cols) for (let k = 0; k < N; k++) cleared.add(k * N + c)
  for (const i of cleared) nb[i] = null
  const lines = rows.length + cols.length
  const points = p.cells.length + (lines ? lines * 10 * lines * (1 + combo) : 0)
  return { board: nb, cleared: [...cleared], lines, points }
}
