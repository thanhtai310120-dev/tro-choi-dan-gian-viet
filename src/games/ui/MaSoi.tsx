import { useEffect, useState } from 'react'
import { Bot } from 'lucide-react'
import { ROLE, type MSState, type Role } from '../masoi'
import type { BoardProps } from './boards'

const COLORS = ['#c8102e', '#1f7a5a', '#e8641c', '#7a3ad0', '#2a6ad0', '#b8860b', '#c83a8a', '#3a8a8a', '#8a5a2b', '#5a7a1f', '#a03a3a', '#3a5aa0']
type View = Omit<MSState, 'roles'> & { roles: (Role | null)[]; bite: number | null; potions: { heal: boolean; poison: boolean } | null }
const QUICK = ['Tôi là Dân Làng.', 'Tôi nghi người này…', 'Đừng treo tôi, tôi vô tội!', 'Ai là Tiên Tri lên tiếng đi!']

export function MaSoiBoard({ v: raw, me, act, now, busy }: BoardProps) {
  const v = raw as unknown as View, night = v.phase === 'night' && !v.over
  const myRole = me !== null ? v.roles[me] : null, alive = me !== null && v.alive[me]
  const [sel, setSel] = useState<number | null>(null), [text, setText] = useState('')
  useEffect(() => { setSel(null) }, [v.phase, v.day])
  const left = v.due ? Math.max(0, Math.ceil((v.due - now) / 1000)) : 0
  const canNight = night && alive && myRole && myRole !== 'dan'
  const voting = v.phase === 'vote' && alive && !v.over
  const pickable = (i: number) => v.alive[i] && (
    (canNight && (myRole === 'soi' ? v.roles[i] !== 'soi' : myRole === 'baove' ? i !== v.lastGuard : myRole === 'tientri' ? i !== me : myRole === 'phuthuy' ? i !== me && !!v.potions?.poison : false)) ||
    (voting && i !== me))
  const myPick = me !== null ? (night ? v.pick[me] : v.votes[me]) : null
  const n = v.seats.length, R = n > 8 ? 132 : 120
  const bg = night ? 'radial-gradient(100% 60% at 50% 0,#1e2a6a,#0c0f2e 60%,#05061a)' : 'radial-gradient(100% 60% at 50% 0,#ffd88a55,#3a0610 70%)'
  const seenOf = (i: number) => v.seen.find((z) => z.seat === i)
  const phaseText = v.over ? (v.winner === 'dan' ? '🌞 Dân Làng thắng' : '🐺 Sói thắng') : night ? `🌙 Đêm ${v.day}` : v.phase === 'day' ? `☀️ Ngày ${v.day} · bàn bạc` : `🗳️ Ngày ${v.day} · bỏ phiếu`
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 text-ink">
      <div className="flex items-center justify-between rounded-2xl bg-[#2a0308e6] px-3 py-2 shadow-[inset_0_0_0_1.5px_#b8862f88]">
        <b className="text-[#f7d36b]">{phaseText}</b>{!v.over && <span className="font-extrabold tabular-nums">{left}s</span>}
      </div>
      <div className="relative mx-auto aspect-square w-full max-w-[380px] rounded-[28px]" style={{ background: bg }}>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-6xl drop-shadow-[0_0_30px_#ffe9a8]">{night ? '🌕' : v.over ? (v.winner === 'dan' ? '🌞' : '🐺') : '☀️'}</div>
        {v.seats.map((s, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / n, x = 50 + (Math.cos(a) * R) / 3.8, y = 50 + (Math.sin(a) * R) / 3.8
          const role = v.roles[i], dead = !v.alive[i], ok = pickable(i) && !busy, chosen = sel === i || myPick === i
          const votesFor = v.phase === 'vote' ? v.votes.filter((t) => t === i).length : 0, seen = seenOf(i)
          return (
            <button key={s.id} disabled={!ok} onClick={() => setSel(sel === i ? null : i)} aria-label={`${s.name}${dead ? ', đã chết' : ''}${role ? `, ${ROLE[role].name}` : ''}`}
              className="absolute w-16 -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: `${x}%`, top: `${y}%`, opacity: dead ? 0.42 : 1 }}>
              <span className="relative mx-auto grid size-11 place-items-center rounded-full text-lg font-extrabold text-white"
                style={{ background: COLORS[i % 12], boxShadow: chosen ? '0 0 0 3px #c9b6ff, 0 0 18px #9b7aff' : ok ? '0 0 0 2px #fff2b8' : '0 0 0 2px #f3c96a88' }}>
                {role && (dead || i === me || v.over || role === 'soi') ? ROLE[role].icon : s.name.replace('Máy ', '').slice(0, 1)}
                {dead && <span className="absolute -bottom-1 -right-2 text-base">💀</span>}
                {s.bot && !dead && <Bot size={12} className="absolute -bottom-1 -right-1 rounded-full bg-[#2a0308] p-0.5 text-[#f7d36b]" />}
                {seen && <span className="absolute -left-2 -top-1 text-sm">{seen.wolf ? '🐺' : '✅'}</span>}
                {v.bite === i && night && <span className="absolute -right-2 -top-1 text-sm">🩸</span>}
                {votesFor > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-fest px-1.5 text-[11px]">{votesFor}</span>}
              </span>
              <span className={`mt-0.5 block truncate text-[11px] ${i === me ? 'font-extrabold text-[#f7d36b]' : ''}`}>{i === me ? 'Bạn' : s.name}</span>
            </button>)
        })}
      </div>

      {myRole && !v.over && (
        <div className="flex items-center gap-3 rounded-2xl bg-[#0c0f2ee6] p-3 shadow-[inset_0_0_0_1.5px_#b8862f88]">
          <div className="grid h-20 w-14 shrink-0 place-items-center rounded-xl bg-[linear-gradient(160deg,#3a2a8a,#120a3a)] text-3xl shadow-[inset_0_0_0_2px_#c9b6ff]">{ROLE[myRole].icon}</div>
          <div className="min-w-0 text-sm"><p className="text-xs text-muted">Vai của bạn (chỉ bạn thấy){alive ? '' : ' · bạn đã chết'}</p><p className="text-lg font-extrabold text-[#e8dcff]">{ROLE[myRole].name}</p>
            <p>{night && alive ? ROLE[myRole].job : v.phase === 'vote' ? 'Chạm vào người bạn nghi là Sói rồi bấm Bỏ phiếu.' : myRole === 'soi' ? 'Giả làm dân lành, đổ nghi ngờ cho người khác.' : 'Bàn bạc với cả làng, tìm ra Sói.'}</p>
            {myRole === 'phuthuy' && v.potions && <p className="text-xs text-muted">Bình cứu: {v.potions.heal ? 'còn' : 'hết'} · Bình độc: {v.potions.poison ? 'còn' : 'hết'}</p>}
          </div>
        </div>)}

      {canNight && !v.over && (
        <div className="flex flex-wrap gap-2">
          {myRole === 'phuthuy' && v.potions?.heal && v.bite !== null && <button className="btn btn-soft flex-1" disabled={busy} onClick={() => act({ heal: !v.heal })}>{v.heal ? '✅ Sẽ cứu' : '💚 Cứu'} {v.seats[v.bite].name}</button>}
          <button className="btn btn-gold flex-1" disabled={busy || sel === null} onClick={() => act({ target: sel })}>
            {sel === null ? 'Chạm vào một người' : `${myRole === 'soi' ? '🐺 Cắn' : myRole === 'tientri' ? '🔮 Soi' : myRole === 'baove' ? '🛡️ Che' : '☠️ Đầu độc'} ${v.seats[sel].name}`}
          </button>
          {myRole === 'phuthuy' && <button className="btn btn-soft" disabled={busy} onClick={() => act({ done: true })}>Xong</button>}
        </div>)}
      {voting && <button className="btn btn-gold" disabled={busy || sel === null} onClick={() => act({ vote: sel })}>{sel === null ? (myPick !== null ? `Đã bỏ phiếu ${v.seats[myPick].name}` : 'Chạm vào người bạn nghi') : `🗳️ Bỏ phiếu treo ${v.seats[sel].name}`}</button>}
      {v.phase === 'day' && alive && !v.over && <button className="btn btn-soft" disabled={busy} onClick={() => act({ done: true })}>Bàn xong, bỏ phiếu luôn</button>}

      {(v.phase !== 'night' || myRole === 'soi') && alive && !v.over && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">{QUICK.map((q) => <button key={q} className="rounded-full bg-[#2a0308] px-2.5 py-1 text-xs font-bold text-[#f7d36b] shadow-[inset_0_0_0_1px_#b8862f]" disabled={busy} onClick={() => act({ chat: sel !== null && q.includes('nghi') ? `Tôi nghi ${v.seats[sel].name}!` : q })}>{q}</button>)}</div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { act({ chat: text }); setText('') } }}>
            <input className="field min-w-0 flex-1" value={text} maxLength={120} placeholder={night ? 'Nói riêng với bầy Sói…' : 'Nói với cả làng…'} onChange={(e) => setText(e.target.value)} aria-label="Tin nhắn" />
            <button className="btn btn-gold" disabled={busy || !text.trim()}>Gửi</button>
          </form>
        </div>)}

      <div className="max-h-56 space-y-1 overflow-y-auto rounded-2xl bg-[#2a0308e6] p-3 text-sm shadow-[inset_0_0_0_1.5px_#b8862f88]" aria-live="polite">
        {v.log.slice(-6).map((l, i) => <p key={`l${i}`} className="text-muted">{l}</p>)}
        {v.chat.slice(-12).map((c, i) => <p key={`c${i}`}><b className={c.day < 0 ? 'text-[#ff8a8a]' : 'text-[#f7d36b]'}>{c.day < 0 ? '🐺 ' : ''}{c.seat === me ? 'Bạn' : v.seats[c.seat].name}:</b> {c.text}</p>)}
      </div>

      {v.over && (
        <div className="rounded-2xl bg-[#2a0308e6] p-3 text-sm shadow-[inset_0_0_0_1.5px_#b8862f88]">
          <p className="mb-1 font-extrabold text-[#f7d36b]">Lộ vai cả làng</p>
          <div className="grid grid-cols-2 gap-1">{v.seats.map((s, i) => <span key={s.id}>{ROLE[v.roles[i]!].icon} {s.name}: {ROLE[v.roles[i]!].name}</span>)}</div>
        </div>)}
    </div>
  )
}
