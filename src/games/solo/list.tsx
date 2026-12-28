/** Các trò chơi có trang riêng (không theo khung bàn chơi): đường dẫn, tên, mô tả ngắn, màu thẻ và trang. */
import { lazy, Suspense, type ComponentType } from 'react'

const L = (f: () => Promise<{ [k: string]: ComponentType }>, name: string) => lazy(() => f().then((m) => ({ default: m[name] })))

export interface SoloGame { id: string; title: string; sub: string; icon: string; color: string; page: ComponentType }
export const SOLO: SoloGame[] = [
  { id: 'ran', title: 'Rắn Săn Mồi .io', sub: 'Online · 12 người', icon: '🐍', color: '#2a3a6a', page: L(() => import('../ran/Ran'), 'RanSanMoi') },
  { id: 'htc', title: 'Hợp Trái Cây', sub: 'Gộp ra dưa hấu', icon: '🍉', color: '#d07a2a', page: L(() => import('../hoptraicay/HopTraiCay'), 'HopTraiCay') },
  { id: 'xk', title: 'Xếp Khối', sub: 'Kiểu Block Blast', icon: '🟦', color: '#2a4ab8', page: L(() => import('../xepkhoi/XepKhoi'), 'XepKhoi') },
  { id: 'dhbc', title: 'Đuổi Hình Bắt Chữ', sub: 'Một mình · +5K/câu', icon: '🧩', color: '#2f7a3a', page: L(() => import('../dhbc/Dhbc'), 'DuoiHinhBatChu') },
  { id: 'altp', title: 'Ai Là Triệu Phú', sub: '15 câu · tới 500K', icon: '💰', color: '#1e3a9a', page: L(() => import('../altp/Altp'), 'AiLaTrieuPhu') },
  { id: 'hop', title: 'Mở Hộp Mù', sub: '12 con giáp · mẫu ẩn', icon: '🎁', color: '#d0507a', page: L(() => import('../hop/Hop'), 'HopMu') },
  { id: 'bia', title: 'Bi-a 8 bi', sub: 'Đấu máy · cược ≤1M', icon: '🎱', color: '#1f7a4a', page: L(() => import('../bia/Bia'), 'BiA') },
  { id: 'banca', title: 'Bắn Cá', sub: 'Xoay ngang · ×2–×100', icon: '🐠', color: '#1a7ab8', page: L(() => import('../banca/BanCa'), 'BanCa') },
  { id: 'kara', title: 'Karaoke', sub: 'Chấm điểm giọng hát', icon: '🎤', color: '#7a2ab8', page: L(() => import('../karaoke/Karaoke'), 'Karaoke') },
  { id: 'farm', title: 'Nông Trại Vui Vẻ', sub: 'Trồng cây · hái trộm', icon: '🌽', color: '#3a8a2a', page: L(() => import('../farm/Farm'), 'NongTrai') },
  { id: 'vtv', title: 'Vua Tiếng Việt', sub: 'Xếp chữ · 60 giây', icon: '👑', color: '#9a2a6a', page: L(() => import('../vtv/Vtv'), 'VuaTiengViet') },
]
export const SOLO_IDS = SOLO.map((g) => g.id)

export function SoloPage({ id }: { id: string }) {
  const g = SOLO.find((x) => x.id === id)
  if (!g) return null
  const P = g.page
  return <Suspense fallback={<p className="grid min-h-dvh place-items-center text-muted">Đang tải…</p>}><P /></Suspense>
}
