/** Bong bóng phòng: hiện khi đang treo phòng mà mở trang khác. Kéo đi đâu cũng được, chạm để quay lại phòng ngay. */
import { useEffect, useRef, useState } from 'react'
import { Mic, X } from 'lucide-react'
import { go, toast, useUI } from '../store/ui'
import { useRoomSession } from './session'

const KEY = 'room-bubble-pos'
const readPos = () => { try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (p && typeof p.x === 'number') return p as { x: number; y: number } } catch { /* */ } return null }

export function RoomBubble() {
  const { id, st, gate, micOn, unread, leave } = useRoomSession()
  const route = useUI((u) => u.route)
  const [pos, setPos] = useState(() => readPos() ?? { x: innerWidth - 84, y: innerHeight - 220 })
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null)
  useEffect(() => { const f = () => setPos((p) => ({ x: Math.min(p.x, innerWidth - 72), y: Math.min(p.y, innerHeight - 80) })); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const here = route.page === 'cr' && 'id' in route && route.id === id
  if (!id || !st || gate || here) return null
  const r = st.room
  const clamp = (x: number, y: number) => ({ x: Math.max(6, Math.min(innerWidth - 70, x)), y: Math.max(6, Math.min(innerHeight - 76, y)) })
  return (
    <div className="fixed z-[90] touch-none select-none" style={{ left: pos.x, top: pos.y }}
      onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, moved: false } }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; const n = clamp(e.clientX - d.dx, e.clientY - d.dy); if (Math.abs(n.x - pos.x) + Math.abs(n.y - pos.y) > 3) d.moved = true; if (d.moved) setPos(n) }}
      onPointerUp={() => {
        const d = drag.current; drag.current = null; if (!d) return
        if (d.moved) { const snap = { x: pos.x + 32 < innerWidth / 2 ? 8 : innerWidth - 72, y: pos.y }; setPos(snap); try { localStorage.setItem(KEY, JSON.stringify(snap)) } catch { /* */ } }
        else go('cr', id)
      }}>
      <button className="relative grid size-16 place-items-center rounded-full text-2xl font-black text-white shadow-[0_0_0_3px_#f3c96a,0_0_0_5px_#2a0308,0_8px_18px_#0009]"
        style={{ background: `radial-gradient(circle at 35% 30%, color-mix(in oklab, ${r.color}, #fff 30%), ${r.color} 55%, color-mix(in oklab, ${r.color}, #000 45%))` }}
        aria-label={`Quay lại phòng ${r.name}`} title={`Đang ở phòng ${r.name}: chạm để quay lại`}>
        {r.name.slice(0, 1).toUpperCase()}
        {micOn && <span className="absolute -bottom-1 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full bg-[#1f7a5a] shadow-[0_0_0_2px_#2a0308]"><Mic size={13} /></span>}
        {unread > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[#ff3b4e] px-1 text-[11px] leading-5 shadow-[0_0_0_2px_#2a0308]">{unread > 99 ? '99+' : unread}</span>}
        <span className="pointer-events-none absolute inset-0 rounded-full motion-safe:animate-ping bg-[#f3c96a22]" style={{ animationDuration: '2.4s' }} />
      </button>
      <span className="mt-1 block max-w-16 truncate rounded-full bg-[#2a0308e6] px-1.5 text-center text-[10px] font-bold text-[#f7d36b]">{r.name}</span>
      <button className="absolute -left-2 -top-2 grid size-6 place-items-center rounded-full bg-[#2a0308] text-[#f7d36b] shadow-[0_0_0_1.5px_#b8862f]" aria-label="Thoát phòng"
        onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); leave(); toast(`Đã thoát phòng ${r.name}.`) }}><X size={13} /></button>
    </div>
  )
}
