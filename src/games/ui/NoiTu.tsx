import { useEffect, useRef, useState } from 'react'
import { Bot } from 'lucide-react'
import { dictReady, loadDict, tail, type NTState } from '../noitu'
import type { BoardProps } from './boards'

const COLORS = ['#c8102e', '#1f7a5a', '#e8641c', '#7a3ad0', '#2a6ad0', '#b8860b', '#c83a8a', '#3a8a8a']

export function NoiTuBoard({ v: raw, me, act, now, busy }: BoardProps) {
  const v = raw as NTState, myTurn = me !== null && v.turn === me && !v.over
  const [text, setText] = useState(''), [ready, setReady] = useState(dictReady()), input = useRef<HTMLInputElement>(null)
  useEffect(() => { void loadDict().then(() => setReady(true)) }, [])
  useEffect(() => { setText(''); if (myTurn) input.current?.focus() }, [v.word, v.turn, myTurn])
  const sec = Number(v.settings.turnSec) || 12, left = v.due ? Math.max(0, Math.ceil((v.due - now) / 1000)) : 0
  const pct = v.due ? Math.max(0, Math.min(1, (v.due - now) / (sec * 1000))) : 0, syl = tail(v.word)
  const send = () => { const w = text.trim(); if (w) act({ word: `${syl} ${w}` }) }
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 text-ink">
      <div className="flex flex-wrap justify-center gap-2 rounded-2xl bg-[#2a0308e6] p-3 shadow-[inset_0_0_0_1.5px_#b8862f88]">
        {v.seats.map((s, i) => {
          const out = v.lives[i] <= 0, turn = i === v.turn && !v.over
          return (
            <div key={s.id} className={`w-[72px] text-center ${out ? 'opacity-45' : ''}`}>
              <div className="relative mx-auto grid size-11 place-items-center rounded-full font-extrabold text-white" style={{ background: out ? '#555' : COLORS[i % 8], boxShadow: turn ? '0 0 0 3px #fff2b8, 0 0 14px #f7d36b' : '0 0 0 2px #f3c96a' }}>
                {s.name.replace('Máy ', '').slice(0, 1)}{s.bot && <Bot size={13} className="absolute -bottom-1 -right-1 rounded-full bg-[#2a0308] p-0.5 text-[#f7d36b]" />}
              </div>
              <div className={`mt-1 truncate text-xs ${turn ? 'font-extrabold text-[#f7d36b]' : ''}`}>{i === me && s.name === 'Bạn' ? 'Bạn' : `${s.name}${i === me ? ' (bạn)' : ''}`}</div>
              <div className="text-xs" aria-label={`${v.lives[i]} tim`}>{out ? '💀' : Array.from({ length: Number(v.settings.lives) || 3 }, (_, k) => (k < v.lives[i] ? '❤️' : '🤍')).join('')}</div>
            </div>)
        })}
      </div>
      <div className="text-center">
        <p className="text-sm text-muted">Từ hiện tại</p>
        <p className="font-slab text-[clamp(38px,11vw,56px)] font-black leading-tight text-[#fff6cf] [text-shadow:0_4px_0_#6e0a16]">{v.word}</p>
        {!v.over && <p className="mt-1">Nối tiếp bằng chữ <b className="text-xl text-[#f7d36b]">“{syl}”</b></p>}
      </div>
      {!v.over && v.due && (
        <div className="mx-auto grid size-20 place-items-center rounded-full shadow-[0_0_0_3px_#b8862f]" style={{ background: `conic-gradient(${left <= 3 ? '#ff5a5a' : '#f7d36b'} 0 ${pct * 100}%, #2a0308 0)` }}>
          <div className="grid size-16 place-items-center rounded-full bg-[#3a0610] text-2xl font-extrabold tabular-nums">{left}</div>
        </div>)}
      <p className="text-center text-sm" aria-live="polite">{v.log.at(-1)}</p>
      {myTurn && (
        <form className="flex items-center gap-2 rounded-2xl bg-[#2a0308e6] p-2 shadow-[inset_0_0_0_1.5px_#b8862f88]" onSubmit={(e) => { e.preventDefault(); send() }}>
          <span className="pl-2 text-lg font-extrabold text-[#f7d36b]">{syl}</span>
          <input ref={input} className="field min-w-0 flex-1" value={text} maxLength={12} autoComplete="off" autoCapitalize="off" placeholder={ready ? 'gõ chữ tiếp theo…' : 'đang tải từ điển…'} onChange={(e) => setText(e.target.value)} aria-label={`Chữ nối sau ${syl}`} />
          <button className="btn btn-gold" disabled={busy || !text.trim() || !ready}>Nối</button>
          <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => act({ skip: true })}>Chịu</button>
        </form>)}
      {!myTurn && !v.over && <p className="grid min-h-12 place-items-center rounded-xl bg-[#2a0308e6] text-sm font-semibold shadow-[inset_0_0_0_1px_#b8862f88]">Đang chờ {v.seats[v.turn].name} nối…</p>}
      <div>
        <p className="mb-1 text-xs text-muted">Chuỗi đã nối ({v.used.length} từ)</p>
        <div className="flex flex-wrap gap-1.5">{v.used.slice(-24).map((w) => <span key={w} className="rounded-full bg-[#2a0308] px-2.5 py-0.5 text-xs font-bold text-[#f7d36b] shadow-[inset_0_0_0_1px_#b8862f]">{w}</span>)}</div>
      </div>
    </div>
  )
}
