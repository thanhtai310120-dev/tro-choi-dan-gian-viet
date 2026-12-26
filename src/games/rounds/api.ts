/** Nối hai trò ván chung (Đu Quay, Rồng Hổ) với máy chủ. Máy chủ giữ giờ, nhận cược, bốc kết quả và trả thưởng. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { connect, OnlineError, rpc } from '../../online/backend'
import { useWallet } from '../wallet'
import { usePrefs } from '../../store/settings'
import { toast } from '../../store/ui'
import { sfx } from '../../audio/sfx'

export type Game = 'dq' | 'rh'
export interface DQSlot { k: string; name: string; mul: number; p: number }
export interface DQTray { k: string; name: string; mul: number; keys: string[] }
export interface DQResult { k: string; mul: number; jackpot_paid?: number }
export interface RHResult { r: number[]; h: number[]; b: number[]; rc: number; hc: number; win: 'r' | 'h' | 'd'; keys: string[]; jackpot_paid?: number }
export interface RoundState {
  now_ms: number; start_s: number; bet_secs: number; show_secs: number; enabled: boolean; bets: number[]
  config: { slots?: DQSlot[]; trays?: DQTray[]; mul?: Record<string, number>; jackpot_share?: number }
  jackpot: number; mine: Record<string, number>; result: (DQResult & RHResult) | null; my_payout: number | null; xu: number
  recent: (DQResult & RHResult)[]; winners: { name: string; won: number }[]
}

export function useRound(game: Game) {
  const [st, setSt] = useState<RoundState | null>(null)
  const [err, setErr] = useState('')
  const skew = useRef(0)
  const [now, setNow] = useState(Date.now())
  const busy = useRef(false)

  const load = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      await connect()
      const t0 = Date.now(), s = await rpc<RoundState>('round_state', { p_game: game }), t1 = Date.now()
      skew.current = s.now_ms - (t0 + t1) / 2
      setSt(s); setErr('')
      useWallet.getState().set(Number(s.xu))
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)) } finally { busy.current = false }
  }, [game])

  useEffect(() => { void load(); const i = setInterval(() => setNow(Date.now() + skew.current), 200); return () => clearInterval(i) }, [load])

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
    const t = setTimeout(() => void load(), 250), i = setInterval(() => void load(), 900)
    return () => { clearTimeout(t); clearInterval(i) }
  }, [has, fresh, phase, hasResult, load])
  // Trong lúc đặt cược thì cập nhật hũ Jackpot vài giây một lần.
  useEffect(() => { if (phase !== 'bet') return; const i = setInterval(() => void load(), 6000); return () => clearInterval(i) }, [phase, load])

  const pending = useRef(0)
  const bet = useCallback(async (choice: string, amount: number) => {
    if (!st || phase !== 'bet') { sfx.error(); toast('Hết giờ đặt cược ván này rồi, đợi ván sau nhé.', 'error'); return }
    if (useWallet.getState().xu < amount) { sfx.error(); toast('Không đủ xu cho mức cược này.', 'error'); return }
    sfx.tap(); pending.current++
    // Hiện ngay trên màn hình, máy chủ xác nhận sau.
    setSt((s) => s && { ...s, mine: { ...s.mine, [choice]: (s.mine[choice] ?? 0) + amount } })
    useWallet.getState().set(useWallet.getState().xu - amount)
    try {
      const s = await rpc<RoundState>('place_bet', { p_game: game, p_id: crypto.randomUUID(), p_choice: choice, p_amount: amount, p_name: usePrefs.getState().name || 'Khách' })
      pending.current--
      if (!pending.current) { setSt(s); useWallet.getState().set(Number(s.xu)) }
    } catch (e) {
      pending.current--; sfx.error()
      toast(e instanceof OnlineError ? e.message : 'Mất kết nối, cược này chưa được nhận.', 'error')
      void load()
    }
  }, [st, phase, game, load])

  return { st, err, now, phase, start, into, period, result, fresh, bet, reload: load }
}

export const history = (game: Game) => rpc<{ mine: { start_s: number; amount: number; payout: number; choices: string; result: (DQResult & RHResult) | null }[]; top: { name: string; won: number }[] }>('round_history', { p_game: game })
