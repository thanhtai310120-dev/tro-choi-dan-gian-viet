/**
 * Ví xu chung cho mọi trò. Số xu thật nằm trên máy chủ (bảng wallets); máy người chơi chỉ giữ bản sao để hiện ngay.
 * Bản chạy không có máy chủ (thử nghiệm, chưa cấu hình Supabase) thì ví nằm trên máy như trước. Xu chỉ để chơi vui, không đổi ra tiền.
 */
import { create } from 'zustand'
import { connect, onlineConfigured, rpc } from '../online/backend'

const KEY = 'tet-wallet', START = 1000
const read = () => { try { const n = Number(JSON.parse(localStorage.getItem(KEY) ?? 'null')?.xu); return Number.isFinite(n) ? Math.max(0, Math.round(n)) : START } catch { return START } }
const write = (xu: number) => { try { localStorage.setItem(KEY, JSON.stringify({ xu })) } catch { /* trình duyệt chặn lưu */ } }
/** Ván nào đã ghi vào ví rồi (để không ghi hai lần). */
const DONE = 'tet-settled'
const done = new Set<string>((() => { try { return JSON.parse(sessionStorage.getItem(DONE) ?? '[]') as string[] } catch { return [] } })())
const remember = (k: string) => { done.add(k); try { sessionStorage.setItem(DONE, JSON.stringify([...done].slice(-300))) } catch { /* */ } }

interface Wallet {
  xu: number
  /** Đã lấy được số xu thật từ máy chủ chưa. */
  synced: boolean
  /** Ghi kết quả một ván: delta là số xu thắng (dương) hoặc thua (âm) của riêng ván đó. */
  settle(key: string, delta: number): void
  lixi(): void
  set(xu: number): void
  refresh(): Promise<void>
}

export const useWallet = create<Wallet>((set, get) => ({
  xu: read(),
  synced: false,
  settle: (key, d) => {
    if (done.has(key)) return
    remember(key)
    // Chỉ gửi phần thắng thua của ván, không gửi số xu trên bàn: số xu trên bàn có thể đã cũ
    // (ví vừa được tặng, vừa ăn Đu Quay/Rồng Hổ ở tab khác), gửi nó sẽ ghi đè và làm mất xu.
    const delta = Math.round(Number(d) || 0)
    get().set(get().xu + delta)
    if (onlineConfigured && delta) void rpc<number>('wallet_settle', { p_key: key.slice(0, 80), p_delta: delta }).then((n) => get().set(Number(n))).catch(() => get().refresh())
  },
  lixi: () => {
    if (!onlineConfigured) { get().set(START); return }
    get().set(Math.max(get().xu, START))
    void connect().then(() => rpc<number>('wallet_lixi', {})).then((n) => get().set(Number(n))).catch(() => get().refresh())
  },
  set: (xu) => { const v = Math.max(0, Math.round(xu)); write(v); set({ xu: v }) },
  refresh: async () => {
    if (!onlineConfigured) return
    try {
      await connect()
      const w = await rpc<{ xu: number }>('wallet_get', {})
      get().set(Number(w.xu)); set({ synced: true })
    } catch { /* mất mạng: giữ số đang hiện */ }
  },
}))
/** Số xu mang vào bàn: hết xu thì được lì xì lại 1.000. */
export const walletXu = () => { const w = useWallet.getState(); if (w.xu <= 0) w.lixi(); return useWallet.getState().xu }
addEventListener('storage', (e) => { if (e.key === KEY) useWallet.setState({ xu: read() }) })
