/** Mở Hộp Mù kiểu kệ hộp: chọn 1 trong 9 hộp, lắc thử, mở ra tiểu linh vật 12 con giáp (có 1 mẫu ẩn). Xu chỉ để chơi vui. */
import { useState } from 'react'
import { sfx } from '../../audio/sfx'
import { go, useUI } from '../../store/ui'
import { useWallet } from '../wallet'
import { full } from '../../lib/num'
import { dailyCounter, store, today, vn } from '../solo/daily'

type Rare = 'thuong' | 'hiem' | 'suthi' | 'an'
interface Fig { id: string; e: string; name: string; r: Rare }
const FIGS: Fig[] = [
  { id: 'ti', e: '🐭', name: 'Tí · Chuột Nhắt', r: 'thuong' }, { id: 'suu', e: '🐮', name: 'Sửu · Nghé Con', r: 'thuong' }, { id: 'dan', e: '🐯', name: 'Dần · Hổ Con', r: 'hiem' },
  { id: 'mao', e: '🐱', name: 'Mão · Mèo Mướp', r: 'thuong' }, { id: 'thin', e: '🐲', name: 'Thìn · Rồng Nhí', r: 'suthi' }, { id: 'ty', e: '🐍', name: 'Tỵ · Rắn Xinh', r: 'thuong' },
  { id: 'ngo', e: '🐴', name: 'Ngọ · Ngựa Non', r: 'hiem' }, { id: 'mui', e: '🐐', name: 'Mùi · Dê Bông', r: 'thuong' }, { id: 'than', e: '🐵', name: 'Thân · Khỉ Lém', r: 'thuong' },
  { id: 'dau', e: '🐔', name: 'Dậu · Gà Mơ', r: 'thuong' }, { id: 'tuat', e: '🐶', name: 'Tuất · Cún Vàng', r: 'hiem' }, { id: 'hoi', e: '🐷', name: 'Hợi · Heo Hồng', r: 'thuong' },
  { id: 'an', e: '🦄', name: 'Mẫu ẩn · Kỳ Lân Vàng', r: 'an' },
]
const RARE: Record<Rare, { t: string; c: string; bg: string; p: number }> = {
  thuong: { t: 'Thường', c: '#e8a92c', bg: 'linear-gradient(160deg,#fff3e0,#ffd9a0)', p: 70 },
  hiem: { t: 'Hiếm', c: '#3a8aff', bg: 'linear-gradient(160deg,#e0f2ff,#9ad0ff)', p: 22 },
  suthi: { t: 'Sử thi', c: '#a85aff', bg: 'linear-gradient(160deg,#f3e6ff,#c8a0ff)', p: 7 },
  an: { t: 'MẪU ẨN', c: '#ffb800', bg: 'linear-gradient(160deg,#fff7c2,#ffd23a)', p: 1 },
}
const PRICE = 10000, DAILY = 10, SET_BONUS = 200000
const COLORS = ['#ffb3c7', '#b3e0ff', '#ffe08a', '#c8b3ff', '#b3ffd1', '#ffc8a0', '#a0e8ff', '#ffb3e6', '#d1ffb3']
const opened = dailyCounter('hop-open')
const coll = store('hop-coll', { have: {} as Record<string, number>, free: 0, setPaid: false })

function roll(): Fig {
  const x = Math.random() * 100
  const r: Rare = x < 1 ? 'an' : x < 8 ? 'suthi' : x < 30 ? 'hiem' : 'thuong'
  const pool = FIGS.filter((f) => f.r === r)
  return pool[Math.floor(Math.random() * pool.length)]
}
const newShelf = () => Array.from({ length: 9 }, () => ({ fig: roll(), open: false }))

export function HopMu() {
  const xu = useWallet((w) => w.xu), toast = useUI((u) => u.toast)
  const [shelf, setShelf] = useState(newShelf), [sel, setSel] = useState<number | null>(null), [shook, setShook] = useState(0), [shake, setShake] = useState<number | null>(null)
  const [c, setC] = useState(coll.read()), [show, setShow] = useState<{ fig: Fig; fresh: boolean } | null>(null), [used, setUsed] = useState(opened.used())
  const owned = FIGS.filter((f) => f.r !== 'an' && c.have[f.id]).length
  const dups = Object.entries(c.have).reduce((a, [, n]) => a + Math.max(0, n - 1), 0)

  const doShake = () => {
    if (sel === null) { toast('Chạm chọn một hộp trên kệ trước đã.'); return }
    if (shook >= 3) { toast('Mỗi kệ chỉ lắc thử được 3 lần.'); return }
    setShook(shook + 1); setShake(sel); sfx.tap(); setTimeout(() => setShake(null), 600)
    const special = shelf[sel].fig.r !== 'thuong', truth = Math.random() < 0.7
    toast((special === truth) ? '📳 Lạch cạch… nghe nặng tay, có vẻ là mẫu đặc biệt!' : '📳 Lạch cạch… nghe nhẹ, chắc mẫu thường thôi.')
  }
  const open = () => {
    if (sel === null) { toast('Chạm chọn một hộp trên kệ trước đã.'); return }
    if (used >= DAILY) { toast(`Hôm nay đã mở đủ ${DAILY} hộp, mai quay lại nhé!`, 'error'); return }
    const free = c.free > 0
    if (!free && xu < PRICE) { toast(`Cần ${vn(PRICE)} xu để mở hộp.`, 'error'); return }
    const n = opened.add(); setUsed(n)
    if (!free) useWallet.getState().settle(`hop:${today()}:${n}`, -PRICE)
    const fig = shelf[sel].fig, fresh = !c.have[fig.id]
    const have = { ...c.have, [fig.id]: (c.have[fig.id] ?? 0) + 1 }
    let nc = { ...c, have, free: free ? c.free - 1 : c.free }
    const full12 = FIGS.filter((f) => f.r !== 'an').every((f) => have[f.id])
    if (full12 && !nc.setPaid) { nc = { ...nc, setPaid: true }; useWallet.getState().settle('hop-set:12congiap', SET_BONUS) }
    coll.write(nc); setC(nc)
    setShelf(shelf.map((b, i) => (i === sel ? { ...b, open: true } : b))); setSel(null)
    sfx.reveal(); setTimeout(() => sfx.win(), 300); setShow({ fig, fresh })
  }
  const trade = () => {
    if (dups < 3) return
    let need = 3; const have = { ...c.have }
    for (const f of FIGS) while (need > 0 && (have[f.id] ?? 0) > 1) { have[f.id]--; need-- }
    const nc = { ...c, have, free: c.free + 1 }; coll.write(nc); setC(nc); toast('Đã đổi 3 mẫu trùng lấy 1 hộp miễn phí!', 'good')
  }
  const shelfLeft = shelf.filter((b) => !b.open).length

  return (
    <div className="min-h-dvh bg-[linear-gradient(#ffe8f0,#ffd1e0_40%,#f7b8cf)] text-[#3a2a3a]">
      <div className="mx-auto max-w-md px-4 pb-10 pt-3">
        <header className="flex items-center gap-3">
          <button className="grid size-10 place-items-center rounded-full bg-white text-xl font-black text-[#c83a6a] shadow-[0_3px_0_#0002]" onClick={() => go('home')} aria-label="Quay lại">‹</button>
          <h1 className="flex-1 font-slab text-2xl font-black text-[#c83a6a]">Hộp Mù</h1>
          <span className="rounded-full bg-white px-3 py-1 text-sm font-black text-[#c9860f]" title={`${full(xu)} xu`}>🪙 {vn(xu)}</span>
        </header>
        <div className="mt-3 flex items-center gap-3 rounded-[18px] bg-[linear-gradient(135deg,#ff7aa8,#ffb35a)] p-3 text-white shadow-[0_4px_0_#c83a6a55]">
          <span className="text-4xl">🐲</span><div><p className="text-[11px] font-extrabold opacity-90">BỘ HIỆN TẠI</p><p className="text-lg font-black">Tiểu Linh Vật · 12 Con Giáp</p><p className="text-xs">12 mẫu + 1 mẫu ẩn cực hiếm (1%)</p></div>
        </div>

        <div className="mt-3 rounded-[18px] bg-white/45 px-3 pt-3.5 shadow-[inset_0_0_0_2px_#fff]">
          <div className="grid grid-cols-3 gap-3">
            {shelf.map((b, i) => (
              <button key={i} disabled={b.open} onClick={() => setSel(i)} aria-label={b.open ? 'Hộp đã mở' : `Hộp ${i + 1}`}
                className={`relative grid h-24 place-items-center rounded-xl text-[#3a2a3a] transition ${b.open ? 'opacity-35 grayscale' : ''} ${shake === i ? 'animate-[nudge_.2s_3]' : ''}`}
                style={{ background: `linear-gradient(160deg, ${COLORS[i]}, color-mix(in oklab, ${COLORS[i]}, #000 18%))`, boxShadow: `${sel === i ? '0 0 0 3px #fff, 0 0 22px #ffe9a8, ' : ''}inset 0 -10px 0 #0001, 0 4px 0 #0003`, transform: sel === i ? 'translateY(-8px) rotate(-3deg)' : undefined }}>
                <span className="absolute inset-x-2 top-2 h-3.5 rounded-full bg-white/50" />
                <span className="mt-2 text-3xl">{b.open ? '📭' : '❓'}</span>
                <span className="absolute bottom-1.5 text-[10px] font-black">{b.open ? 'ĐÃ MỞ' : `Hộp ${i + 1}`}</span>
              </button>))}
          </div>
          <div className="-mx-3 mt-3 h-3.5 rounded-b-[18px] bg-[linear-gradient(#e8b38a,#b8865a)]" />
        </div>
        <div className="mt-3 flex gap-2">
          <button className="btn flex-1 !bg-white !text-[#c83a6a] !shadow-[0_4px_0_#c83a6a55]" onClick={doShake}>📳 Lắc ({3 - shook})</button>
          <button className="btn flex-[1.5] !bg-[linear-gradient(#ff8ab0,#e8507a)] !text-white !shadow-[0_4px_0_#a02a50]" onClick={open}>
            {sel === null ? 'Chọn 1 hộp' : `Mở hộp ${sel + 1} · ${c.free ? 'free' : '10K'}`}</button>
        </div>
        {shelfLeft <= 6 && <button className="mt-2 w-full text-sm font-bold text-[#c83a6a] underline" onClick={() => { setShelf(newShelf()); setSel(null); setShook(0) }}>Đổi kệ hộp mới</button>}

        <section className="mt-3 rounded-2xl bg-white p-3 shadow-[0_3px_0_#0001]">
          <div className="flex justify-between text-xs font-extrabold"><span>Bộ sưu tập</span><span className="text-[#c83a6a]">{owned}/12{c.have.an ? ' + ẩn' : ''} · còn {DAILY - used} lượt hôm nay</span></div>
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {FIGS.map((f) => { const n = c.have[f.id] ?? 0
              return <div key={f.id} className="text-center"><div className="relative mx-auto grid size-10 place-items-center rounded-full text-2xl" style={{ background: n ? RARE[f.r].bg : '#eee', boxShadow: `inset 0 0 0 2px ${RARE[f.r].c}` }}>
                <span style={n ? undefined : { filter: 'brightness(0)', opacity: 0.25 }}>{f.r === 'an' && !n ? '❔' : f.e}</span>{n > 1 && <b className="absolute -right-1 -top-1 rounded-full bg-[#e8507a] px-1 text-[9px] text-white">×{n}</b>}</div>
                <div className="mt-0.5 text-[9px] font-extrabold" style={{ color: RARE[f.r].c }}>{f.name.split(' · ')[0]}</div></div> })}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span>Mẫu trùng: {dups}{c.free ? ` · ${c.free} hộp miễn phí` : ''}</span>
            <button className="rounded-full bg-[#ffe0ea] px-3 py-1 font-extrabold text-[#c83a6a] disabled:opacity-40" disabled={dups < 3} onClick={trade}>Đổi 3 trùng → 1 hộp</button>
          </div>
          {c.setPaid && <p className="mt-2 rounded-xl bg-[#fff7c2] p-2 text-center text-xs font-extrabold text-[#8a5a00]">🏅 Huy hiệu “Thập Nhị Giáp”: bạn đã sưu tầm đủ 12 con giáp!</p>}
        </section>
        <p className="mt-3 text-center text-[11px] text-[#7a4a5a]">Tỉ lệ: Thường 70% · Hiếm 22% · Sử thi 7% · Mẫu ẩn 1%. Đủ 12 con giáp thưởng {vn(SET_BONUS)} xu (một lần). Xu chỉ để chơi vui, không đổi ra tiền.</p>
      </div>

      {show && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-[radial-gradient(80%_50%_at_50%_40%,#fff6c2,#ffb3c7_55%,#e8507a)]" role="dialog" aria-label="Mở hộp">
          <div className="pointer-events-none absolute left-1/2 top-[42%] size-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[repeating-conic-gradient(#fff6_0_8deg,#0000_8deg_20deg)] motion-safe:animate-[spin_12s_linear_infinite]" />
          <div className="relative w-full max-w-xs px-6 text-center">
            <p className="font-black text-white [text-shadow:0_2px_0_#c83a6a]">✨ {RARE[show.fig.r].t} ✨</p>
            <div className="enter mx-auto mt-3 grid h-72 w-52 place-items-center rounded-3xl" style={{ background: RARE[show.fig.r].bg, boxShadow: `0 0 0 5px #fff, 0 0 40px ${RARE[show.fig.r].c}, 0 14px 30px #0005` }}>
              <div><div className="text-[104px] leading-none">{show.fig.e}</div><p className="mt-2 text-xl font-black">{show.fig.name.split(' · ')[1]}</p><p className="text-xs font-bold">{show.fig.name.split(' · ')[0]}</p></div>
            </div>
            <p className="mt-5 font-extrabold text-white [text-shadow:0_2px_0_#c83a6a]">{show.fresh ? 'Mẫu mới! Đã thêm vào bộ sưu tập' : 'Mẫu trùng, gom đủ 3 mẫu trùng để đổi hộp miễn phí'}</p>
            <button className="btn mt-5 w-full !bg-white !text-[#c83a6a] !shadow-[0_4px_0_#a02a50]" onClick={() => setShow(null)}>Mở tiếp</button>
          </div>
        </div>)}
    </div>
  )
}
