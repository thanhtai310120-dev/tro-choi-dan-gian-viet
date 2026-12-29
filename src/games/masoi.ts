/**
 * Ma Sói: mỗi người một vai bí mật. Đêm: Sói chọn người cắn, Tiên Tri soi, Bảo Vệ che, Phù Thủy cứu hoặc đầu độc.
 * Ngày: cả làng bàn bạc rồi bỏ phiếu treo cổ. Hết Sói thì Dân thắng; Sói bằng hoặc nhiều hơn số còn lại thì Sói thắng.
 * Thiếu người thì máy vào chơi đủ vai; máy cũng biết nói, nghi ngờ và bỏ phiếu.
 */
import { clampInt, finish, Illegal, say, type BaseState, type Engine, type Seat } from './core/types'

export type Role = 'soi' | 'tientri' | 'baove' | 'phuthuy' | 'dan'
export const ROLE: Record<Role, { name: string; icon: string; team: 'soi' | 'dan'; job: string }> = {
  soi: { name: 'Sói', icon: '🐺', team: 'soi', job: 'Đêm nay cùng bầy Sói chọn 1 người để cắn.' },
  tientri: { name: 'Tiên Tri', icon: '🔮', team: 'dan', job: 'Đêm nay chọn 1 người để soi xem có phải Sói không.' },
  baove: { name: 'Bảo Vệ', icon: '🛡️', team: 'dan', job: 'Đêm nay chọn 1 người để che chở (không che cùng người 2 đêm liền).' },
  phuthuy: { name: 'Phù Thủy', icon: '🧪', team: 'dan', job: 'Bạn có 1 bình cứu và 1 bình độc, mỗi bình dùng 1 lần.' },
  dan: { name: 'Dân Làng', icon: '🧑‍🌾', team: 'dan', job: 'Ngủ ngon. Sáng ra cùng cả làng tìm Sói.' },
}
export type Phase = 'night' | 'day' | 'vote'
export interface MSState extends BaseState {
  game: 'masoi'
  phase: Phase
  day: number
  phaseStart: number
  roles: Role[]
  alive: boolean[]
  /** Đêm: lựa chọn của từng ghế (Sói cắn, Tiên Tri soi, Bảo Vệ che, Phù Thủy độc). */
  pick: (number | null)[]
  /** Phù Thủy cứu người bị cắn đêm nay. */
  heal: boolean
  potions: { heal: boolean; poison: boolean }
  lastGuard: number | null
  /** Tiên Tri đã soi ai, ra sao (chỉ Tiên Tri thấy). */
  seen: { seat: number; wolf: boolean }[]
  votes: (number | null)[]
  /** Người thật đã chọn xong trong giai đoạn này. */
  ready: boolean[]
  /** Máy nghi ai (để máy nói và bỏ phiếu cho hợp lý). */
  sus: number[]
  chat: { seat: number; text: string; day: number }[]
  /** Người chết và vai đã lộ, theo thứ tự. */
  dead: { seat: number; how: string; day: number }[]
  winner: 'soi' | 'dan' | null
}
export type MSMove = { target: number | null } | { heal: boolean } | { vote: number | null } | { chat: string } | { done: true }

const SEC = (s: MSState, k: string, d: number) => clampInt(s.settings[k], 10, 180, d) * 1000
const living = (s: MSState) => s.alive.map((a, i) => (a ? i : -1)).filter((i) => i >= 0)
const wolves = (s: MSState) => living(s).filter((i) => s.roles[i] === 'soi')
const pickOf = <T>(list: T[], rng: (n: number) => number) => list[rng(list.length)]

export function deal(n: number, rng: (n: number) => number): Role[] {
  const w = n <= 5 ? 1 : n <= 9 ? 2 : 3
  const roles: Role[] = [...Array(w).fill('soi'), 'tientri']
  if (n >= 6) roles.push('baove')
  if (n >= 6) roles.push('phuthuy')
  while (roles.length < n) roles.push('dan')
  for (let i = roles.length - 1; i > 0; i--) { const j = rng(i + 1); [roles[i], roles[j]] = [roles[j], roles[i]] }
  return roles
}

/** Đêm: ghế nào phải chọn. */
const nightActor = (s: MSState, i: number) => s.alive[i] && (s.roles[i] === 'soi' || s.roles[i] === 'tientri' || s.roles[i] === 'baove' || s.roles[i] === 'phuthuy')
/** Người bị Sói cắn đêm nay (phiếu nhiều nhất của bầy Sói, hoà thì lấy phiếu đầu). */
export function wolfTarget(s: MSState): number | null {
  const n = new Map<number, number>()
  for (const w of wolves(s)) { const t = s.pick[w]; if (t !== null && s.alive[t]) n.set(t, (n.get(t) ?? 0) + 1) }
  let best: number | null = null, bn = 0
  for (const [t, c] of n) if (c > bn) { best = t; bn = c }
  return best
}

function checkWin(s: MSState, now: number): MSState {
  const w = wolves(s).length, others = living(s).length - w
  const winner = w === 0 ? 'dan' : w >= others ? 'soi' : null
  if (!winner) return s
  const bet = Number(s.settings.bet) || 0, delta = s.seats.map(() => 0)
  if (bet > 0) {
    const win = s.seats.map((_, i) => ROLE[s.roles[i]].team === winner)
    const losers = s.seats.map((_, i) => i).filter((i) => !win[i]), winners = s.seats.map((_, i) => i).filter((i) => win[i])
    let pot = 0
    for (const i of losers) { const p = Math.min(bet, Math.max(0, s.chips[i])); delta[i] -= p; pot += p }
    winners.forEach((i, k) => { delta[i] += Math.floor(pot / winners.length) + (k < pot % winners.length ? 1 : 0) })
  }
  const line = winner === 'dan' ? '🌞 Hết Sói rồi! Dân Làng thắng.' : '🐺 Sói đã áp đảo cả làng. Sói thắng!'
  return { ...finish(s, delta, now, line), winner, phase: s.phase }
}

function toNight(s: MSState, now: number, rng: (n: number) => number): MSState {
  let t: MSState = { ...s, phase: 'night', day: s.day + 1, phaseStart: now, due: now + SEC(s, 'nightSec', 25), pick: s.seats.map(() => null), heal: false, votes: s.seats.map(() => null), ready: s.seats.map(() => false) }
  t = say(t, `🌙 Đêm ${t.day}: cả làng đi ngủ…`)
  t = botsNight(t, rng)
  // Không người thật nào phải thức dậy thì đêm trôi nhanh.
  return humansDone(t) ? { ...t, due: now + 5000 } : t
}

/** Máy chọn ngay lúc vào đêm (người thật thì chọn trong lúc đếm giờ). */
/** Tiên Tri còn sống đã tự khai trong chat. */
function claimedSeer(s: MSState): number | null {
  const i = living(s).find((x) => s.roles[x] === 'tientri')
  return i !== undefined && s.chat.some((c) => c.seat === i && c.text.startsWith('Tôi là Tiên Tri')) ? i : null
}

function botsNight(s: MSState, rng: (n: number) => number): MSState {
  const pick = s.pick.slice(), live = living(s)
  for (const i of live) {
    if (!s.seats[i].bot || !nightActor(s, i)) continue
    const r = s.roles[i]
    if (r === 'soi') {
      const mate = wolves(s).find((w) => w !== i && pick[w] !== null)
      const prey = live.filter((x) => s.roles[x] !== 'soi')
      pick[i] = mate !== undefined ? pick[mate] : prey.length ? pickOf(prey, rng) : null
    } else if (r === 'tientri') {
      const unseen = live.filter((x) => x !== i && !s.seen.some((z) => z.seat === x)), top = Math.max(0, ...unseen.map((x) => s.sus[x] ?? 0))
      pick[i] = unseen.length ? pickOf(top > 0 && rng(100) < 60 ? unseen.filter((x) => (s.sus[x] ?? 0) === top) : unseen, rng) : null
    } else if (r === 'baove') {
      const opts = live.filter((x) => x !== s.lastGuard), seer = claimedSeer(s)
      pick[i] = seer !== null && seer !== s.lastGuard && rng(100) < 75 ? seer : opts.length ? pickOf(opts, rng) : null
    } else if (r === 'phuthuy') {
      pick[i] = null
    }
  }
  return { ...s, pick }
}

function endNight(s: MSState, now: number, rng: (n: number) => number): MSState {
  let t = s
  // Phù Thủy là máy: quyết định lúc trời sáng (biết ai bị cắn).
  const witch = living(t).find((i) => t.roles[i] === 'phuthuy')
  const bite = wolfTarget(t)
  let heal = t.heal, poison: number | null = witch !== undefined ? t.pick[witch] : null
  if (witch !== undefined && t.seats[witch].bot) {
    heal = t.potions.heal && bite !== null && (bite === witch || rng(100) < 55)
    const pool = living(t).filter((x) => x !== witch), top = Math.max(0, ...pool.map((x) => t.sus[x] ?? 0))
    poison = t.potions.poison && t.day >= 2 && top >= 3 && rng(100) < 45 ? pickOf(pool.filter((x) => (t.sus[x] ?? 0) === top), rng) ?? null : null
  }
  const guard = living(t).find((i) => t.roles[i] === 'baove'), guarded = guard !== undefined ? t.pick[guard] : null
  // Tiên Tri xem kết quả.
  const seer = living(t).find((i) => t.roles[i] === 'tientri')
  const seen = t.seen.slice()
  if (seer !== undefined && t.pick[seer] !== null && t.pick[seer] !== seer) seen.push({ seat: t.pick[seer]!, wolf: t.roles[t.pick[seer]!] === 'soi' })
  const alive = t.alive.slice(), dead = t.dead.slice(), killed: string[] = []
  const tag = (i: number) => `${t.seats[i].name} (${ROLE[t.roles[i]].icon} ${ROLE[t.roles[i]].name})`
  if (bite !== null && bite !== guarded && !(heal && t.potions.heal)) { alive[bite] = false; dead.push({ seat: bite, how: 'bị Sói cắn', day: t.day }); killed.push(tag(bite)) }
  if (poison !== null && poison !== undefined && t.potions.poison && alive[poison]) { alive[poison] = false; dead.push({ seat: poison, how: 'trúng độc', day: t.day }); killed.push(tag(poison)) }
  const potions = { heal: t.potions.heal && !(heal && bite !== null), poison: t.potions.poison && !(poison !== null && poison !== undefined) }
  t = { ...t, alive, dead, seen, potions, lastGuard: guarded, heal: false }
  t = say(t, killed.length ? `☀️ Trời sáng: ${killed.join(' và ')} đã chết.` : '☀️ Trời sáng: đêm qua không ai chết!')
  t = checkWin(t, now)
  if (t.over) return t
  t = { ...t, phase: 'day', phaseStart: now, due: now + SEC(t, 'daySec', 40) }
  return botsTalk(t, rng)
}

/** Máy lên tiếng ban ngày: Tiên Tri máy có lúc khai, Sói máy đổ cho người khác, Dân máy nghi bừa. */
function botsTalk(s: MSState, rng: (n: number) => number): MSState {
  const chat = s.chat.slice(), sus = s.sus.slice(), live = living(s)
  for (const i of live) {
    if (!s.seats[i].bot || rng(100) < 35) continue
    const r = s.roles[i], others = live.filter((x) => x !== i)
    if (!others.length) continue
    let text: string, target: number
    const found = s.seen.find((z) => z.wolf && s.alive[z.seat])
    if (r === 'tientri' && found && rng(100) < 90) { target = found.seat; text = `Tôi là Tiên Tri! Đêm qua soi ${s.seats[target].name}: là SÓI 🐺` }
    else if (r === 'soi') { const prey = others.filter((x) => s.roles[x] !== 'soi'); target = pickOf(prey.length ? prey : others, rng); text = pickOf([`Tôi thấy ${s.seats[target].name} im lặng đáng ngờ lắm.`, `Treo ${s.seats[target].name} đi, nói chuyện lạ lắm.`, `Tôi là dân thường thôi, nghi ${s.seats[target].name}.`], rng) }
    else {
      // Dân máy "đọc vị": hay để ý đúng người lạ (Sói) hơn một chút, cho ván cân bằng.
      const wolf = others.filter((x) => s.roles[x] === 'soi')
      target = wolf.length && rng(100) < 30 ? pickOf(wolf, rng) : pickOf(others, rng); text = pickOf([`Nghi ${s.seats[target].name} quá.`, `${s.seats[target].name} giải thích đi?`, `Tôi là dân, chưa biết ai cả.`, `Tối qua tôi ngủ say lắm 😴`], rng) }
    sus[target] = (sus[target] ?? 0) + (r === 'tientri' && found ? 5 : 1)
    chat.push({ seat: i, text, day: s.day })
  }
  return { ...s, chat: chat.slice(-60), sus }
}

function toVote(s: MSState, now: number, rng: (n: number) => number): MSState {
  let t: MSState = say({ ...s, phase: 'vote', phaseStart: now, due: now + SEC(s, 'voteSec', 20), votes: s.seats.map(() => null) }, '🗳️ Bỏ phiếu treo cổ: chạm vào người bạn nghi là Sói.')
  t = { ...t, ready: t.seats.map(() => false) }
  const votes = t.votes.slice(), live = living(t)
  for (const i of live) {
    if (!t.seats[i].bot) continue
    const others = live.filter((x) => x !== i)
    const cand = t.roles[i] === 'soi' ? others.filter((x) => t.roles[x] !== 'soi') : others
    if (!cand.length || rng(100) < 10) { votes[i] = null; continue }
    // Người tin Tiên Tri đã khai: bỏ phiếu theo lời khai; còn lại theo độ nghi + số phiếu đang có.
    const seer = claimedSeer(t), told = t.roles[i] !== 'soi' && (t.roles[i] === 'tientri' || (seer !== null && seer !== i && rng(100) < 80))
    const seerWolf = told ? t.seen.find((z) => z.wolf && t.alive[z.seat] && z.seat !== i)?.seat : undefined
    const score = (x: number) => (t.sus[x] ?? 0) + 2 * votes.filter((v, k) => v === x && t.alive[k]).length
    const top = Math.max(...cand.map(score))
    votes[i] = seerWolf ?? pickOf(cand.filter((x) => score(x) === top), rng)
  }
  t = { ...t, votes }
  return t
}

function endVote(s: MSState, now: number, rng: (n: number) => number): MSState {
  const n = new Map<number, number>()
  for (const i of living(s)) { const v = s.votes[i]; if (v !== null && s.alive[v]) n.set(v, (n.get(v) ?? 0) + 1) }
  const max = Math.max(0, ...n.values()), top = [...n].filter(([, c]) => c === max).map(([x]) => x)
  let t = s
  if (max === 0 || top.length > 1) t = say(t, max === 0 ? '🤷 Không ai bị treo cổ (không ai bỏ phiếu).' : '⚖️ Phiếu hoà, hôm nay không treo cổ ai.')
  else {
    const x = top[0], alive = t.alive.slice(); alive[x] = false
    t = say({ ...t, alive, dead: [...t.dead, { seat: x, how: 'bị treo cổ', day: t.day }] }, `🪢 Cả làng treo cổ ${t.seats[x].name} (${max} phiếu). Lộ vai: ${ROLE[t.roles[x]].icon} ${ROLE[t.roles[x]].name}.`)
  }
  t = checkWin(t, now)
  return t.over ? t : toNight({ ...t, sus: t.sus.map((v) => Math.floor(v / 2)) }, now, rng)
}

/** Ai còn phải làm gì trong giai đoạn này (để kết thúc sớm khi mọi người thật đã chọn xong). */
function humansDone(s: MSState) {
  return living(s).every((i) => s.seats[i].bot || (s.phase === 'night' ? !nightActor(s, i) || s.ready[i] : s.phase === 'vote' ? s.ready[i] : true))
}

export const masoi: Engine<MSState, MSMove> = {
  id: 'masoi', name: 'Ma Sói', min: 5, max: 12, autoNext: false, hidden: true,
  defaults: { nightSec: 25, daySec: 45, voteSec: 20, bet: 1000 },
  clean: (r) => ({ nightSec: clampInt(r.nightSec, 15, 90, 25), daySec: clampInt(r.daySec, 20, 180, 45), voteSec: clampInt(r.voteSec, 10, 60, 20), bet: clampInt(r.bet, 0, 1_000_000_000_000, 1000) }),
  start(seats: Seat[], settings, prev, now, rng) {
    const st = masoi.clean(settings), n = seats.length
    let s: MSState = {
      game: 'masoi', hand: (prev?.hand ?? 0) + 1, seats, chips: seats.map((x, i) => prev?.chips[i] ?? x.chips), over: false, delta: seats.map(() => 0),
      log: [`🎭 Đã chia vai cho ${n} người. Xem vai bí mật của bạn ở dưới.`], settings: st,
      phase: 'night', day: 0, phaseStart: now, due: now, roles: deal(n, rng), alive: seats.map(() => true), pick: seats.map(() => null), heal: false,
      potions: { heal: true, poison: true }, lastGuard: null, seen: [], votes: seats.map(() => null), ready: seats.map(() => false), sus: seats.map(() => 0), chat: [], dead: [], winner: null,
    }
    s = toNight(s, now, rng)
    return s
  },
  act(s, seat, move, now) {
    if (s.over) throw new Illegal('GAME_OVER')
    if ('chat' in move) {
      const text = String(move.chat).replace(/\s+/g, ' ').trim().slice(0, 120)
      if (!text) return s
      if (!s.alive[seat] && s.phase !== 'night') throw new Illegal('MS_DEAD')
      if (s.phase === 'night' && s.roles[seat] !== 'soi') throw new Illegal('MS_NIGHT_CHAT')
      // Đêm: chỉ bầy Sói nói với nhau (ghi đêm, chỉ Sói thấy).
      return { ...s, chat: [...s.chat, { seat, text, day: s.phase === 'night' ? -s.day : s.day }].slice(-60) }
    }
    if (!s.alive[seat]) throw new Illegal('MS_DEAD')
    let t = s
    if (s.phase === 'night') {
      if ('heal' in move) {
        if (s.roles[seat] !== 'phuthuy' || !s.potions.heal) throw new Illegal('MS_ROLE')
        t = { ...s, heal: move.heal }
      } else if ('target' in move) {
        if (!nightActor(s, seat)) throw new Illegal('MS_ROLE')
        const x = move.target
        if (x !== null && (!s.alive[x])) throw new Illegal('MS_TARGET')
        if (s.roles[seat] === 'baove' && x !== null && x === s.lastGuard) throw new Illegal('MS_GUARD_AGAIN')
        if (s.roles[seat] === 'soi' && x !== null && s.roles[x] === 'soi') throw new Illegal('MS_TARGET')
        if (s.roles[seat] === 'phuthuy' && x !== null && !s.potions.poison) throw new Illegal('MS_ROLE')
        const pick = s.pick.slice(); pick[seat] = x
        const ready = s.ready.slice(); if (s.roles[seat] !== 'phuthuy') ready[seat] = true
        // Sói chọn thì cả bầy Sói máy theo.
        if (s.roles[seat] === 'soi') for (const w of wolves(s)) if (s.seats[w].bot) pick[w] = x
        t = { ...s, pick, ready }
      } else if ('done' in move) {
        const ready = s.ready.slice(); ready[seat] = true; t = { ...s, ready }
      } else throw new Illegal('MS_PHASE')
    } else if (s.phase === 'vote') {
      if (!('vote' in move)) throw new Illegal('MS_PHASE')
      const x = move.vote
      if (x !== null && (!s.alive[x] || x === seat)) throw new Illegal('MS_TARGET')
      const votes = s.votes.slice(); votes[seat] = x
      const ready = s.ready.slice(); ready[seat] = true
      t = { ...s, votes, ready }
    } else if (s.phase === 'day') {
      if (!('done' in move)) throw new Illegal('MS_PHASE')
      return { ...s, due: Math.min(s.due ?? now, now + 3000) }
    }
    return humansDone(t) && t.phase !== 'day' ? { ...t, due: Math.min(t.due ?? now, now + 1500) } : t
  },
  tick(s, now, rng) {
    if (s.over || s.due === null || now < s.due) return s
    if (s.phase === 'night') return endNight(s, now, rng)
    if (s.phase === 'day') return toVote(s, now, rng)
    return endVote(s, now, rng)
  },
  actor: () => null,
  view(s, seat) {
    if (s.over) return s
    const me = seat === null ? null : seat
    const show = (i: number) => me !== null && (i === me || !s.alive[i] || (s.roles[me] === 'soi' && s.roles[i] === 'soi'))
    const roles = s.roles.map((r, i) => (show(i) ? r : null))
    const isWolf = me !== null && s.roles[me] === 'soi', isWitch = me !== null && s.roles[me] === 'phuthuy' && s.alive[me]
    return {
      ...s, roles,
      pick: s.pick.map((p, i) => (me !== null && (i === me || (isWolf && s.roles[i] === 'soi')) ? p : null)),
      seen: me !== null && s.roles[me] === 'tientri' ? s.seen : [],
      bite: s.phase === 'night' && (isWolf || isWitch) ? wolfTarget(s) : null,
      potions: isWitch ? s.potions : null,
      heal: isWitch ? s.heal : false,
      lastGuard: me !== null && s.roles[me] === 'baove' ? s.lastGuard : null,
      sus: [], chat: s.chat.filter((c) => c.day >= 0 || isWolf),
    }
  },
}
