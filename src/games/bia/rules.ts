/** Luật 8 bi rút gọn: bi đầu tiên rơi quyết định nhóm (trơn 1–7, sọc 9–15); dọn hết nhóm rồi đánh bi 8 để thắng. */
import { groupOf, H, R, W, type Ball, type Group, type StepEvents } from './physics'

export interface Table { turn: 0 | 1; groups: [Group | null, Group | null]; winner: 0 | 1 | null; note: string; shots: number }
export const newTable = (first: 0 | 1 = 0): Table => ({ turn: first, groups: [null, null], winner: null, note: '', shots: 0 })

const other = (g: Group): Group => (g === 'tron' ? 'soc' : 'tron')
const left = (bs: Ball[], g: Group) => bs.filter((b) => !b.in && groupOf(b.n) === g).length
export const GROUP_NAME: Record<Group, string> = { tron: 'bi trơn (1–7)', soc: 'bi sọc (9–15)' }

/** Những bi người đang đánh được phép nhắm. */
export function targets(t: Table, bs: Ball[], who: 0 | 1): number[] {
  const g = t.groups[who]
  if (!g) return bs.filter((b) => !b.in && b.n !== 0 && b.n !== 8).map((b) => b.n)
  return left(bs, g) ? bs.filter((b) => !b.in && groupOf(b.n) === g).map((b) => b.n) : [8]
}

/** Đặt lại bi cái khi rơi lỗ: chỗ trống gần điểm phát bóng nhất. */
export function respot(bs: Ball[]) {
  const c = bs[0]; c.in = false; c.vx = c.vy = 0
  for (let k = 0; k < 40; k++) {
    const x = W / 2 + ((k % 7) - 3) * 3 * R, y = H * 0.75 + Math.floor(k / 7) * 3 * R
    if (bs.every((b) => b === c || b.in || Math.hypot(b.x - x, b.y - y) > 2.2 * R)) { c.x = x; c.y = y; return }
  }
  c.x = W / 2; c.y = H * 0.75
}

export function judge(t0: Table, bs: Ball[], ev: StepEvents, names: [string, string]): Table {
  const t: Table = { ...t0, groups: [...t0.groups] as Table['groups'], shots: t0.shots + 1 }
  const me = t.turn, op = (1 - me) as 0 | 1, myG = t.groups[me]
  const cueIn = ev.potted.includes(0), eight = ev.potted.includes(8)
  const cleared = myG ? left(bs, myG) === 0 && !ev.potted.some((n) => groupOf(n) === myG && false) : false
  const wrongFirst = ev.firstHit === null || (myG ? (cleared ? ev.firstHit !== 8 : groupOf(ev.firstHit) !== myG) : ev.firstHit === 8)
  const foul = cueIn || wrongFirst
  if (eight) {
    // Bi 8 rơi: thắng nếu đã dọn sạch nhóm trước cú đánh này và không phạm lỗi; còn lại là thua.
    const clearedBefore = myG !== null && bs.filter((b) => groupOf(b.n) === myG).every((b) => b.in) && !ev.potted.some((n) => groupOf(n) === myG)
    const win = clearedBefore && !foul && t0.shots > 0
    t.winner = win ? me : op
    t.note = win ? `🎱 ${names[me]} đưa bi 8 vào lỗ và thắng!` : `💥 ${names[me]} làm rơi bi 8 ${cueIn ? 'kèm bi cái ' : ''}sai lúc, ${names[op]} thắng!`
    return t
  }
  if (!myG && !foul) {
    const first = ev.potted.find((n) => groupOf(n))
    if (first !== undefined) { const g = groupOf(first)!; t.groups[me] = g; t.groups[op] = other(g) }
  }
  const g = t.groups[me], ownIn = g ? ev.potted.some((n) => groupOf(n) === g) : false
  if (cueIn) respot(bs)
  if (foul) {
    t.turn = op
    t.note = cueIn ? `⚠️ ${names[me]} để bi cái rơi lỗ, mất lượt.` : ev.firstHit === null ? `⚠️ ${names[me]} không chạm bi nào, mất lượt.` : `⚠️ ${names[me]} chạm sai bi trước, mất lượt.`
  } else if (ownIn) {
    t.note = `✅ ${names[me]} vào bi, đánh tiếp!${!t0.groups[me] && g ? ` (${names[me]} nhận ${GROUP_NAME[g]})` : ''}`
  } else {
    t.turn = op; t.note = `${names[me]} không vào bi. Tới lượt ${names[op]}.`
  }
  return t
}
