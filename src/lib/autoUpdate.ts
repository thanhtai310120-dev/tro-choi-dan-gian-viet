/**
 * Tự cập nhật: mỗi phút xem version.json trên máy chủ. Có bản mới thì tải lại trang vào lúc không làm dở ván:
 * ngoài bàn chơi, hoặc lúc ván vừa xong. Bàn chơi với máy được giữ lại qua lần tải (xem games/local.ts),
 * bàn online tự vào lại bằng mã bàn đã lưu.
 */
import { useUI, toast } from '../store/ui'
import { useLocalGame } from '../games/local'
import { useTable } from '../games/online'

let pending = false, told = false, target = ''
const TRIED = 'reloaded-for'
const safe = () => {
  const page = useUI.getState().route.page
  if (page === 'gplay') { const s = useLocalGame.getState().state; return !s || s.over }
  if (page === 'table') { const v = useTable.getState().snap?.view as { over?: boolean } | null | undefined; return !v || !!v.over }
  // Lô tô đang chơi giữ trong máy: chỉ tải lại khi người chơi đang không xem trang.
  return page !== 'play' && page !== 'room' && page !== 'cr' ? true : document.hidden
}
const tryReload = () => {
  if (!pending) return
  if (!told) { told = true; toast('Có bản web mới, sẽ tự cập nhật khi xong ván này.') }
  if (safe()) { try { sessionStorage.setItem(TRIED, target) } catch { /* */ } location.reload() }
}
async function check() {
  if (pending || __BUILD__ === 'dev') return
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return
    const v = await r.json() as { build?: string }
    // Mỗi bản mới chỉ tự tải lại một lần, phòng khi máy chủ còn trả trang cũ (tránh tải lại liên tục).
    let tried = ''; try { tried = sessionStorage.getItem(TRIED) ?? '' } catch { /* */ }
    if (v.build && v.build !== __BUILD__ && v.build !== tried) { pending = true; target = v.build; tryReload() }
  } catch { /* mất mạng */ }
}
export function startAutoUpdate() {
  if (import.meta.env.DEV) return
  setTimeout(check, 15_000); setInterval(check, 60_000); setInterval(tryReload, 1000)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void check() })
}
