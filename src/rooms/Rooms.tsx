/** Trang chủ: danh sách phòng trò chuyện đang mở và nút mua phòng. Trang cá nhân của mỗi người. */
import { RoomBadge } from './level'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Lock, Gift, UserPlus, Check, DoorOpen } from 'lucide-react'
import { Modal, Page } from '../components/ui'
import { rpc } from '../online/backend'
import { useAccount } from '../online/account'
import { useWallet } from '../games/wallet'
import { go, toast } from '../store/ui'
import { useFriends, PAGE_NAME } from '../social/store'
import { GiftShop } from '../social/GiftShop'
import { ItemArt } from '../social/art'
import { GIFT } from '../social/gifts'
import { Badge, BUBBLES, FRAMES, Framed, LEVELS, NO_STYLE, ROOM_BG, forgetStyle, needText, perkUntil, unlocked, useStyles, type Style } from '../social/charm'
import { VIP_GIFTS, VIP_MAX, VIP_NAME, VIP_SETS, VipArt, VipTag, vipPrice } from '../social/vip'
import { priceLabel } from '../social/gifts'
import { short } from '../lib/num'
import { ROOM_PRICE, type ProfileInfo, type RoomCard } from './api'

const color = (n: string) => ['#c8102e', '#1f7a5a', '#6b2fa0', '#d0661c', '#2a6fd0', '#9a6235'][[...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 6]

export function RoomsSection() {
  const profile = useAccount((s) => s.profile), [rooms, setRooms] = useState<RoomCard[] | null>(null), [buy, setBuy] = useState(false)
  const load = useCallback(() => void rpc<RoomCard[]>('room_list', {}).then(setRooms).catch(() => setRooms([])), [])
  useEffect(() => { if (!profile) return; load(); const i = setInterval(() => { if (!document.hidden) load() }, 30000); return () => clearInterval(i) }, [profile, load])
  const mine = rooms?.find((r) => r.owner === profile?.id)
  return (
    <section aria-labelledby="rooms-h">
      <div className="mb-2 flex items-baseline justify-between"><h2 id="rooms-h" className="font-slab text-lg font-black text-[#f7d36b]">Phòng trò chuyện</h2>{rooms && <span className="text-xs text-muted">{rooms.length} phòng</span>}</div>
      {!profile ? <div className="panel p-4 text-sm">Đăng nhập bằng tài khoản để vào phòng trò chuyện, nói chuyện và tặng quà. <button className="btn btn-gold btn-sm mt-2" onClick={() => go('account')}>Đăng nhập</button></div> : <>
        <ul className="space-y-2">{(rooms ?? []).slice(0, 8).map((r) => (
          <li key={r.id}><button onClick={() => go('cr', r.id)} className="flex w-full items-center gap-3 rounded-[18px] bg-[#0004] p-2.5 text-left shadow-[inset_0_0_0_1px_#b8862f66] transition hover:bg-[#0006]">
            <span className="grid size-14 shrink-0 place-items-center rounded-[14px] font-slab text-2xl font-black text-[#fff2b8]" style={{ background: `linear-gradient(135deg, ${r.color}, color-mix(in oklab, ${r.color}, #000 55%))` }}>{r.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 flex-1"><b className="flex items-center gap-1"><span className="truncate">{r.name}</span><RoomBadge charm={r.charm} size={17} /></b><span className="block truncate text-xs text-muted">Chủ phòng {r.owner_name} · {r.online} người</span>
              {r.seated.length > 0 && <span className="mt-1 flex">{r.seated.slice(0, 6).map((s) => <i key={s.uid} title={s.name} className="-mr-1.5 size-[18px] rounded-full shadow-[0_0_0_1.5px_#4e0912]" style={{ background: color(s.name) }} />)}</span>}</span>
            {r.locked ? <span className="flex items-center gap-1 rounded-lg bg-[#f3c96a] px-1.5 py-0.5 text-[11px] font-extrabold text-[#5a0a12]"><Lock size={11} /> Khoá</span>
              : r.online > 0 ? <span className="text-[11px] font-extrabold text-[#7ee2a8]">● {r.seated.some((s) => s.mic) ? 'đang nói' : 'đang mở'}</span> : null}
          </button></li>))}
          {rooms && !rooms.length && <li className="rounded-[18px] bg-[#0003] p-4 text-center text-sm text-muted">Chưa có phòng nào. Hãy là người mở phòng đầu tiên!</li>}</ul>
        {mine ? <button className="btn btn-soft mt-2 w-full" onClick={() => go('cr', mine.id)}><DoorOpen size={18} /> Vào phòng của bạn</button>
          : <button className="btn btn-gold mt-2 w-full" onClick={() => setBuy(true)}>Mua phòng của riêng bạn · {ROOM_PRICE.toLocaleString('vi-VN')} xu</button>}
        {buy && <BuyRoom onClose={() => setBuy(false)} />}
      </>}
    </section>
  )
}

function BuyRoom({ onClose }: { onClose: () => void }) {
  const me = useAccount((s) => s.profile)!, xu = useWallet((w) => w.xu), [name, setName] = useState(`Phòng của ${me.display_name}`.slice(0, 40)), [busy, setBusy] = useState(false)
  const buy = async () => {
    setBusy(true)
    try { const r = await rpc<{ id: string }>('room_buy', { p_name: name }); void useWallet.getState().refresh(); toast('Đã mua phòng. Chào mừng chủ phòng!', 'good'); onClose(); go('cr', r.id) }
    catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }
  return (
    <Modal title="Mua phòng trò chuyện" onClose={onClose}>
      <p className="mt-3 text-sm">Phòng của bạn giữ mãi, hiện trên trang chủ của mọi người và trang cá nhân của bạn. Bạn được ngồi ghế chủ phòng, đặt mật khẩu, khoá ghế, cấm chat, mời ra và chặn người quấy rối.</p>
      <label className="mt-3 block text-sm font-extrabold">Tên phòng<input className="field mt-1" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <div className="mt-3 flex items-center justify-between rounded-xl bg-[#0004] px-3 py-2 text-sm"><span>Giá phòng <span className="text-muted">(ví có {xu.toLocaleString('vi-VN')})</span></span><b className="text-lg text-[#fff2b8]">{ROOM_PRICE.toLocaleString('vi-VN')} xu</b></div>
      <button className="btn btn-gold mt-3 w-full" disabled={busy || !name.trim() || xu < ROOM_PRICE} onClick={() => void buy()}>{xu < ROOM_PRICE ? 'Chưa đủ xu' : busy ? 'Đang mua…' : 'Mua phòng'}</button>
    </Modal>
  )
}

export function ProfilePage({ uid }: { uid: string }) {
  const me = useAccount((s) => s.profile), { friends, outgoing, online } = useFriends()
  const [p, setP] = useState<ProfileInfo | null | undefined>(undefined), [gift, setGift] = useState(false), [sheet, setSheet] = useState<null | 'friends' | 'vip'>(null), [wall, setWall] = useState<Wall | null>(null)
  const loadWall = useCallback(() => void rpc<Wall>('gift_wall', { p_uid: uid }).then(setWall).catch(() => undefined), [uid])
  useEffect(() => { setP(undefined); setWall(null); rpc<ProfileInfo | null>('profile_get', { p_uid: uid }).then(setP).catch(() => setP(null)); loadWall() }, [uid, loadWall])
  useEffect(() => { const f = () => setTimeout(() => { loadWall(); rpc<ProfileInfo | null>('profile_get', { p_uid: uid }).then((v) => v && setP(v)).catch(() => undefined) }, 600); addEventListener('gift-received', f); return () => removeEventListener('gift-received', f) }, [loadWall, uid])
  if (p === undefined) return <Page title="Trang cá nhân"><p className="panel p-5">Đang tải…</p></Page>
  if (!p) return <Page title="Trang cá nhân"><p className="panel p-5">Không tìm thấy người chơi này.</p></Page>
  const self = me?.id === p.uid, isFriend = friends.some((f) => f.uid === p.uid), sent = outgoing.some((f) => f.uid === p.uid), o = online[p.uid] ?? (self ? { page: 'u' } : undefined)
  return (
    <Page title="Trang cá nhân">
      <div className="mx-auto max-w-md space-y-3">
        <section className="text-center">
          <span className="mx-auto block w-fit"><Framed frame={(p.style ?? NO_STYLE).frame} size={96}><span className={`grid size-[88px] place-items-center rounded-full font-slab text-4xl font-black ${(p.style ?? NO_STYLE).frame ? '' : 'shadow-[0_0_0_3px_#f3c96a,0_0_0_6px_#4e0912]'}`} style={{ background: color(p.name) }}>{p.name.slice(0, 1).toUpperCase()}</span></Framed></span>
          <h2 className="mt-3 flex items-center justify-center gap-1.5 font-slab text-2xl font-black text-[#fff2b8]"><Badge lv={(p.style ?? NO_STYLE).lv} size={22} />{p.name}<VipTag n={(p.style ?? NO_STYLE).vip ?? 0} /></h2>
          <p className="text-sm text-muted">Mã số {p.code} · {o ? <span className="text-[#7ee2a8]">● {PAGE_NAME[o.page] ? `đang ở ${PAGE_NAME[o.page]}` : 'đang online'}</span> : 'ngoại tuyến'}</p>
          {!self && me && <div className="mt-3 flex justify-center gap-2">
            {isFriend ? <span className="btn btn-soft pointer-events-none"><Check size={17} /> Bạn bè</span>
              : <button className="btn btn-gold" disabled={sent} onClick={() => void rpc('friend_request', { p_target: p.uid }).then(() => { toast('Đã gửi lời mời kết bạn.', 'good'); void useFriends.getState().refresh() }).catch((e) => toast(String(e.message ?? e), 'error'))}><UserPlus size={17} /> {sent ? 'Đã gửi lời mời' : 'Kết bạn'}</button>}
            {isFriend && <button className="btn btn-gold" onClick={() => setGift(true)}><Gift size={17} /> Tặng quà</button>}
          </div>}
          {self && <button className="btn btn-gold mt-3" onClick={() => setGift(true)}><Gift size={17} /> Tự tặng quà cho mình</button>}
        </section>
        {p.room ? <section className="panel p-3">
          <div className="flex items-center gap-3"><span className="grid size-16 shrink-0 place-items-center rounded-2xl font-slab text-2xl font-black text-[#fff2b8]" style={{ background: `linear-gradient(135deg, ${p.room.color}, color-mix(in oklab, ${p.room.color}, #000 55%))` }}>{p.room.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 flex-1"><b className="flex items-center gap-1"><span className="truncate">{p.room.name}</span><RoomBadge charm={p.room.charm} size={18} /></b><span className="text-xs text-muted">{p.room.locked ? '🔒 Có mật khẩu · ' : ''}{p.room.online} người trong phòng</span>{p.room.notice && <span className="mt-0.5 block truncate text-xs text-[#ffe9c2]">📢 {p.room.notice}</span>}</span></div>
          <button className="btn btn-gold mt-3 w-full" onClick={() => go('cr', p.room!.id)}>Vào phòng</button>
        </section> : <p className="panel p-4 text-center text-sm text-muted">{self ? 'Bạn chưa có phòng. Mua phòng ở trang chủ để có phòng riêng.' : 'Người này chưa có phòng trò chuyện.'}</p>}
        <section className="panel grid grid-cols-3 gap-2 p-3 text-center">
          <button className="rounded-xl hover:bg-[#0003]" onClick={() => self ? setSheet('friends') : toast(`${p.name} có ${p.friends} bạn bè.`)} aria-label="Xem danh sách bạn bè"><b className="block text-lg text-[#fff2b8]">{p.friends}</b><span className="text-xs text-muted">bạn bè{self ? ' ›' : ''}</span></button>
          <span><b className="block text-lg text-[#ff9ec4]">{short(Number((p.style ?? NO_STYLE).pts))}</b><span className="text-xs text-muted">điểm quyến rũ</span></span>
          <button className="rounded-xl hover:bg-[#0003]" onClick={() => setSheet('vip')} aria-label="Xem VIP"><b className="block text-lg text-[#fff2b8]">{(p.style ?? NO_STYLE).vip ? `VIP ${(p.style ?? NO_STYLE).vip}` : '—'}</b><span className="text-xs text-muted">{(p.style ?? NO_STYLE).vip ? VIP_NAME[(p.style ?? NO_STYLE).vip!] : self ? 'Mua VIP ›' : 'chưa có VIP'}{(p.style ?? NO_STYLE).vip && self ? ' ›' : ''}</span></button>
        </section>
        <CharmCard st={p.style ?? NO_STYLE} self={self} onSaved={(v) => setP({ ...p, style: v })} />
        <GuardTop uid={p.uid} self={self} />
        <GiftWall wall={wall} self={self} />
      </div>
      {gift && <GiftShop to={{ uid: p.uid, name: p.name }} self={self} onClose={() => setGift(false)} />}
      {sheet === 'friends' && <FriendsSheet onClose={() => setSheet(null)} />}
      {sheet === 'vip' && <VipSheet cur={(p.style ?? NO_STYLE).vip ?? 0} self={self} onClose={() => setSheet(null)} onBought={(v) => { forgetStyle(p.uid); setP({ ...p, style: { ...(p.style ?? NO_STYLE), vip: v } }) }} />}
    </Page>
  )
}

interface Wall { items: { item: string; n: number; xu: number }[]; units: number; recent: { uid: string; name: string | null; item: string; qty: number; amount: number; paid: number; pcts: number[] | null; self: boolean; t: number }[] }
const ago = (t: number) => { const s = Date.now() / 1000 - t; return s < 60 ? 'vừa xong' : s < 3600 ? `${Math.floor(s / 60)} phút trước` : s < 86400 ? `${Math.floor(s / 3600)} giờ trước` : `${Math.floor(s / 86400)} ngày trước` }

/** Tường quà: những món người này đã nhận (người khác tặng hoặc tự tặng), gộp theo món, và các lần nhận gần đây. */
function GiftWall({ wall, self }: { wall: Wall | null; self: boolean }) {
  if (!wall) return null
  return (
    <section className="panel p-3" aria-labelledby="wall-h">
      <div className="flex items-baseline justify-between"><h3 id="wall-h" className="font-slab text-lg font-black text-[#f7d36b]">Tường quà</h3><span className="text-xs text-muted">{Number(wall.units).toLocaleString('vi-VN')} món · {wall.items.length} loại</span></div>
      {!wall.items.length ? <p className="mt-2 text-sm text-muted">{self ? 'Chưa có quà nào. Quà bạn được tặng hoặc tự tặng sẽ hiện ở đây.' : 'Chưa có quà nào. Hãy là người tặng đầu tiên!'}</p> : <>
        <ul className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-6">{wall.items.map((x) => GIFT[x.item] && (
          <li key={x.item} className="relative flex flex-col items-center rounded-2xl bg-[#0004] px-1 pt-2 pb-1.5 shadow-[inset_0_0_0_1px_#b8862f55]" title={`${GIFT[x.item].name}: ${x.n} món, nổ ${Number(x.xu).toLocaleString('vi-VN')} xu`}>
            <ItemArt k={x.item} size={40} /><span className="mt-1 w-full truncate text-center text-[10.5px] font-bold">{GIFT[x.item].name}</span>
            <b className="absolute top-1 right-1 rounded-full bg-[linear-gradient(#fff2b8,#e0a42c)] px-1.5 text-[11px] font-black text-[#5a0a12]">×{Number(x.n).toLocaleString('vi-VN')}</b></li>))}</ul>
        <h4 className="mt-3 text-sm font-extrabold text-[#ffe9c2]">Quà gần đây</h4>
        <ul className="mt-1 divide-y divide-[#b8862f33]">{wall.recent.map((r, i) => GIFT[r.item] && (
          <li key={i} className="flex items-center gap-2 py-1.5 text-sm">
            <ItemArt k={r.item} size={30} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate">{r.self ? <b>Tự tặng</b> : <button className="font-bold text-[#fff2b8] underline-offset-2 hover:underline" onClick={() => go('u', r.uid)}>{r.name ?? 'Người chơi'}</button>} · {r.qty > 1 ? `${r.qty} ` : ''}{GIFT[r.item].name}</span>
              <span className="text-xs text-muted">{ago(r.t)}</span>
            </span>
            <b className="text-[#7ee2a8]">+{short(Number(r.amount))}</b>
          </li>))}</ul>
      </>}
    </section>
  )
}

/** Điểm quyến rũ, cấp hiện tại, tiến độ lên cấp sau và Tủ đồ (chỉ chủ trang chọn được). */
function CharmCard({ st, self, onSaved }: { st: Style; self: boolean; onSaved: (s: Style) => void }) {
  const [busy, setBusy] = useState(false), lv = st.lv, cur = LEVELS[lv - 1], next = LEVELS[lv]
  const prog = next ? Math.min(100, ((st.pts - (cur?.at ?? 0)) / (next.at - (cur?.at ?? 0))) * 100) : 100
  const save = async (v: Partial<Style>) => {
    setBusy(true)
    try { onSaved(await rpc<Style>('style_set', { p_frame: v.frame ?? st.frame, p_bubble: v.bubble ?? st.bubble, p_bg: v.bg ?? st.bg })) }
    catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }
  const pick = (title: string, all: Record<number, { name: string }>, val: number, key: 'frame' | 'bubble' | 'bg', show: (n: number) => ReactNode) => (
    <div className="mt-3"><b className="text-sm text-[#ffe9c2]">{title}</b>
      <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label={title}>{Object.keys(all).map(Number).sort((a, b) => (a >= 900 ? -1 + a / 1e4 : a) - (b >= 900 ? -1 + b / 1e4 : b)).map((n) => {
        const open = unlocked(n, st)
        return <button key={n} role="radio" aria-checked={val === n} disabled={!open || busy} onClick={() => void save({ [key]: n })}
          className={`flex w-[78px] shrink-0 flex-col items-center gap-1 rounded-2xl p-1.5 text-[10.5px] ${val === n ? 'bg-[linear-gradient(#fffaf0,#ffe7b0)] text-[#3a0610]' : 'bg-[#0004]'} ${open ? '' : 'opacity-45'}`}>
          {show(n)}<span className="leading-tight">{all[n].name}</span><span className={val === n ? 'text-[#a00d24]' : 'text-muted'}>{open ? (val === n ? 'Đang dùng' : n >= 900 ? `Còn ${Math.max(1, Math.ceil((new Date(perkUntil(n, st)!).getTime() - Date.now()) / 864e5))} ngày` : 'Đã mở') : needText(n)}</span></button>
      })}</div></div>)
  return (
    <section className="panel p-3" aria-labelledby="charm-h">
      <div className="flex items-baseline justify-between"><h3 id="charm-h" className="font-slab text-lg font-black text-[#f7d36b]">Điểm quyến rũ</h3><b className="text-[#ff9ec4]">{Number(st.pts).toLocaleString('vi-VN')}</b></div>
      <div className="mt-2 flex items-center gap-2.5">
        {lv ? <Badge lv={lv} size={34} /> : <span className="grid size-[34px] place-items-center rounded-full bg-[#0005] text-xs text-muted">0</span>}
        <div className="min-w-0 flex-1"><p className="text-sm font-extrabold">{cur ? `Cấp ${lv} · ${cur.name}` : 'Chưa có huy hiệu'}</p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#0006]"><div className="h-full rounded-full bg-[linear-gradient(90deg,#ff9ec4,#f3c96a)]" style={{ width: `${prog}%` }} /></div>
          <p className="mt-0.5 text-xs text-muted">{next ? `Còn ${(next.at - st.pts).toLocaleString('vi-VN')} điểm lên ${next.name}` : 'Đã đạt cấp cao nhất'}</p></div>
      </div>
      <p className="mt-2 text-xs text-muted">Mỗi món quà được tặng (kể cả tự tặng) cộng 20% giá quà thành điểm quyến rũ.</p>
      {self && <>
        <h4 className="mt-3 font-slab text-base font-black text-[#f7d36b]">Tủ đồ</h4>
        {pick('Viền avatar', FRAMES, st.frame, 'frame', (n) => <Framed frame={n} size={40}><span className="grid size-9 place-items-center rounded-full bg-[#2a6fd0] font-black">A</span></Framed>)}
        {pick('Khung chat', BUBBLES, st.bubble, 'bubble', (n) => <span className="grid h-9 w-full place-items-center rounded-lg text-[11px]" style={BUBBLES[n].style}>{BUBBLES[n].icon || 'Aa'}</span>)}
        {pick('Nền phòng của bạn', ROOM_BG, st.bg, 'bg', (n) => <span className="grid h-9 w-full place-items-center rounded-lg text-xs" style={{ background: ROOM_BG[n].bg || 'radial-gradient(#b31330,#3a0610)' }}>{ROOM_BG[n].deco.split(' ')[1] ?? ''}</span>)}
      </>}
    </section>
  )
}

/** Danh sách bạn bè của mình: VIP, huy hiệu quyến rũ, đang online ở đâu; bấm tên mở trang người đó. */
function FriendsSheet({ onClose }: { onClose: () => void }) {
  const { friends, online } = useFriends(), sty = useStyles(friends.map((f) => f.uid))
  useEffect(() => { void useFriends.getState().refresh() }, [])
  return (
    <Modal title={`Bạn bè (${friends.length})`} onClose={onClose}>
      {!friends.length ? <p className="mt-3 text-sm text-muted">Chưa có bạn nào. Mở mục Bạn bè ở trang chủ để kết bạn bằng mã số.</p>
        : <ul className="mt-3 max-h-[60vh] space-y-1.5 overflow-y-auto">{friends.map((f) => { const o = online[f.uid], s = sty(f.uid); return (
          <li key={f.uid}><button className="flex w-full items-center gap-2.5 rounded-xl bg-[#0003] p-2 text-left" onClick={() => { onClose(); go('u', f.uid) }}>
            <Framed frame={s.frame} size={42}><span className="grid size-9 place-items-center rounded-full font-black" style={{ background: color(f.name) }}>{f.name.slice(0, 1).toUpperCase()}</span></Framed>
            <span className="min-w-0 flex-1 leading-tight"><span className="flex items-center gap-1"><b className="truncate">{f.name}</b><VipTag n={s.vip ?? 0} small /><Badge lv={s.lv} size={13} /></span>
              <span className={`text-xs ${o ? 'text-[#7ee2a8]' : 'text-muted'}`}>{o ? `● ${PAGE_NAME[o.page] ? `đang ở ${PAGE_NAME[o.page]}` : 'đang online'}` : 'ngoại tuyến'}</span></span>
            <span className="text-xs text-muted">Xem ›</span></button></li>) })}</ul>}
    </Modal>
  )
}

const vipPerks = (n: number) => {
  const a: string[] = []
  if (n === 1) a.push('Nền phòng Hoàng Cung Đêm Hội')
  if (n === 2) a.push('Viền avatar và viền khung chat Lưu Ly')
  if (n === 3) a.push('Khung chat Hoàng Bào')
  const g = VIP_GIFTS.find((x) => x.n === n)
  if (g) a.push(`Quà độc quyền ${g.name} (${priceLabel(g.price)})`)
  if (n >= 10 && n <= 20) a.push(`Viền avatar và khung chat ${VIP_NAME[n]}`)
  if (n >= 30 && n % 10 === 0) a.push(`Bộ ${VIP_SETS[n]}: viền avatar, khung chat, nền phòng và hiệu ứng vào phòng`)
  return a
}
/** Bảng VIP 1–100: giá, quyền lợi, mua (trả đủ giá cấp mua, chỉ mua cấp cao hơn cấp đang có). */
function VipSheet({ cur, self, onClose, onBought }: { cur: number; self: boolean; onClose: () => void; onBought: (v: number) => void }) {
  const xu = useWallet((w) => w.xu), [ask, setAsk] = useState<number | null>(null), [busy, setBusy] = useState(false)
  const cost = (n: number) => vipPrice(n) - (cur ? vipPrice(cur) : 0)
  const buy = async (n: number) => {
    setBusy(true)
    try { const r = await rpc<{ xu: number; vip: number }>('vip_buy', { p_level: n }); useWallet.getState().set(Number(r.xu)); onBought(r.vip); toast(`Chúc mừng! Bạn đã lên VIP ${r.vip} · ${VIP_NAME[r.vip]}.`, 'good'); setAsk(null) }
    catch (e) { toast(e instanceof Error && /NO_XU/.test(e.message) ? 'Bạn chưa đủ xu.' : e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }
  return (
    <Modal title="VIP" onClose={onClose}>
      <p className="mt-2 text-sm text-muted">{self ? `Bạn đang ${cur ? `VIP ${cur} · ${VIP_NAME[cur]}` : 'chưa có VIP'}. Lên cấp cao hơn chỉ cần bù phần chênh lệch giá. VIP giữ mãi và có mọi quyền lợi các cấp dưới.` : 'Bảng quyền lợi VIP.'}</p>
      <ul className="mt-3 max-h-[60vh] space-y-1.5 overflow-y-auto pr-0.5">{Array.from({ length: VIP_MAX }, (_, i) => i + 1).map((n) => (
        <li key={n} className={`flex items-center gap-2.5 rounded-2xl p-2 ${n <= cur ? 'bg-[#f3c96a22] shadow-[inset_0_0_0_1px_#f3c96a]' : 'bg-[#0003]'}`}>
          {n >= 4 ? <VipArt k={`vip${n}`} size={46} /> : <span className="grid size-[46px] shrink-0 place-items-center rounded-full bg-[linear-gradient(#fff2b8,#e0a42c)] text-2xl">{['', '🏯', '🔷', '👑'][n]}</span>}
          <span className="min-w-0 flex-1 leading-tight"><span className="flex items-center gap-1.5"><VipTag n={n} /><b className="truncate text-sm">{VIP_NAME[n]}</b></span>
            <span className="block text-[11.5px] text-[#ffe9c2]">{vipPerks(n).join(' · ')}</span>
            <span className="text-xs font-black text-[#f3c96a]">{priceLabel(vipPrice(n))} xu{self && cur > 0 && n > cur ? <span className="text-[#7ee2a8]"> · bù thêm {priceLabel(cost(n))}</span> : ''}</span></span>
          {self && (n <= cur ? <span className="text-xs font-bold text-[#7ee2a8]">Đã có</span>
            : <button className="btn btn-gold btn-sm shrink-0 !px-3" disabled={busy} onClick={() => setAsk(n)}>Mua</button>)}
        </li>))}</ul>
      {ask && <div className="fixed inset-0 z-[90] grid place-items-center bg-[#000a] p-4" role="dialog" aria-label="Xác nhận mua VIP">
        <div className="panel w-full max-w-sm p-4 text-center">
          <p className="font-slab text-xl font-black text-[#fff2b8]">Mua VIP {ask} · {VIP_NAME[ask]}?</p>
          <p className="mt-2 text-sm">{cur ? `Bù thêm từ VIP ${cur}: trừ ` : 'Trừ '}<b className="text-[#f3c96a]">{cost(ask).toLocaleString('vi-VN')} xu</b> (ví có {xu.toLocaleString('vi-VN')}). Không hoàn lại.</p>
          <div className="mt-4 flex gap-2"><button className="btn btn-soft flex-1" onClick={() => setAsk(null)}>Huỷ</button>
            <button className="btn btn-gold flex-1" disabled={busy || xu < cost(ask)} onClick={() => void buy(ask)}>{xu < cost(ask) ? 'Chưa đủ xu' : busy ? 'Đang mua…' : 'Mua ngay'}</button></div>
        </div></div>}
    </Modal>
  )
}

interface Guard { uid: string; name: string; pts: number; xu: number; n: number; style: Style }
const MEDAL = ['linear-gradient(#fff7cf,#e0a42c)', 'linear-gradient(#ffffff,#a9b4c6)', 'linear-gradient(#ffd9b0,#b8682f)']
/** Top điểm bảo vệ: người tặng quà cho chủ trang nhiều nhất (điểm = điểm quyến rũ họ mang lại, 20% giá quà). */
function GuardTop({ uid, self }: { uid: string; self: boolean }) {
  const [list, setList] = useState<Guard[] | null>(null), [all, setAll] = useState(false)
  const load = useCallback(() => void rpc<Guard[]>('gift_guard', { p_uid: uid }).then(setList).catch(() => setList([])), [uid])
  useEffect(() => { load(); const f = () => setTimeout(load, 700); addEventListener('gift-received', f); return () => removeEventListener('gift-received', f) }, [load])
  if (!list) return null
  const shown = all ? list : list.slice(0, 5)
  return (
    <section className="panel p-3" aria-labelledby="guard-h">
      <div className="flex items-baseline justify-between"><h3 id="guard-h" className="font-slab text-lg font-black text-[#f7d36b]">Top điểm bảo vệ</h3><span className="text-xs text-muted">{list.length} người</span></div>
      {!list.length ? <p className="mt-2 text-sm text-muted">{self ? 'Chưa có ai tặng quà cho bạn. Người tặng nhiều nhất sẽ đứng đầu ở đây.' : 'Chưa có ai tặng quà. Hãy là người bảo vệ đầu tiên!'}</p> : <>
        <ol className="mt-2 space-y-1.5">{shown.map((g, i) => (
          <li key={g.uid}><button className={`flex w-full items-center gap-2.5 rounded-2xl p-2 text-left ${i < 3 ? 'bg-[linear-gradient(90deg,#f3c96a26,#0000)] shadow-[inset_0_0_0_1px_#f3c96a66]' : 'bg-[#0003]'}`} onClick={() => go('u', g.uid)}>
            <span className="grid size-7 shrink-0 place-items-center rounded-full text-xs font-black text-[#4e0912]" style={{ background: MEDAL[i] ?? '#2a0308', color: i < 3 ? '#4e0912' : '#f3c96a', boxShadow: i < 3 ? '0 2px 0 #0006' : 'inset 0 0 0 1px #b8862f' }}>{i === 0 ? '👑' : i + 1}</span>
            <Framed frame={g.style?.frame ?? 0} size={i === 0 ? 46 : 40}><span className={`grid ${i === 0 ? 'size-10' : 'size-9'} place-items-center rounded-full font-black`} style={{ background: color(g.name) }}>{g.name.slice(0, 1).toUpperCase()}</span></Framed>
            <span className="min-w-0 flex-1 leading-tight"><span className="flex items-center gap-1"><b className="truncate">{g.name}</b><VipTag n={g.style?.vip ?? 0} small /><Badge lv={g.style?.lv ?? 0} size={13} /></span>
              <span className="text-xs text-muted">{Number(g.n).toLocaleString('vi-VN')} món quà · {short(Number(g.xu))} xu</span></span>
            <span className="text-right leading-tight"><b className="block text-[#ff9ec4]">{short(Number(g.pts))}</b><span className="text-[10.5px] text-muted">điểm bảo vệ</span></span>
          </button></li>))}</ol>
        {list.length > 5 && <button className="btn btn-soft btn-sm mt-2 w-full" onClick={() => setAll(!all)}>{all ? 'Thu gọn' : `Xem tất cả ${list.length} người`}</button>}
      </>}
    </section>
  )
}
