/** Bạn bè, ai đang online (kênh hiện diện "sảnh"), và hiệu ứng quà nổ xu. */
import { create } from 'zustand'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { connect, rpc } from '../online/backend'
import { useAccount } from '../online/account'
import { usePrefs } from '../store/settings'
import { useUI } from '../store/ui'

export interface Friend { uid: string; name: string; code: string; t: number }
interface FriendsState { friends: Friend[]; incoming: Friend[]; outgoing: Friend[]; loaded: boolean; online: Record<string, { name: string; page: string }>; refresh(): Promise<void>; set(v: Partial<FriendsState>): void }
export const useFriends = create<FriendsState>((set) => ({
  friends: [], incoming: [], outgoing: [], loaded: false, online: {},
  refresh: async () => {
    if (!useAccount.getState().profile) { set({ friends: [], incoming: [], outgoing: [], loaded: true }); return }
    try { const r = await rpc<{ friends: Friend[]; incoming: Friend[]; outgoing: Friend[] }>('friend_list', {}); set({ ...r, loaded: true }) } catch { /* mất mạng */ }
  },
  set: (v) => set(v),
}))
export const PAGE_NAME: Record<string, string> = { cr: 'phòng trò chuyện', dq: 'Đu Quay', rh: 'Rồng Hổ', tx: 'Tài Xỉu', gplay: 'Bài Tết', table: 'Bàn Tết online', play: 'Lô Tô', room: 'Lô Tô' }

export { GIFTS as ITEMS } from './gifts'
export type ItemKey = string

export interface Burst { id: number; item: ItemKey | null; qty: number; amount: number; line: string; pct?: number | null; pcts?: number[] | null }
export const useBurst = create<{ queue: Burst[]; push(b: Omit<Burst, 'id'>): void; pop(): void }>((set) => ({
  queue: [], push: (b) => set((s) => ({ queue: [...s.queue, { ...b, id: Date.now() + Math.random() }] })), pop: () => set((s) => ({ queue: s.queue.slice(1) })),
}))

/** Vào sảnh: báo mình đang online và đang ở trang nào, nghe ai khác đang online. Chạy một lần trong App. */
let ch: RealtimeChannel | null = null
export function startLobby() {
  const join = async () => {
    const profile = useAccount.getState().profile
    if (ch) { void ch.unsubscribe(); ch = null }
    if (!profile) { useFriends.getState().set({ online: {} }); return }
    const c = await connect()
    const me = profile.id
    ch = c.channel('lobby', { config: { presence: { key: me } } })
    const meta = () => ({ name: profile.display_name || usePrefs.getState().name || 'Người chơi', page: useUI.getState().route.page })
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch!.presenceState<{ name: string; page: string }>()
      const online: Record<string, { name: string; page: string }> = {}
      for (const [uid, v] of Object.entries(st)) if (v[0]) online[uid] = { name: v[0].name, page: v[0].page }
      useFriends.getState().set({ online })
    }).subscribe((s) => { if (s === 'SUBSCRIBED') void ch!.track(meta()) })
    void useFriends.getState().refresh()
  }
  let last: string | undefined
  useAccount.subscribe((s) => { const id = s.profile?.id; if (id !== last) { last = id; void join().catch(() => undefined) } })
  useUI.subscribe((s, p) => { if (ch && s.route.page !== p.route.page) { const pr = useAccount.getState().profile; if (pr) void ch.track({ name: pr.display_name, page: s.route.page }) } })
  setInterval(() => { if (useAccount.getState().profile && !document.hidden) void useFriends.getState().refresh() }, 60_000)
}
