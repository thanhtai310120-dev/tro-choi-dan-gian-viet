/** Cờ Tỷ Phú: đổ xúc xắc đi quanh bàn 20 ô mang tên các tỉnh thành, mua đất, thu tiền thuê, xây nhà. Tiền trong ván là tiền ảo của ván; xu chỉ dùng để cược thắng thua. */
import { BOT_MS, clampInt, finish, Illegal, say, type BaseState, type Engine, type Seat } from './core/types'

export type Kind = 'start' | 'prop' | 'ga' | 'chance' | 'tax' | 'visit' | 'park' | 'jail'
export interface Cell { name: string; kind: Kind; price?: number; color?: string }
const P = (name: string, price: number, color: string): Cell => ({ name, kind: 'prop', price, color })
export const BOARD: Cell[] = [
  { name: 'Bắt đầu', kind: 'start' }, P('Cao Bằng', 600, '#8a5a2b'), { name: 'Cơ hội', kind: 'chance' }, P('Lạng Sơn', 600, '#8a5a2b'), { name: 'Ga Hà Nội', kind: 'ga', price: 2000 },
  { name: 'Thăm tù', kind: 'visit' }, P('Huế', 1000, '#d4a024'), P('Hội An', 1000, '#d4a024'), { name: 'Thuế', kind: 'tax' }, P('Đà Lạt', 1400, '#1f7a5a'),
  { name: 'Bãi đỗ xe', kind: 'park' }, P('Nha Trang', 1400, '#1f7a5a'), { name: 'Cơ hội', kind: 'chance' }, P('Vũng Tàu', 1800, '#2a6ad0'), { name: 'Ga Sài Gòn', kind: 'ga', price: 2000 },
  { name: 'Vào tù', kind: 'jail' }, P('Cần Thơ', 1800, '#2a6ad0'), P('Hạ Long', 2400, '#c8102e'), P('Hà Nội', 2800, '#c8102e'), P('Sài Gòn', 3000, '#c8102e'),
]
const START_MONEY = 15000, PASS = 2000, TAX = 1000, JAIL = 5, MAX_HOUSE = 3
const HOUSE_MULT = [1, 5, 12, 20]
const CARDS: { t: string; money?: number; each?: number; to?: number; back?: number; jail?: boolean }[] = [
  { t: '🧧 Được lì xì 1.500', money: 1500 }, { t: '🛵 Xe hỏng, sửa mất 1.000', money: -1000 }, { t: '🎂 Sinh nhật bạn: mỗi người tặng 500', each: 500 },
  { t: '🍜 Bao cả bàn ăn phở: trả mỗi người 300', each: -300 }, { t: '🚀 Tiến thẳng về ô Bắt đầu', to: 0 }, { t: '↩️ Lùi lại 3 ô', back: 3 },
  { t: '🚓 Vượt đèn đỏ, vào tù', jail: true }, { t: '🏆 Trúng giải ô chữ: 2.000', money: 2000 }, { t: '🏥 Đi khám răng: 800', money: -800 }, { t: '✈️ Bay ra Hà Nội', to: 18 },
]

export interface TPState extends BaseState {
  game: 'typhu'
  turn: number
  phase: 'roll' | 'buy' | 'build'
  dice: [number, number] | null
  pos: number[]
  money: number[]
  owner: number[]
  houses: number[]
  out: boolean[]
  jail: number[]
  turns: number
  card: string | null
}
export type TPMove = { roll: true } | { buy: true } | { skip: true } | { build: true }

const groupCells = (color: string) => BOARD.map((c, i) => (c.color === color ? i : -1)).filter((i) => i >= 0)
export const ownsSet = (s: TPState, cell: number, who: number) => { const c = BOARD[cell]; return !!c.color && groupCells(c.color).every((i) => s.owner[i] === who) }
export function rent(s: TPState, cell: number): number {
  const c = BOARD[cell], o = s.owner[cell]
  if (o < 0) return 0
  if (c.kind === 'ga') { const n = BOARD.filter((b, i) => b.kind === 'ga' && s.owner[i] === o).length; return n === 2 ? 800 : 300 }
  const base = Math.round((c.price ?? 0) * 0.12)
  return s.houses[cell] ? base * HOUSE_MULT[s.houses[cell]] : ownsSet(s, cell, o) ? base * 2 : base
}
export const houseCost = (cell: number) => Math.round((BOARD[cell].price ?? 0) * 0.5)
export const worth = (s: TPState, i: number) => s.money[i] + BOARD.reduce((a, c, k) => a + (s.owner[k] === i ? (c.price ?? 0) + s.houses[k] * houseCost(k) : 0), 0)
const live = (s: TPState) => s.seats.map((_, i) => i).filter((i) => !s.out[i])
const timeFor = (s: TPState, seat: number, human: number) => (s.seats[seat].bot ? BOT_MS() + 500 : human * 1000)

function next(s: TPState, now: number): TPState {
  let t: TPState = { ...s, turns: s.turns + 1, card: null }
  if (live(t).length <= 1 || t.turns >= Number(t.settings.rounds) * t.seats.length) return end(t, now)
  let k = t.turn
  for (let n = 0; n < t.seats.length; n++) {
    k = (k + 1) % t.seats.length
    if (t.out[k]) continue
    if (t.jail[k] > 0) { const jail = t.jail.slice(); jail[k]--; t = say({ ...t, jail }, `🔒 ${t.seats[k].name} đang ở tù, mất lượt.`); continue }
    break
  }
  return { ...t, turn: k, phase: 'roll', dice: null, due: now + timeFor(t, k, 20) }
}

function end(s: TPState, now: number): TPState {
  const ranks = s.seats.map((_, i) => i).filter((i) => !s.out[i]).sort((a, b) => worth(s, b) - worth(s, a))
  const win = ranks[0] ?? 0, bet = Number(s.settings.bet) || 0, delta = s.seats.map(() => 0)
  if (bet > 0) s.seats.forEach((_, i) => { if (i !== win) { const pay = Math.min(bet, Math.max(0, s.chips[i])); delta[i] -= pay; delta[win] += pay } })
  return finish(s, delta, now, `🏆 ${s.seats[win].name} là Tỷ Phú với tài sản ${worth(s, win).toLocaleString('vi-VN')}!`)
}

/** Trả tiền; hết tiền thì phá sản, đất trả về ngân hàng. */
function pay(s: TPState, who: number, amount: number, to: number | null): TPState {
  const money = s.money.slice()
  const real = Math.min(amount, Math.max(0, money[who]))
  money[who] -= amount; if (to !== null) money[to] += real
  let t: TPState = { ...s, money }
  if (money[who] < 0) {
    const out = t.out.slice(); out[who] = true
    t = say({ ...t, out, owner: t.owner.map((o) => (o === who ? -1 : o)), houses: t.houses.map((h, k) => (t.owner[k] === who ? 0 : h)) }, `💸 ${t.seats[who].name} phá sản!`)
  }
  return t
}

function land(s: TPState, now: number, rng: (n: number) => number): TPState {
  const me = s.turn, cell = s.pos[me], c = BOARD[cell]
  let t = s
  if (c.kind === 'prop' || c.kind === 'ga') {
    const o = t.owner[cell]
    if (o < 0) return t.money[me] >= (c.price ?? 0) ? { ...t, phase: 'buy', due: now + timeFor(t, me, 15) } : next(say(t, `${t.seats[me].name} không đủ tiền mua ${c.name}.`), now)
    if (o === me) {
      const canBuild = c.kind === 'prop' && ownsSet(t, cell, me) && t.houses[cell] < MAX_HOUSE && t.money[me] >= houseCost(cell)
      return canBuild ? { ...t, phase: 'build', due: now + timeFor(t, me, 15) } : next(t, now)
    }
    const r = rent(t, cell)
    t = say(pay(t, me, r, o), `🏠 ${t.seats[me].name} trả ${t.seats[o].name} ${r.toLocaleString('vi-VN')} tiền thuê ${c.name}.`)
    return next(t, now)
  }
  if (c.kind === 'tax') return next(say(pay(t, me, TAX, null), `🧾 ${t.seats[me].name} nộp thuế ${TAX.toLocaleString('vi-VN')}.`), now)
  if (c.kind === 'jail') return next(say({ ...t, pos: t.pos.map((p, i) => (i === me ? JAIL : p)), jail: t.jail.map((j, i) => (i === me ? 1 : j)) }, `🚓 ${t.seats[me].name} vào tù, mất 1 lượt.`), now)
  if (c.kind === 'chance') {
    const card = CARDS[rng(CARDS.length)]
    t = say({ ...t, card: card.t }, `🎴 ${t.seats[me].name}: ${card.t}`)
    if (card.money) t = card.money > 0 ? { ...t, money: t.money.map((m, i) => (i === me ? m + card.money! : m)) } : pay(t, me, -card.money, null)
    if (card.each) for (const k of live(t)) { if (k === me || t.out[me]) continue; t = card.each > 0 ? pay(t, k, card.each, me) : pay(t, me, -card.each, k) }
    if (card.jail) t = { ...t, pos: t.pos.map((p, i) => (i === me ? JAIL : p)), jail: t.jail.map((j, i) => (i === me ? 1 : j)) }
    if (card.to !== undefined || card.back) {
      const to = card.to ?? (t.pos[me] - card.back! + BOARD.length) % BOARD.length
      const passed = card.to !== undefined && to <= t.pos[me]
      t = { ...t, pos: t.pos.map((p, i) => (i === me ? to : p)), money: t.money.map((m, i) => (i === me && passed ? m + PASS : m)) }
      if (!t.out[me] && BOARD[to].kind !== 'chance') return land(t, now, rng)
    }
    return next(t, now)
  }
  return next(t, now)
}

export const typhu: Engine<TPState, TPMove> = {
  id: 'typhu', name: 'Cờ Tỷ Phú', min: 2, max: 4, autoNext: false, hidden: false,
  defaults: { rounds: 12, bet: 1000 },
  clean: (r) => ({ rounds: clampInt(r.rounds, 5, 30, 12), bet: clampInt(r.bet, 0, 1_000_000_000_000, 1000) }),
  start(seats: Seat[], settings, prev, now, rng) {
    const st = typhu.clean(settings), n = seats.length, first = prev ? (prev.turn + 1) % n : rng(n)
    return {
      game: 'typhu', hand: (prev?.hand ?? 0) + 1, seats, chips: seats.map((x, i) => prev?.chips[i] ?? x.chips), over: false, delta: seats.map(() => 0),
      log: [`Mỗi người có ${START_MONEY.toLocaleString('vi-VN')} tiền ván. Đi qua Bắt đầu nhận ${PASS.toLocaleString('vi-VN')}.`], settings: st,
      turn: first, phase: 'roll', dice: null, pos: seats.map(() => 0), money: seats.map(() => START_MONEY), owner: BOARD.map(() => -1), houses: BOARD.map(() => 0),
      out: seats.map(() => false), jail: seats.map(() => 0), turns: 0, card: null, due: now + (seats[first].bot ? BOT_MS() + 500 : 20000),
    }
  },
  act(s, seat, move, now, rng) {
    if (s.over) throw new Illegal('GAME_OVER')
    if (seat !== s.turn) throw new Illegal('NOT_YOUR_TURN')
    if ('roll' in move) {
      if (s.phase !== 'roll') throw new Illegal('NOT_NOW')
      const d: [number, number] = [1 + rng(6), 1 + rng(6)], from = s.pos[seat], to = (from + d[0] + d[1]) % BOARD.length
      let t: TPState = { ...s, dice: d, card: null, pos: s.pos.map((p, i) => (i === seat ? to : p)) }
      if (to < from) t = say({ ...t, money: t.money.map((m, i) => (i === seat ? m + PASS : m)) }, `💰 ${s.seats[seat].name} qua Bắt đầu, nhận ${PASS.toLocaleString('vi-VN')}.`)
      t = say(t, `🎲 ${s.seats[seat].name} đổ ${d[0]} + ${d[1]}, tới ${BOARD[to].name}.`)
      return land(t, now, rng)
    }
    if ('buy' in move) {
      if (s.phase !== 'buy') throw new Illegal('NOT_NOW')
      const cell = s.pos[seat], price = BOARD[cell].price ?? 0
      if (s.money[seat] < price) throw new Illegal('NO_MONEY')
      const t = say({ ...s, money: s.money.map((m, i) => (i === seat ? m - price : m)), owner: s.owner.map((o, i) => (i === cell ? seat : o)) }, `🏷️ ${s.seats[seat].name} mua ${BOARD[cell].name} giá ${price.toLocaleString('vi-VN')}.`)
      return next(t, now)
    }
    if ('build' in move) {
      if (s.phase !== 'build') throw new Illegal('NOT_NOW')
      const cell = s.pos[seat], cost = houseCost(cell)
      if (s.money[seat] < cost) throw new Illegal('NO_MONEY')
      const t = say({ ...s, money: s.money.map((m, i) => (i === seat ? m - cost : m)), houses: s.houses.map((h, i) => (i === cell ? h + 1 : h)) }, `🏗️ ${s.seats[seat].name} xây nhà ở ${BOARD[cell].name} (${s.houses[cell] + 1} nhà).`)
      return next(t, now)
    }
    if (s.phase === 'roll') throw new Illegal('NOT_NOW')
    return next(s, now)
  },
  tick(s, now, rng) {
    if (s.over || s.due === null || now < s.due) return s
    const me = s.turn, bot = s.seats[me].bot
    if (s.phase === 'roll') return typhu.act(s, me, { roll: true }, now, rng)
    const cell = s.pos[me]
    if (s.phase === 'buy') {
      const price = BOARD[cell].price ?? 0, c = BOARD[cell]
      const completes = !!c.color && groupCells(c.color).every((i) => i === cell || s.owner[i] === me)
      const want = bot && (s.money[me] - price >= 2500 || (completes && s.money[me] >= price))
      return typhu.act(s, me, want ? { buy: true } : { skip: true }, now, rng)
    }
    const want = bot && s.money[me] - houseCost(cell) >= 3000
    return typhu.act(s, me, want ? { build: true } : { skip: true }, now, rng)
  },
  actor: (s) => (s.over ? null : s.turn),
  view: (s) => s,
}
