/**
 * Treo phòng: phiên phòng trò chuyện sống ngoài trang phòng. Rời trang (về sảnh, chơi game) vẫn ở trong phòng,
 * giọng nói vẫn chạy, chỉ khi bấm Thoát phòng hoặc tắt tab mới ra. Mỗi lần vào phòng mới chỉ hiện tin nhắn từ lúc vào.
 */
import { create } from 'zustand'
import { OnlineError, rpc } from '../online/backend'
import type { Msg, RoomState } from './api'
import { Voice } from './voice'

type Poll = RoomState | { need_join: true; locked: boolean; banned: boolean } | { kicked: true; banned: boolean }
type Gate = null | 'password' | 'banned' | 'kicked' | 'none'
interface Session {
  id: string | null; st: RoomState | null; msgs: Msg[]; gate: Gate; err: string
  /** Đang mở trang phòng nào (null: đang ở trang khác, phòng đang treo). */
  onPage: string | null; micOn: boolean; blocked: boolean; unread: number
  enter(id: string): void; join(pw?: string): Promise<void>; poll(): Promise<void>; act(fn: string, args: Record<string, unknown>): Promise<void>
  leave(): void; setOnPage(id: string | null): void; setMic(on: boolean): Promise<boolean>
}

let after = 0, baseline: number | null = null, voice: Voice | null = null, lastPoll = 0
export let onGift: (m: Msg) => void = () => undefined
export const setOnGift = (f: (m: Msg) => void) => { onGift = f }
export const getVoice = () => voice

export const useRoomSession = create<Session>((set, get) => {
  const take = (r: Poll) => {
    if ('kicked' in r) { stopVoice(); set({ gate: r.banned ? 'banned' : 'kicked', st: null }); return }
    if ('need_join' in r) { set({ gate: r.banned ? 'banned' : r.locked ? 'password' : 'none' }); return }
    const s = get()
    set({ gate: null, st: { ...r, styles: { ...(s.st?.styles ?? {}), ...(r.styles ?? {}) } } })
    if (r.messages.length) after = Math.max(after, ...r.messages.map((m) => m.id))
    if (baseline === null) {
      // Lần đầu vào phòng trong phiên này: bỏ qua lịch sử cũ, chỉ hiện từ bây giờ.
      baseline = after
      set({ msgs: [{ id: -1, uid: null, name: '', kind: 'system', body: `Bạn đã vào phòng ${r.room.name}.`, t: Date.now() / 1000 }] })
    } else {
      const fresh = r.messages.filter((m) => m.id > baseline!)
      if (fresh.length) {
        const seen = new Set(s.msgs.map((m) => m.id)), add = fresh.filter((m) => !seen.has(m.id))
        if (add.length) {
          if (s.onPage === s.id) add.filter((m) => m.kind === 'gift').forEach((m) => onGift(m))
          set({ msgs: [...get().msgs, ...add].slice(-200), unread: s.onPage === s.id ? 0 : s.unread + add.filter((m) => m.kind !== 'system').length })
        }
      }
    }
    // Giọng nói: bật kênh khi đã vào phòng, giữ chạy cả khi đang ở trang khác.
    const st = get().st!
    if (!voice && typeof RTCPeerConnection !== 'undefined') { const v = new Voice(st.me.uid, st.chan, () => set({ blocked: v.blocked })); voice = v; void v.start() }
    voice?.sync(st.people.map((p) => p.uid), st.seats.map((x) => x.uid))
    if (get().micOn && !st.seats.some((x) => x.uid === st.me.uid)) { void voice?.setMic(false); set({ micOn: false }) }
  }
  const stopVoice = () => { voice?.stop(); voice = null; set({ micOn: false, blocked: false }) }
  return {
    id: null, st: null, msgs: [], gate: null, err: '', onPage: null, micOn: false, blocked: false, unread: 0,
    enter: (id) => {
      const s = get()
      if (s.id === id && (s.st || s.gate)) { set({ unread: 0 }); return }
      if (s.id && s.id !== id) get().leave()
      after = 0; baseline = null
      set({ id, st: null, msgs: [], gate: null, err: '', unread: 0 })
      void get().join()
    },
    join: async (pw) => {
      const id = get().id; if (!id) return
      try { set({ err: '' }); take(await rpc<Poll>('room_join', { p_room: id, p_password: pw ?? null })); lastPoll = Date.now() }
      catch (e) { const c = e instanceof OnlineError ? e.code : ''; if (c === 'ROOM_LOCKED') set({ gate: 'password' }); else if (c === 'ROOM_BANNED') set({ gate: 'banned' }); else set({ err: e instanceof Error ? e.message : String(e) }) }
    },
    poll: async () => {
      const id = get().id; if (!id || get().gate) return
      lastPoll = Date.now()
      try { const r = await rpc<Poll>('room_poll', { p_room: id, p_after: after }); if (get().id === id) take(r) } catch { /* mất mạng: thử lại lần sau */ }
    },
    act: async (fn, args) => { await rpc(fn, { p_room: get().id, ...args }); await get().poll() },
    leave: () => {
      const id = get().id; if (!id) return
      stopVoice(); after = 0; baseline = null
      set({ id: null, st: null, msgs: [], gate: null, err: '', unread: 0 })
      void rpc('room_leave', { p_room: id }).catch(() => undefined)
    },
    setOnPage: (id) => set(id ? { onPage: id, unread: 0 } : { onPage: null }),
    setMic: async (on) => { if (!(await voice?.setMic(on))) return false; set({ micOn: on }); voice?.unblock(); return true },
  }
})

// Đang mở trang phòng: 1,2 giây hỏi một lần. Phòng đang treo: 15 giây một lần (đủ để vẫn hiện là đang trong phòng).
setInterval(() => {
  const s = useRoomSession.getState()
  if (!s.id || s.gate) return
  const gap = s.onPage === s.id && !document.hidden ? 1200 : 15000
  if (Date.now() - lastPoll >= gap - 100) void s.poll()
}, 1200)
// Tắt tab hoặc tải lại trang: rời phòng.
addEventListener('pagehide', () => { const id = useRoomSession.getState().id; if (id) void rpc('room_leave', { p_room: id }).catch(() => undefined) })
