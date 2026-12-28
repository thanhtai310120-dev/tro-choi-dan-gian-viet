/** Nông Trại Vui Vẻ: ruộng xéo lưu trên máy chủ, cây lớn theo giờ thật. Gieo hạt, chăm sóc, thu hoạch, bán lấy xu, sang vườn bạn hái trộm. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Modal } from '../../components/ui'
import { sfx } from '../../audio/sfx'
import { rpc } from '../../online/backend'
import { useAccount } from '../../online/account'
import { go, useUI } from '../../store/ui'
import { useWallet } from '../wallet'
import { vn } from '../solo/daily'

interface Crop { name: string; e: string; seed: number; grow: number; yield: number; sell: number; lv: number; exp: number }
const CROPS: Record<string, Crop> = {
  ngo: { name: 'Bắp ngô', e: '🌽', seed: 200, grow: 600, yield: 4, sell: 120, lv: 1, exp: 2 },
  carot: { name: 'Cà rốt', e: '🥕', seed: 400, grow: 1800, yield: 5, sell: 150, lv: 1, exp: 4 },
  cachua: { name: 'Cà chua', e: '🍅', seed: 800, grow: 3600, yield: 6, sell: 250, lv: 2, exp: 6 },
  dau: { name: 'Dâu tây', e: '🍓', seed: 1500, grow: 7200, yield: 6, sell: 450, lv: 3, exp: 9 },
  dua: { name: 'Dưa hấu', e: '🍉', seed: 3000, grow: 14400, yield: 4, sell: 1500, lv: 4, exp: 14 },
  bido: { name: 'Bí đỏ', e: '🎃', seed: 6000, grow: 28800, yield: 5, sell: 2200, lv: 6, exp: 20 },
  hoa: { name: 'Hướng dương', e: '🌻', seed: 10000, grow: 43200, yield: 6, sell: 3000, lv: 8, exp: 28 },
}
const ISSUE = { sau: { e: '🐛', t: 'Có sâu', tool: 'sau' }, co: { e: '🌿', t: 'Có cỏ dại', tool: 'co' }, kho: { e: '💧', t: 'Thiếu nước', tool: 'kho' } } as const
type Tool = 'auto' | 'seed' | 'kho' | 'sau' | 'co' | 'harvest'
interface Plot { c?: string; at?: number; iss?: 'sau' | 'co' | 'kho'; issAt?: number; fixed?: boolean; stolen?: number; by?: string[] }
interface FarmData { exp: number; lv: number; slots: number; plots: Plot[]; inv: Record<string, number>; now: number; name: string; xu: number | null }
interface FriendRow { uid: string; name: string; lv: number; ripe: number }
const lvExp = (lv: number) => 30 * (lv - 1) ** 2
const dur = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} giờ${Math.floor((s % 3600) / 60) ? ` ${Math.floor((s % 3600) / 60)} phút` : ''}` : s >= 60 ? `${Math.ceil(s / 60)} phút` : `${Math.max(0, Math.ceil(s))} giây`)

export function NongTrai() {
  const profile = useAccount((s) => s.profile), toast = useUI((u) => u.toast)
  const [farm, setFarm] = useState<FarmData | null>(null), [owner, setOwner] = useState<FriendRow | null>(null), [skew, setSkew] = useState(0), [now, setNow] = useState(Date.now() / 1000)
  const [tool, setTool] = useState<Tool>('auto'), [seed, setSeed] = useState('ngo'), [shop, setShop] = useState(false), [store, setStore] = useState(false), [friends, setFriends] = useState<FriendRow[] | null>(null)
  const [tip, setTip] = useState<number | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const mine = !owner

  const apply = useCallback((d: FarmData) => { setFarm(d); setSkew(d.now - Date.now() / 1000); if (d.xu !== null && d.xu !== undefined) useWallet.getState().set(Number(d.xu)) }, [])
  const call = useCallback(async (fn: string, args: Record<string, unknown> = {}) => {
    setBusy(true)
    try { const d = await rpc<FarmData & { got?: number; sold?: number; stole?: string; gainExp?: number }>(fn, args); apply(d); return d }
    catch (e) { toast(e instanceof Error ? e.message : 'Có lỗi, thử lại nhé.', 'error'); return null }
    finally { setBusy(false) }
  }, [apply, toast])
  useEffect(() => {
    if (!profile) return
    rpc<FarmData>('farm_get', owner ? { p_uid: owner.uid } : {}).then((d) => { setErr(''); apply(d) }).catch((e) => setErr(owner && e instanceof Error ? e.message : 'Nông trại đang được lắp trên máy chủ, quay lại sau ít phút nhé.'))
  }, [profile, owner, apply])
  useEffect(() => { const t = setInterval(() => setNow(Date.now() / 1000 + skew), 1000); return () => clearInterval(t) }, [skew])

  const state = (p: Plot) => {
    if (!p.c || !p.at) return null
    const c = CROPS[p.c], g = (now - p.at) / c.grow
    const issue = p.iss && !p.fixed && g >= (p.issAt ?? 1) ? p.iss : null
    return { c, g: Math.min(1, g), ripe: g >= 1, left: c.grow - (now - p.at), issue }
  }
  const ripeCount = farm ? farm.plots.filter((p) => state(p)?.ripe).length : 0

  const tap = async (i: number) => {
    if (!farm || busy) return
    if (i >= farm.slots) { toast(`Lên cấp để mở thêm ô đất (cấp ${i - 4} mở ô này).`); return }
    const p = farm.plots[i], s = state(p)
    if (!mine) {
      if (!s?.ripe) { setTip(i); return }
      const d = await call('farm_steal', { p_owner: owner!.uid, p_plot: i })
      if (d?.stole) { sfx.mark(); toast(`🤫 Hái trộm được 1 ${CROPS[d.stole].name}!`, 'good') }
      return
    }
    const t = tool === 'auto' ? (!s ? 'seed' : s.ripe ? 'harvest' : s.issue ? s.issue : null) : tool
    if (t === 'seed') {
      if (s) { setTip(i); return }
      if (tool === 'auto') { setShop(true); return }
      const c = CROPS[seed]
      if (farm.lv < c.lv) { toast(`${c.name} mở ở cấp ${c.lv}.`, 'error'); return }
      if (useWallet.getState().xu < c.seed) { toast(`Cần ${vn(c.seed)} xu để mua hạt.`, 'error'); return }
      if (await call('farm_plant', { p_plot: i, p_crop: seed })) sfx.tap()
    } else if (t === 'harvest') {
      if (!s?.ripe) { setTip(i); return }
      const d = await call('farm_harvest', { p_plot: i }); if (d?.got) { sfx.win(); toast(`🧺 Thu được ${d.got} ${s.c.name}, +${d.gainExp} kinh nghiệm`, 'good') }
    } else if (t === 'kho' || t === 'sau' || t === 'co') {
      if (s?.issue !== t) { setTip(i); return }
      if (await call('farm_fix', { p_plot: i })) { sfx.mark(); toast(`${t === 'kho' ? '💧 Đã tưới nước' : t === 'sau' ? '🐛 Đã bắt sâu' : '🌿 Đã nhổ cỏ'} (+1 kinh nghiệm)`, 'good') }
    } else setTip(i)
  }
  const harvestAll = async () => { if (!ripeCount) { toast('Chưa có ô nào chín.'); return } const d = await call('farm_harvest', { p_plot: -1 }); if (d?.got) { sfx.win(); toast(`🧺 Thu hoạch ${d.got} nông sản, +${d.gainExp} kinh nghiệm`, 'good') } }
  const sell = async () => { const d = await call('farm_sell'); if (d?.sold) { sfx.win(); toast(`💰 Bán được ${vn(d.sold)} xu`, 'good'); setStore(false) } }
  const openFriends = async () => { try { setFriends(await rpc<FriendRow[]>('farm_friends', {})) } catch (e) { toast(e instanceof Error ? e.message : 'Lỗi', 'error') } }

  const invValue = useMemo(() => (farm ? Object.entries(farm.inv).reduce((a, [k, n]) => a + n * (CROPS[k]?.sell ?? 0), 0) : 0), [farm])

  if (!profile) return (
    <div className="grid min-h-dvh place-items-center bg-[#4aa83a] p-6 text-center text-white">
      <div><p className="text-6xl">🧑‍🌾</p><p className="mt-3 text-lg font-extrabold">Đăng nhập bằng tài khoản để có nông trại riêng (lưu trên máy chủ, cây lớn cả khi tắt web).</p>
        <div className="mt-4 flex justify-center gap-2"><button className="btn btn-soft" onClick={() => go('home')}>Về sảnh</button><button className="btn btn-gold" onClick={() => go('account')}>Đăng nhập</button></div></div>
    </div>)

  // Ruộng xéo: 4 cột × 3 hàng ô đất.
  const W = 84, Hh = 42, OX = 172, OY = 340
  const pos = (i: number) => { const gx = i % 4, gy = Math.floor(i / 4); return { x: OX + (gx - gy) * (W / 2) - W * 0.25, y: OY + (gx + gy) * (Hh / 2) - Hh } }
  const lv = farm?.lv ?? 1, pct = farm ? Math.min(100, ((farm.exp - lvExp(lv)) / (lvExp(lv + 1) - lvExp(lv))) * 100) : 0
  const tools: [Tool, string, string, string][] = [['seed', '🌱', 'Gieo hạt', '#2f9a3a'], ['kho', '💧', 'Tưới', '#2a6ad0'], ['sau', '🐛', 'Bắt sâu', '#e8641c'], ['co', '🌿', 'Nhổ cỏ', '#5a8a2a'], ['harvest', '🧺', 'Thu hoạch', '#c9860f']]
  const tp = tip !== null && farm ? state(farm.plots[tip]) : null

  return (
    <div className="relative mx-auto min-h-dvh max-w-md select-none overflow-hidden bg-[#4aa83a] text-[#3a2a10]">
      <svg viewBox="0 0 390 780" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMin slice" aria-hidden>
        <defs><linearGradient id="fsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fd0ff" /><stop offset="1" stopColor="#d8f3ff" /></linearGradient>
          <linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fd85a" /><stop offset="1" stopColor="#4aa83a" /></linearGradient></defs>
        <rect width="390" height="780" fill="url(#fsky)" /><circle cx="330" cy="70" r="26" fill="#ffe36a" />
        <g fill="#fff" opacity=".9"><ellipse cx="80" cy="80" rx="34" ry="13" /><ellipse cx="105" cy="72" rx="22" ry="12" /><ellipse cx="230" cy="110" rx="28" ry="10" /></g>
        <path d="M0 170 Q100 130 200 160 T390 150 V780 H0Z" fill="#6cc04a" /><path d="M0 195 Q120 170 230 190 T390 185 V780 H0Z" fill="url(#fg)" />
        <g transform="translate(276 128)"><polygon points="0,40 45,10 90,40" fill="#c8102e" /><rect x="8" y="40" width="74" height="50" fill="#fff3d6" stroke="#a07a4a" /><rect x="36" y="58" width="18" height="32" fill="#8a5428" /><rect x="14" y="50" width="14" height="14" fill="#7fd0ff" stroke="#a07a4a" /><rect x="62" y="50" width="14" height="14" fill="#7fd0ff" stroke="#a07a4a" /></g>
        <g transform="translate(40 175)"><rect x="-4" y="20" width="8" height="26" fill="#8a5428" /><circle r="26" cy="10" fill="#2f9a3a" /></g>
        <text x="20" y="560" fontSize="30">🐔</text><text x="320" y="250" fontSize="34">🐄</text><text x="300" y="610" fontSize="30">🐕</text><text x="60" y="640" fontSize="28">🐖</text>
        <g stroke="#a07a4a" strokeWidth="3">{Array.from({ length: 8 }, (_, k) => <rect key={k} x={250 + k * 16} y={520 + k * 8} width="5" height="18" rx="2" fill="#f3e0b8" strokeWidth="1" />)}<line x1="250" y1="526" x2="368" y2="585" /></g>
        {farm && farm.plots.map((p, i) => {
          const { x, y } = pos(i), cx = x + W * 0.25 + W / 4, cy = y + Hh, locked = i >= farm.slots, s = state(p)
          const pts = `${cx},${cy - Hh / 2} ${cx + W / 2},${cy} ${cx},${cy + Hh / 2} ${cx - W / 2},${cy}`
          return (
            <g key={i} onClick={() => void tap(i)} className="cursor-pointer">
              <polygon points={pts} fill={locked ? '#7a8a5a' : '#8a5428'} stroke={s?.ripe ? '#7ee2a8' : '#5a3010'} strokeWidth={s?.ripe ? 3 : 2} opacity={locked ? 0.55 : 1} />
              {!locked && [1, 2].map((k) => <line key={k} x1={cx - W / 2 + (k * W) / 6} y1={cy - (k * Hh) / 6} x2={cx + (k * W) / 6} y2={cy + Hh / 2 - (k * Hh) / 6} stroke="#6e3e18" strokeWidth="1.5" />)}
              {locked && <text x={cx} y={cy + 6} fontSize="18" textAnchor="middle">🔒</text>}
              {s && <text x={cx} y={cy + 10} fontSize={s.ripe ? 40 : s.g < 0.35 ? 22 : 30} textAnchor="middle">{s.g < 0.35 ? '🌱' : s.c.e}</text>}
              {s?.ripe && mine && <g transform={`translate(${cx + 16},${cy - 40})`}><rect x="-13" y="-11" width="26" height="20" rx="10" fill="#fff" /><text y="4" fontSize="12" textAnchor="middle">🧺</text></g>}
              {s?.ripe && !mine && <g transform={`translate(${cx + 16},${cy - 40})`}><rect x="-13" y="-11" width="26" height="20" rx="10" fill="#fff" /><text y="4" fontSize="12" textAnchor="middle">🤫</text></g>}
              {s?.issue && <g transform={`translate(${cx - 22},${cy - 36})`}><circle r="12" fill="#fff" stroke="#e8641c" strokeWidth="2" /><text y="4" fontSize="13" textAnchor="middle">{ISSUE[s.issue].e}</text></g>}
              {s && !s.ripe && <rect x={cx - 20} y={cy + 16} width="40" height="5" rx="2.5" fill="#0004" />}
              {s && !s.ripe && <rect x={cx - 20} y={cy + 16} width={40 * s.g} height="5" rx="2.5" fill="#7ee2a8" />}
            </g>)
        })}
        <text x="196" y="700" fontSize="44">🧑‍🌾</text>
      </svg>

      <div className="absolute inset-x-2.5 top-3 flex items-center gap-2">
        <button className="grid size-10 place-items-center rounded-full bg-[#2a0308] text-xl font-black text-[#f7d36b]" onClick={() => (owner ? setOwner(null) : go('home'))} aria-label="Quay lại">‹</button>
        <div className="flex flex-1 items-center gap-2 rounded-2xl bg-white px-2.5 py-1.5 shadow-[0_3px_0_#0003]">
          <span className="grid size-9 place-items-center rounded-full bg-[#ffd56a] font-black shadow-[inset_0_0_0_2px_#c9860f]">{lv}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-extrabold">{owner ? `Vườn của ${owner.name}` : `Nông trại của ${farm?.name ?? profile.display_name}`}</p><div className="mt-0.5 h-1.5 rounded-full bg-[#e8e0d0]"><div className="h-full rounded-full bg-[#7ee2a8]" style={{ width: `${pct}%` }} /></div></div>
        </div>
        <span className="rounded-2xl bg-white px-2.5 py-2 text-sm font-black text-[#c9860f] shadow-[0_3px_0_#0003]">🪙 {vn(useWallet.getState().xu)}</span>
      </div>
      {mine && <div className="absolute right-3 top-[74px] grid gap-2">
        {([['🏪', 'Cửa hàng hạt giống', () => setShop(true)], ['📦', 'Kho nông sản', () => setStore(true)], ['👥', 'Vườn bạn bè', () => void openFriends()]] as const).map(([e, l, f]) => <button key={l} className="grid size-11 place-items-center rounded-full bg-white text-xl shadow-[0_3px_0_#0003]" onClick={f} aria-label={l}>{e}</button>)}
      </div>}
      {err && <p className="absolute inset-x-6 top-40 rounded-xl bg-white p-3 text-center text-sm font-bold shadow">{err}</p>}
      {tool === 'seed' && mine && <p className="absolute left-3 top-[76px] rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold shadow-[0_3px_0_#0003]">Đang gieo: {CROPS[seed].e} {CROPS[seed].name} · chạm ô trống</p>}
      {!mine && <p className="absolute left-3 top-[76px] rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold shadow-[0_3px_0_#0003]">🤫 Chạm ô đã chín để hái trộm 1 phần</p>}

      {tip !== null && farm && (
        <button className="absolute inset-x-8 top-[38%] rounded-2xl bg-white p-3 text-center text-sm font-bold shadow-[0_4px_0_#0003]" onClick={() => setTip(null)}>
          {tip >= farm.slots ? '🔒 Ô đất chưa mở' : !tp ? 'Ô đất trống. Chọn “Gieo hạt” rồi chạm vào đây.' : <>{tp.c.e} {tp.c.name} · {tp.ripe ? <span className="text-[#2f9a3a]">đã chín, bán {vn(tp.c.yield * tp.c.sell)} xu</span> : `còn ${dur(tp.left)}`}
            {tp.issue && <span className="block text-[#e8641c]">{ISSUE[tp.issue].e} {ISSUE[tp.issue].t}: dùng “{tp.issue === 'kho' ? 'Tưới' : tp.issue === 'sau' ? 'Bắt sâu' : 'Nhổ cỏ'}” kẻo mất 1/4 sản lượng</span>}</>}
          <span className="mt-1 block text-xs text-[#8a7a5a]">Chạm để đóng</span>
        </button>)}

      {mine && <div className="absolute inset-x-0 bottom-0 flex justify-around bg-[linear-gradient(#0000,#2a5a1acc_30%)] px-3 pb-5 pt-3">
        {tools.map(([k, e, t, bg]) => (
          <button key={k} className="text-center" onClick={() => (k === 'harvest' ? void harvestAll() : k === 'seed' ? setShop(true) : setTool(tool === k ? 'auto' : k))}>
            <span className="mx-auto grid size-12 place-items-center rounded-2xl text-2xl" style={{ background: bg, boxShadow: `0 3px 0 #0006, inset 0 0 0 ${tool === k ? 3 : 2}px ${tool === k ? '#fff' : '#fff8'}` }}>{e}</span>
            <span className="mt-1 block text-[10.5px] font-extrabold text-white">{t}{k === 'harvest' && ripeCount ? ` (${ripeCount})` : ''}</span>
          </button>))}
      </div>}

      {shop && farm && (
        <Modal title="Cửa hàng hạt giống" onClose={() => setShop(false)}>
          <div className="grid gap-2">
            {Object.entries(CROPS).map(([k, c]) => { const lock = farm.lv < c.lv
              return <button key={k} disabled={lock} className={`flex items-center gap-3 rounded-xl p-2.5 text-left ${seed === k && tool === 'seed' ? 'bg-[#f7d36b33] ring-2 ring-[#f7d36b]' : 'bg-[#2a0308]'} disabled:opacity-40`} onClick={() => { setSeed(k); setTool('seed'); setShop(false) }}>
                <span className="text-3xl">{c.e}</span><span className="flex-1"><b>{c.name}</b><span className="block text-xs text-muted">Lớn trong {dur(c.grow)} · thu {c.yield} × {vn(c.sell)} = {vn(c.yield * c.sell)} xu</span></span>
                <span className="text-sm font-black text-[#f7d36b]">{lock ? `Cấp ${c.lv}` : `${vn(c.seed)} xu`}</span></button> })}
          </div>
          <p className="mt-3 text-xs text-muted">Chọn hạt rồi chạm vào các ô đất trống để gieo. Cấp càng cao càng mở thêm ô đất (tối đa 12) và giống cây mới.</p>
        </Modal>)}
      {store && farm && (
        <Modal title="Kho nông sản" onClose={() => setStore(false)}>
          {Object.keys(farm.inv).length ? <div className="grid grid-cols-4 gap-2">{Object.entries(farm.inv).map(([k, n]) => <div key={k} className="rounded-xl bg-[#2a0308] p-2 text-center"><div className="text-3xl">{CROPS[k]?.e}</div><b>×{n}</b></div>)}</div> : <p className="text-sm text-muted">Kho đang trống. Thu hoạch xong nông sản sẽ vào đây.</p>}
          <button className="btn btn-gold mt-3 w-full" disabled={!invValue || busy} onClick={() => void sell()}>Bán hết: {vn(invValue)} xu</button>
        </Modal>)}
      {friends && (
        <Modal title="Vườn bạn bè" onClose={() => setFriends(null)}>
          {friends.length ? <div className="grid gap-2">{friends.map((f) => (
            <button key={f.uid} className="flex items-center gap-3 rounded-xl bg-[#2a0308] p-2.5 text-left" onClick={() => { setOwner(f); setFriends(null); setTip(null) }}>
              <span className="text-2xl">🧑‍🌾</span><span className="flex-1"><b>{f.name}</b><span className="block text-xs text-muted">Cấp {f.lv}</span></span>
              <span className={`text-sm font-black ${f.ripe ? 'text-[#7ee2a8]' : 'text-muted'}`}>{f.ripe ? `${f.ripe} ô chín 🤫` : 'Chưa có ô chín'}</span></button>))}</div>
            : <p className="text-sm text-muted">Bạn chưa có bạn bè. Vào trang Bạn bè để kết bạn bằng mã số nhé.</p>}
          <p className="mt-3 text-xs text-muted">Mỗi ô chín bạn hái trộm được 1 phần, mỗi ô tối đa bị hái 1/4 sản lượng.</p>
        </Modal>)}
    </div>
  )
}
