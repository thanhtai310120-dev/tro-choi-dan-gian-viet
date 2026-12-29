/** Nối hai trò ván chung (Đu Quay, Rồng Hổ) với máy chủ. Máy chủ giữ giờ, nhận cược, bốc kết quả và trả thưởng. */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { connect, OnlineError, rpc } from '../../online/backend'
import { useWallet } from '../wallet'
import { usePrefs } from '../../store/settings'
import { toast } from '../../store/ui'
import { sfx } from '../../audio/sfx'

export type Game = 'dq' | 'rh' | 'tx'
export interface DQSlot { k: string; name: string; mul: number; p: number; tray?: boolean }
export interface DQTray { k: string; name: string; mul: number; keys: string[] }
export interface DQResult { k: string; mul: number; jackpot_paid?: number }
export interface RHResult { r: number[]; h: number[]; b: number[]; rc: number; hc: number; win: 'r' | 'h' | 'd' | 't' | 'x' | 'b'; keys: string[]; jackpot_paid?: number }
export interface TXResult { d: number[]; sum: number }
export interface RoundState {
  now_ms: number; now_end_ms?: number; start_s: number; max_round?: number | null; bet_secs: number; show_secs: number; enabled: boolean; bets: number[]
  config: { slots?: DQSlot[]; trays?: DQTray[]; mul?: Record<string, number>; jackpot_share?: number }
  jackpot: number; mine: Record<string, number>; result: (DQResult & RHResult & Partial<TXResult>) | null; my_payout: number | null; xu: number
  recent: (DQResult & RHResult & Partial<TXResult>)[]; winners: { name: string; won: number }[]
  feed?: { uid?: string; name: string; choice: string; amount: number; payout: number | null; t: number }[]
  players?: { name: string; amount: number; payout: number | null }[]
  top?: { name: string; won: number }[]
  road?: string[]
  /** Tổng xu và số người đã đặt mỗi cửa trong ván đang chạy. */
  pool?: Record<string, { xu: number; n: number }>
  /** Mỗi ô đã bao nhiêu ván liên tiếp chưa ra. */
  miss?: Record<string, number>
  /** Mốc 12 giờ đang chạy (giây epoch) và tổng xu cược của mọi người trong mốc. */
  win_s?: number; win_e?: number; win_total?: number
  bettors?: { uid: string; name: string; amount: number }[]
  last_jp?: { window_s: number; pot: number; total: number; players: number } | null
  my_jp?: { window_s: number; xu: number } | null
  /** Rồng Hổ: lá chung đầu tiên, lật ngay khi mở ván. */
  peek?: number[]
}

export function useRound(game: Game) {
  const [st, setSt] = useState<RoundState | null>(null)
  const [err, setErr] = useState('')
  const skew = useRef(0)
  /** Ván đã lật xong bài trên màn hình, và số xu máy chủ trả về đang chờ tới lúc đó mới hiện. */
  const revealed = useRef(0), held = useRef<number | null>(null)
  const reveal = useCallback((start: number) => {
    revealed.current = start
    if (held.current !== null) { useWallet.getState().set(held.current); held.current = null }
  }, [])
  const samples = useRef<{ k: number; net: number }[]>([])
  const [now, setNow] = useState(Date.now())
  const busy = useRef(false)
  /** Cược đã bấm nhưng máy chủ chưa trả lời: mã cược → số xu. */
  const pend = useRef(new Map<string, number>())

  const load = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      await connect()
      const t0 = Date.now(), s = await rpc<RoundState>('round_state', { p_game: game }), t1 = Date.now()
      // Lệch giờ kiểu NTP: trừ thời gian máy chủ xử lý; giữ mẫu có đường truyền nhanh nhất trong 12 lần gần đây
      // để đồng hồ ván không nhảy khi mạng chậm (tránh báo hết giờ sớm, màn hình nhảy qua lại).
      const se = s.now_end_ms ?? s.now_ms, net = Math.max(0, (t1 - t0) - (se - s.now_ms))
      samples.current = [...samples.current.slice(-11), { k: ((s.now_ms - t0) + (se - t1)) / 2, net }]
      const best = samples.current.reduce((a, b) => (b.net < a.net ? b : a))
      skew.current = best.k
      setErr('')
      if (pend.current.size) {
        // Đang có cược chưa được máy chủ xác nhận: giữ phần cược và số xu đang hiện để khỏi nhảy số.
        setSt((old) => (old && old.start_s === s.start_s ? { ...s, mine: old.mine, xu: old.xu } : s))
      } else if (s.result && revealed.current !== s.start_s) {
        // Ván vừa có kết quả nhưng chưa lật xong bài: giữ số xu đang hiện, lật xong mới cộng hoặc trừ.
        held.current = Number(s.xu); setSt(s)
      } else { held.current = null; setSt(s); useWallet.getState().set(Number(s.xu)) }
      // Vừa được chia hũ Jackpot của mốc 12 giờ trước: báo một lần.
      const jp = s.my_jp
      if (jp && Number(jp.xu) > 0) {
        const key = `jp-seen-${game}`
        let seen = ''
        try { seen = localStorage.getItem(key) ?? '' } catch { /* bỏ qua */ }
        if (seen !== String(jp.window_s)) {
          try { localStorage.setItem(key, String(jp.window_s)) } catch { /* bỏ qua */ }
          sfx.win(); toast(`Hũ Jackpot vừa chia: bạn nhận +${Math.round(Number(jp.xu)).toLocaleString('vi-VN')} xu`, 'good')
        }
      }
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)) } finally { busy.current = false }
  }, [game])

  useEffect(() => { void load(); const i = setInterval(() => setNow(Date.now() + skew.current), 500); return () => clearInterval(i) }, [load])

  const period = st ? st.bet_secs + st.show_secs : 0
  const start = st ? Math.floor(now / 1000 / period) * period : 0
  const into = st ? now / 1000 - start : 0
  const phase: 'bet' | 'show' = st && into < st.bet_secs ? 'bet' : 'show'
  const fresh = !!st && st.start_s === start
  const result = fresh && phase === 'show' ? st!.result : null

  // Sang ván mới, hoặc hết giờ đặt cược mà chưa có kết quả: hỏi lại máy chủ.
  const has = !!st, hasResult = !!st?.result
  useEffect(() => { if (has && !fresh) void load() }, [has, fresh, start, load])
  useEffect(() => {
    if (!has || !fresh || phase !== 'show' || hasResult) return
    const t = setTimeout(() => void load(), 400), i = setInterval(() => { if (!document.hidden) void load() }, 1500)
    return () => { clearTimeout(t); clearInterval(i) }
  }, [has, fresh, phase, hasResult, load])
  // Trong lúc đặt cược: cập nhật cược của mọi người, hũ Jackpot.
  // Giảm tải máy chủ: 6 giây một lần, tab bị ẩn thì không hỏi.
  useEffect(() => { if (phase !== 'bet') return; const i = setInterval(() => { if (!document.hidden) void load() }, 6000); return () => clearInterval(i) }, [phase, load])

  const spent = useRef({ round: 0, amt: 0 })
  const queue = useRef<{ id: string; choice: string; amount: number; round: number }[]>([])
  const flying = useRef(false)
  const flush = useCallback(async () => {
    if (flying.current || !queue.current.length) return
    flying.current = true
    const batch = queue.current.splice(0, 200), round = batch[0].round
    try {
      const r = await rpc<{ xu: number; mine: Record<string, number>; start_s: number }>('place_bets', {
        p_game: game, p_bets: batch.map(({ id, choice, amount }) => ({ id, choice, amount })), p_name: usePrefs.getState().name || 'Khách' })
      for (const b of batch) pend.current.delete(b.id)
      if (!pend.current.size && r.start_s === round) {
        setSt((s) => s && s.start_s === round ? { ...s, mine: r.mine ?? s.mine, xu: r.xu } : s)
        useWallet.getState().set(Number(r.xu))
      }
    } catch (e) {
      for (const b of batch) pend.current.delete(b.id)
      sfx.error()
      toast(e instanceof OnlineError ? e.message : 'Mất kết nối, cược này chưa được nhận.', 'error')
      spent.current.round = 0
      if (!pend.current.size) void load()
    } finally {
      flying.current = false
      if (queue.current.length) void flush()
    }
  }, [game, load])

  const bet = useCallback(async (choice: string, amount: number) => {
    if (!st || phase !== 'bet') { sfx.error(); toast('Hết giờ đặt cược ván này rồi, đợi ván sau nhé.', 'error'); return }
    if (useWallet.getState().xu < amount) { sfx.error(); toast('Không đủ xu cho mức cược này.', 'error'); return }
    // Giới hạn tổng cược mỗi ván của mỗi người (admin không giới hạn): chơi cho vui, không cuốn quá đà.
    if (spent.current.round !== st.start_s) spent.current = { round: st.start_s, amt: Object.values(st.mine).reduce((a, b) => a + b, 0) }
    if (st.max_round && spent.current.amt + amount > st.max_round) {
      sfx.error(); toast(`Mỗi ván chỉ được cược tối đa ${st.max_round.toLocaleString('vi-VN')} xu, chơi cho vui thôi nhé.`, 'error'); return
    }
    spent.current.amt += amount
    sfx.tap()
    const id = crypto.randomUUID()
    pend.current.set(id, amount)
    // Hiện ngay trên màn hình; các lần bấm được gom lại gửi một lần (mỗi lúc chỉ một lần gọi máy chủ) để khỏi nghẽn.
    setSt((s) => s && { ...s, mine: { ...s.mine, [choice]: (s.mine[choice] ?? 0) + amount } })
    useWallet.getState().set(useWallet.getState().xu - amount)
    queue.current.push({ id, choice, amount, round: st.start_s })
    if (!flying.current) setTimeout(() => void flush(), 120)
  }, [st, phase, flush])

  // Đặt như ván trước: luôn là ván cuối cùng mình đã đặt (lưu trên máy ngay khi đặt), thoát ra vào lại vẫn còn.
  const lastKey = `last-bet-${game}`
  const [last, setLast] = useState<Record<string, number> | null>(() => {
    try { const v = JSON.parse(localStorage.getItem(lastKey) ?? 'null'); return v && v.mine ? v.mine : v } catch { return null }
  })
  useEffect(() => {
    if (!st || !Object.values(st.mine).some((v) => v > 0)) return
    setLast(st.mine); try { localStorage.setItem(lastKey, JSON.stringify({ start: st.start_s, mine: st.mine })) } catch { /* bỏ qua */ }
  }, [st, lastKey])
  const lastTotal = last ? Object.values(last).reduce((a, b) => a + b, 0) : 0
  const repeat = useCallback(() => {
    if (!st || !last) return
    if (phase !== 'bet') { sfx.error(); toast('Hết giờ đặt cược ván này rồi, đợi ván sau nhé.', 'error'); return }
    if (useWallet.getState().xu < lastTotal) { sfx.error(); toast(`Cần ${lastTotal.toLocaleString('vi-VN')} xu để đặt như ván trước.`, 'error'); return }
    const now = Object.values(st.mine).reduce((a, b) => a + b, 0)
    if (st.max_round && now + lastTotal > st.max_round) { sfx.error(); toast(`Mỗi ván chỉ được cược tối đa ${st.max_round.toLocaleString('vi-VN')} xu, ván trước đặt ${lastTotal.toLocaleString('vi-VN')} xu nên không đặt lại được.`, 'error'); return }
    const chips = [...st.bets].sort((a, b) => b - a)
    for (const [k, v] of Object.entries(last)) {
      let left = v
      for (const c of chips) while (left >= c) { void bet(k, c); left -= c }
    }
  }, [st, last, lastTotal, phase, bet])

  // Ai đang mở trò này (kênh hiện diện của Supabase Realtime).
  const [online, setOnline] = useState<{ uid: string; name: string }[]>([])
  useEffect(() => {
    let ch: RealtimeChannel | null = null, dead = false
    void connect().then(async (c) => {
      if (dead) return
      const { data } = await c.auth.getUser()
      const me = data.user?.id ?? crypto.randomUUID()
      setOnline([{ uid: me, name: usePrefs.getState().name || 'Khách' }])
      ch = c.channel(`mg-${game}`, { config: { presence: { key: me } } })
      ch.on('presence', { event: 'sync' }, () => {
        const st = ch!.presenceState<{ name: string }>()
        const list = Object.entries(st).map(([uid, v]) => ({ uid, name: v[0]?.name ?? 'Khách' }))
        setOnline(list.some((x) => x.uid === me) ? list : [{ uid: me, name: usePrefs.getState().name || 'Khách' }, ...list])
      }).subscribe((s) => { if (s === 'SUBSCRIBED') void ch!.track({ name: usePrefs.getState().name || 'Khách' }) })
    }).catch(() => undefined)
    return () => { dead = true; if (ch) void ch.unsubscribe() }
  }, [game])

  return { st, err, now, phase, start, into, period, result, fresh, bet, reload: load, online, repeat, lastTotal, reveal }
}

export const history = (game: Game) => rpc<{ mine: { start_s: number; amount: number; payout: number; choices: string; result: (DQResult & RHResult & Partial<TXResult>) | null }[]; top: { name: string; won: number }[] }>('round_history', { p_game: game })
