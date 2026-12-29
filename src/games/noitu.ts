/** Nối Từ: lần lượt nối từ ghép 2 tiếng, tiếng đầu của từ mới phải là tiếng cuối của từ trước. Sai hoặc hết giờ thì mất 1 tim. */
import { BOT_MS, clampInt, finish, Illegal, oneOf, say, type BaseState, type Engine, type Seat } from './core/types'

// ---------- Từ điển (Viet74K, chỉ giữ từ ghép 2 tiếng), nạp khi mở trò ----------
let WORDS: Set<string> | null = null
let BY_FIRST: Map<string, string[]> | null = null
let loading: Promise<void> | null = null
export const dictReady = () => WORDS !== null
export function loadDict(): Promise<void> {
  if (WORDS) return Promise.resolve()
  loading ??= import('./data/noitu.txt?raw').then((m) => {
    const list = (m.default as string).split('\n').filter(Boolean)
    WORDS = new Set(list)
    BY_FIRST = new Map()
    for (const w of list) { const a = w.split(' ')[0]; const l = BY_FIRST.get(a); if (l) l.push(w); else BY_FIRST.set(a, [w]) }
  })
  return loading
}
/** Chuẩn hoá chữ người chơi gõ: chữ thường, dựng sẵn dấu, một khoảng trắng. */
export const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
export const tail = (w: string) => w.split(' ')[1] ?? w
const nexts = (syl: string, used: Set<string>) => (BY_FIRST?.get(syl) ?? []).filter((w) => !used.has(w))
const canGo = (w: string) => (BY_FIRST?.get(tail(w))?.length ?? 0) > 0

export interface NTState extends BaseState {
  game: 'noitu'
  turn: number
  word: string
  used: string[]
  lives: number[]
  turnStart: number
  /** Lần sai gần nhất, để hiện cho cả bàn. */
  miss: { seat: number; why: string } | null
}
export type NTMove = { word: string } | { skip: true }

const LEVELS = ['de', 'vua', 'kho'] as const
const BOT_MISS = { de: 0.22, vua: 0.1, kho: 0.03 }
const alive = (s: NTState) => s.lives.map((l, i) => (l > 0 ? i : -1)).filter((i) => i >= 0)
const nextSeat = (s: NTState, from: number) => { for (let k = 1; k <= s.lives.length; k++) { const i = (from + k) % s.lives.length; if (s.lives[i] > 0) return i } return from }

/** Từ mở đầu: chọn từ nối tiếp được nhiều. */
function opener(used: Set<string>, rng: (n: number) => number) {
  const pool = [...(WORDS ?? [])].filter((w) => !used.has(w) && (BY_FIRST?.get(tail(w))?.length ?? 0) >= 25)
  return pool.length ? pool[rng(pool.length)] : 'quê nhà'
}

function endIfDone(s: NTState, now: number): NTState {
  const live = alive(s)
  if (live.length > 1 && !(s.lives.length === 1 && live.length === 1)) return s
  const win = live[0] ?? s.turn, bet = Number(s.settings.bet) || 0
  const delta = s.seats.map(() => 0)
  if (bet > 0) s.seats.forEach((_, i) => { if (i !== win) { const pay = Math.min(bet, Math.max(0, s.chips[i])); delta[i] -= pay; delta[win] += pay } })
  return finish(s, delta, now, `🏆 ${s.seats[win].name} thắng ván Nối Từ với chuỗi ${s.used.length} từ!`)
}

function lose(s: NTState, why: string, now: number, rng: (n: number) => number): NTState {
  const lives = s.lives.slice(); lives[s.turn] = Math.max(0, lives[s.turn] - 1)
  let t: NTState = say({ ...s, lives, miss: { seat: s.turn, why } }, `💔 ${s.seats[s.turn].name} ${why}, mất 1 tim${lives[s.turn] ? '' : ' và bị loại'}.`)
  t = endIfDone(t, now)
  if (t.over) return t
  // Không còn từ nào nối được thì đổi từ mới cho công bằng.
  const used = new Set(t.used)
  if (!nexts(tail(t.word), used).length) { const w = opener(used, rng); t = say({ ...t, word: w, used: [...t.used, w] }, `🔄 Hết từ để nối, đổi sang từ “${w}”.`) }
  const turn = nextSeat(t, t.turn), sec = Number(t.settings.turnSec) || 12
  return { ...t, turn, turnStart: now, due: now + (t.seats[turn].bot ? BOT_MS() + 900 : sec * 1000) }
}

export const noitu: Engine<NTState, NTMove> = {
  id: 'noitu', name: 'Nối Từ', min: 2, max: 8, autoNext: false, hidden: false,
  defaults: { lives: 3, turnSec: 12, level: 'vua', bet: 1000 },
  clean: (r) => ({ lives: clampInt(r.lives, 1, 5, 3), turnSec: clampInt(r.turnSec, 6, 30, 12), level: oneOf(r.level, LEVELS, 'vua'), bet: clampInt(r.bet, 0, 1_000_000_000_000, 1000) }),
  start(seats: Seat[], settings, prev, now, rng) {
    const st = noitu.clean(settings), used = new Set<string>(), w = opener(used, rng)
    const first = prev ? (prev.turn + 1) % seats.length : rng(seats.length)
    return {
      game: 'noitu', hand: (prev?.hand ?? 0) + 1, seats, chips: seats.map((x, i) => prev?.chips[i] ?? x.chips), over: false, delta: seats.map(() => 0),
      log: [`Bắt đầu với từ “${w}”. Nối tiếp bằng chữ “${tail(w)}”!`], settings: st,
      turn: first, word: w, used: [w], lives: seats.map(() => Number(st.lives)), turnStart: now,
      due: now + (seats[first].bot ? BOT_MS() + 900 : Number(st.turnSec) * 1000), miss: null,
    }
  },
  act(s, seat, move, now, rng) {
    if (s.over) throw new Illegal('GAME_OVER')
    if (seat !== s.turn) throw new Illegal('NOT_YOUR_TURN')
    if ('skip' in move) return lose(s, 'chịu thua lượt này', now, rng)
    if (!dictReady()) throw new Illegal('DICT_LOADING')
    const w = norm(move.word), [a, b] = w.split(' ')
    if (!a || !b || w.split(' ').length !== 2) throw new Illegal('NT_TWO')
    if (a !== tail(s.word)) throw new Illegal('NT_START')
    if (s.used.includes(w)) return lose(s, `nối lại từ đã dùng “${w}”`, now, rng)
    if (!WORDS!.has(w)) return lose(s, `nối “${w}” không có trong từ điển`, now, rng)
    const turn = nextSeat(s, seat), sec = Number(s.settings.turnSec) || 12
    const t = say({ ...s, word: w, used: [...s.used, w], miss: null }, `✅ ${s.seats[seat].name}: ${w}`)
    return { ...t, turn, turnStart: now, due: now + (s.seats[turn].bot ? BOT_MS() + 900 : sec * 1000) }
  },
  tick(s, now, rng) {
    if (s.over || s.due === null || now < s.due) return s
    if (!s.seats[s.turn].bot) return lose(s, 'hết giờ', now, rng)
    if (!dictReady()) { void loadDict(); return { ...s, due: now + 500 } }
    // Máy: có lúc bí (theo độ khó), còn lại chọn từ nối được tiếp.
    const used = new Set(s.used), opts = nexts(tail(s.word), used)
    const miss = BOT_MISS[oneOf(s.settings.level, LEVELS, 'vua')]
    if (!opts.length || rng(1000) < miss * 1000) return lose(s, 'bí từ', now, rng)
    // Máy dễ/vừa chọn từ thông dụng (tiếng cuối nối tiếp được nhiều, người chơi dễ đi tiếp); máy khó đôi khi gài từ hiếm đường nối.
    const fan = (w: string) => BY_FIRST?.get(tail(w))?.length ?? 0, lv = oneOf(s.settings.level, LEVELS, 'vua')
    const common = opts.filter((w) => fan(w) >= (lv === 'de' ? 20 : 10)), trap = lv === 'kho' && rng(100) < 35 ? opts.filter((w) => fan(w) >= 1 && fan(w) <= 4) : []
    const good = opts.filter(canGo), pool = trap.length ? trap : common.length ? common : good.length ? good : opts
    const pick = pool[rng(pool.length)]
    return noitu.act(s, s.turn, { word: pick }, now, rng)
  },
  actor: (s) => (s.over ? null : s.turn),
  view: (s) => s,
}
