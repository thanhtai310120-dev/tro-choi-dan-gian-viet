/** Phòng trò chuyện: lấy trạng thái phòng từ máy chủ (máy chủ kiểm tra quyền vào phòng mỗi lần). */
import { useCallback, useEffect, useRef, useState } from 'react'
import { OnlineError, rpc } from '../online/backend'
import type { ItemKey } from '../social/store'
import type { Style } from '../social/charm'

export interface Seat { seat: number; uid: string; name: string; mic: boolean }
export interface Person { uid: string; name: string; muted: boolean }
export interface Msg { id: number; uid: string | null; name: string; kind: 'text' | 'gift' | 'system'; body: string; t: number; meta?: { enter?: string; lv?: number; vip?: number; item: ItemKey; qty: number; pct: number; pcts?: number[]; amount: number; paid: number; to: string; to_name: string } | null }
export interface RoomInfo { id: string; name: string; notice: string; color: string; owner: string; owner_name: string; locked: boolean; locked_seats: number[]; bg?: number; charm?: number }
export interface RoomState { room: RoomInfo; me: { uid: string; owner: boolean; muted: boolean }; chan: string; seats: Seat[]; people: Person[]; banned: { uid: string; name: string }[] | null; messages: Msg[]; styles?: Record<string, Style> }
type Poll = RoomState | { need_join: true; locked: boolean; banned: boolean } | { kicked: true; banned: boolean }

export function useRoom(id: string) {
  const [st, setSt] = useState<RoomState | null>(null), [msgs, setMsgs] = useState<Msg[]>([])
  const [gate, setGate] = useState<null | 'password' | 'banned' | 'kicked' | 'none'>(null), [err, setErr] = useState('')
  const after = useRef(0), onGift = useRef<(m: Msg) => void>(() => undefined), first = useRef(true)
  const take = useCallback((r: Poll) => {
    if ('kicked' in r) { setGate(r.banned ? 'banned' : 'kicked'); setSt(null); return false }
    if ('need_join' in r) { setGate(r.banned ? 'banned' : r.locked ? 'password' : 'none'); return false }
    setGate(null); setSt((old) => ({ ...r, styles: { ...(old?.styles ?? {}), ...(r.styles ?? {}) } }))
    if (r.messages.length) {
      after.current = Math.max(after.current, ...r.messages.map((m) => m.id))
      if (!first.current) r.messages.filter((m) => m.kind === 'gift').forEach((m) => onGift.current(m))
      setMsgs((old) => { const seen = new Set(old.map((m) => m.id)); return [...old, ...r.messages.filter((m) => !seen.has(m.id))].slice(-200) })
    }
    first.current = false
    return true
  }, [])
  const join = useCallback(async (pw?: string) => {
    try { setErr(''); take(await rpc<Poll>('room_join', { p_room: id, p_password: pw ?? null })) }
    catch (e) { const c = e instanceof OnlineError ? e.code : ''; if (c === 'ROOM_LOCKED') setGate('password'); else if (c === 'ROOM_BANNED') setGate('banned'); else setErr(e instanceof Error ? e.message : String(e)) }
  }, [id, take])
  const poll = useCallback(async () => { try { take(await rpc<Poll>('room_poll', { p_room: id, p_after: after.current })) } catch { /* mất mạng: thử lại lần sau */ } }, [id, take])
  useEffect(() => { after.current = 0; first.current = true; setMsgs([]); void join() }, [id, join])
  useEffect(() => { if (gate) return; const i = setInterval(() => { if (!document.hidden) void poll() }, 1200); return () => clearInterval(i) }, [gate, poll])
  useEffect(() => () => { void rpc('room_leave', { p_room: id }).catch(() => undefined) }, [id])
  const act = useCallback(async (fn: string, args: Record<string, unknown>) => { await rpc(fn, { p_room: id, ...args }); await poll() }, [id, poll])
  return { st, msgs, gate, err, join, poll, act, onGift }
}

export interface RoomCard { id: string; name: string; color: string; notice: string; owner: string; owner_name: string; locked: boolean; online: number; charm?: number; seated: { uid: string; name: string; mic: boolean }[] }
export interface ProfileInfo { uid: string; name: string; code: string; since: number; friends: number; gifts_in: number; wagered: number; style?: Style; room: { id: string; name: string; color: string; notice: string; locked: boolean; online: number; charm?: number } | null }
export const ROOM_PRICE = 5_000_000
