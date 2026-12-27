/**
 * Tự cập nhật: mỗi phút xem version.json trên máy chủ. Có bản mới thì tải lại trang vào lúc không làm dở ván:
 * ngoài bàn chơi, hoặc lúc ván vừa xong. Bàn chơi với máy được giữ lại qua lần tải (xem games/local.ts),
 * bàn online tự vào lại bằng mã bàn đã lưu.
 */
import { toast } from '../store/ui'

let pending = false, told = false, target = ''
const TRIED = 'reloaded-for'
// Chỉ tự tải lại khi người chơi đang không xem trang (chuyển app khác, khoá màn hình), để không bao giờ giật trang giữa lúc đang chơi.
const safe = () => document.hidden
const tryReload = () => {
  if (!pending) return
  if (!told) { told = true; toast('Có bản web mới, sẽ tự cập nhật khi bạn rời trang một lát.') }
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
