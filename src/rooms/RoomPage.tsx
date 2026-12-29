/** Phòng trò chuyện: ghế chủ phòng + 8 ghế mic, nhắn tin, giọng nói trên ghế, tặng quà hên xui, game trong phòng, quản lý phòng. */
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ChevronLeft, Gift, Lock, LockOpen, Mic, MicOff, MoreHorizontal, Send, Users, Volume2, Copy, LogOut, Settings2 } from 'lucide-react'
import { Modal } from '../components/ui'
import { rpc } from '../online/backend'
import { useAccount } from '../online/account'
import { useWallet } from '../games/wallet'
import { go, toast } from '../store/ui'
import { EmbedClose } from '../games/rounds/kit'
import { useBurst, useFriends } from '../social/store'
import { GiftPicker, LUCK_NOTE } from '../social/GiftPicker'
import { ItemArt } from '../social/art'
import { Badge, BUBBLES, Framed, LEVELS, NO_STYLE, ROOM_BG } from '../social/charm'
import { VipTag, VIP_SETS } from '../social/vip'
import { type Msg, type Person, type RoomState } from './api'
import { getVoice, setOnGift, useRoomSession } from './session'
import { RoomBadge, RoomProgress } from './level'

const TaiXiu = lazy(() => import('../games/rounds/TaiXiu').then((m) => ({ default: m.TaiXiu })))
const RongHo = lazy(() => import('../games/rounds/RongHo').then((m) => ({ default: m.RongHo })))
const DuQuay = lazy(() => import('../games/rounds/DuQuay').then((m) => ({ default: m.DuQuay })))
const GAMES = { tx: ['Tài Xỉu', TaiXiu], rh: ['Rồng Hổ', RongHo], dq: ['Đu Quay', DuQuay] } as const
type GameKey = keyof typeof GAMES

const color = (n: string) => ['#c8102e', '#1f7a5a', '#6b2fa0', '#d0661c', '#2a6fd0', '#9a6235'][[...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 6]
const fmt = (n: number) => Math.round(n).toLocaleString('vi-VN')
const err = (e: unknown) => toast(e instanceof Error ? e.message : String(e), 'error')

export function RoomPage({ id }: { id: string }) {
  const profile = useAccount((s) => s.profile), ready = useAccount((s) => s.ready)
  if (!ready) return <Shell title="Phòng trò chuyện"><p className="p-6 text-center text-muted">Đang mở phòng…</p></Shell>
  if (!profile) return <Shell title="Phòng trò chuyện"><div className="panel m-4 space-y-3 p-5"><p>Đăng nhập bằng tài khoản để vào phòng trò chuyện.</p><button className="btn btn-gold" onClick={() => go('account')}>Đăng nhập</button></div></Shell>
  return <Room id={id} />
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="mx-auto min-h-dvh w-full max-w-md"><header className="flex items-center gap-2 px-3 pt-3"><button className="icon-btn" aria-label="Về trang chủ" onClick={() => go('home')}><ChevronLeft size={20} /></button><h1 className="title-gold truncate text-[22px]">{title}</h1></header>{children}</main>
}

function Room({ id }: { id: string }) {
  const { st, msgs, gate, err: joinErr, join, act, poll, micOn, blocked, leave } = useRoomSession()
  const [pw, setPw] = useState(''), [sheet, setSheet] = useState<null | 'menu' | 'people' | 'gift'>(null)
  const [who, setWho] = useState<Person | null>(null), [giftTo, setGiftTo] = useState<string | null>(null), [seatMenu, setSeatMenu] = useState<number | null>(null)
  const [game, setGame] = useState<GameKey | null>(null), [text, setText] = useState('')
  const [speaking, setSpeaking] = useState<Record<string, boolean>>({})
  const chatEnd = useRef<HTMLDivElement>(null)
  // Vào phòng (hoặc mở lại phòng đang treo). Rời trang này không ra khỏi phòng.
  useEffect(() => { const s = useRoomSession.getState(); s.enter(id); s.setOnPage(id); return () => useRoomSession.getState().setOnPage(null) }, [id])
  useEffect(() => { setOnGift((m: Msg) => { if (m.meta) useBurst.getState().push({ item: m.meta.item, qty: m.meta.qty, amount: m.meta.amount, pct: m.meta.pct, pcts: m.meta.pcts, line: m.body }) }); return () => setOnGift(() => undefined) }, [])
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: 'end' }) }, [msgs.length])
  useEffect(() => { const i = setInterval(() => { const v = getVoice(); if (v) setSpeaking(v.speaking()) }, 250); return () => clearInterval(i) }, [])
  const mySeat = st?.seats.find((s) => s.uid === st.me.uid)
  const quit = () => { leave(); go('home') }

  if (gate === 'password') return (
    <Shell title="Phòng có mật khẩu"><form className="panel m-4 space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); void join(pw) }}>
      <p className="flex items-center gap-2"><Lock size={18} className="text-[#f3c96a]" /> Chủ phòng đã khoá phòng này. Nhập mật khẩu để vào.</p>
      <input className="field" type="password" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Mật khẩu phòng" aria-label="Mật khẩu phòng" />
      {joinErr && <p className="text-sm text-[#ffb3bb]">{joinErr}</p>}
      <button className="btn btn-gold w-full" disabled={!pw}>Vào phòng</button></form></Shell>)
  if (gate === 'banned') return <Shell title="Không vào được"><p className="panel m-4 p-5">Chủ phòng đã chặn bạn khỏi phòng này.</p></Shell>
  if (gate === 'kicked') return <Shell title="Đã ra khỏi phòng"><div className="panel m-4 space-y-3 p-5"><p>Chủ phòng đã mời bạn ra khỏi phòng.</p><button className="btn btn-soft" onClick={() => void join()}>Vào lại</button></div></Shell>
  if (!st) return <Shell title="Phòng trò chuyện"><p className="p-6 text-center text-muted">{joinErr || 'Đang vào phòng…'}</p></Shell>

  const r = st.room, owner = st.me.owner, seatOf = (n: number) => st.seats.find((s) => s.seat === n)
  const toggleMic = async () => {
    if (!mySeat) { toast('Lên ghế trước rồi bật mic để nói.'); return }
    const on = !micOn
    if (!(await useRoomSession.getState().setMic(on))) { toast('Trình duyệt chưa cho dùng mic. Cho phép mic trong cài đặt trình duyệt rồi thử lại.', 'error'); return }
    void act('room_mic', { p_on: on }).catch(() => undefined)
  }
  const sit = (n: number) => { getVoice()?.unblock(); void act('room_sit', { p_seat: n }).catch(err) }
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); const b = text.trim(); if (!b) return
    setText(''); try { await act('room_send', { p_body: b }) } catch (x) { setText(b); err(x) }
  }
  const sty = (uid: string | null) => (uid && st.styles?.[uid]) || NO_STYLE
  const seatEl = (n: number) => {
    const s = seatOf(n), locked = r.locked_seats.includes(n), talk = s && speaking[s.uid], big = n === 0
    const size = big ? 'size-[64px] text-2xl' : 'size-[52px] text-xl'
    return (
      <button key={n} className="flex flex-col items-center gap-1 text-[11px] font-bold" aria-label={s ? `Ghế ${n}: ${s.name}${s.mic ? ', đang mở mic' : ''}` : locked ? `Ghế ${n} đã khoá` : `Ghế ${n} trống, bấm để ngồi`}
        onClick={() => s ? setWho({ uid: s.uid, name: s.name, muted: false }) : owner ? setSeatMenu(n) : locked ? toast('Ghế này đã bị chủ phòng khoá.') : n === 0 ? toast('Ghế này của chủ phòng.') : sit(n)}>
        <Framed frame={s ? sty(s.uid).frame : 0} size={big ? 78 : 64}><span className={`relative grid ${size} place-items-center rounded-full font-black ${s ? '' : 'bg-[#0005] text-[#b8862f] shadow-[inset_0_0_0_1.5px_#b8862f88]'} ${talk ? 'shadow-[0_0_0_2px_#f3c96a,0_0_0_6px_#7ee2a866,0_0_18px_#7ee2a8]' : s ? (big ? 'shadow-[0_0_0_3px_#f3c96a]' : 'shadow-[0_0_0_2px_#b8862f]') : ''}`} style={s ? { background: color(s.name) } : undefined}>
          {s ? s.name.slice(0, 1).toUpperCase() : locked ? <Lock size={18} /> : '+'}
          {s && <span className="absolute -right-1 -bottom-1 grid size-[19px] place-items-center rounded-full bg-[#2a0308] shadow-[0_0_0_1.5px_#b8862f]">{s.mic ? <Mic size={11} className="text-[#7ee2a8]" /> : <MicOff size={11} className="text-muted" />}</span>}
        </span></Framed>
        <span className="flex max-w-[76px] items-center gap-0.5">{s && <VipTag n={sty(s.uid).vip ?? 0} small />}{s && <Badge lv={sty(s.uid).lv} size={12} />}<span className="truncate">{s ? `${s.name}${big ? ' · chủ' : ''}` : big ? 'Chủ phòng' : `Ghế ${n}`}</span></span>
      </button>)
  }

  return (
    <main className="relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden" style={{ background: r.bg && ROOM_BG[r.bg] ? ROOM_BG[r.bg].bg : `radial-gradient(120% 60% at 50% 0%, color-mix(in oklab, ${r.color}, #fff 6%), #4e0912 55%, #2a0308)` }}>
      {!!r.bg && ROOM_BG[r.bg] && <div className="pointer-events-none absolute inset-x-6 top-[84px] flex justify-between text-2xl opacity-70" aria-hidden><span>{ROOM_BG[r.bg].deco.split(' ')[1]}</span><span>{ROOM_BG[r.bg].deco.split(' ')[1]}</span></div>}
      <header className="flex items-center gap-2 px-3 pt-3">
        <button className="icon-btn" aria-label="Thu nhỏ phòng (vẫn ở trong phòng)" title="Thu nhỏ: vẫn ở trong phòng, bấm bong bóng để quay lại" onClick={() => go('home')}><ChevronLeft size={20} /></button>
        <div className="min-w-0 flex-1 leading-tight"><h1 className="title-gold flex items-center gap-1.5 text-[19px]"><span className="truncate">{r.name}</span><RoomBadge charm={r.charm} size={20} /></h1>
          <span className="flex items-center gap-1.5"><button className="min-w-0 truncate text-xs text-muted" onClick={() => setSheet('people')}>{r.locked && '🔒 '}Chủ phòng {r.owner_name} · <Users size={12} className="inline" /> {st.people.length} người</button>{!owner && <FollowButton room={r.id} />}</span></div>
        <button className="icon-btn" aria-label="Người trong phòng" onClick={() => setSheet('people')}><Users size={18} /></button>
        <button className="icon-btn" aria-label="Tuỳ chọn phòng" onClick={() => setSheet('menu')}><MoreHorizontal size={19} /></button>
        <button className="icon-btn" aria-label="Thoát phòng" title="Thoát phòng" onClick={quit}><LogOut size={18} /></button>
      </header>
      <div className="mx-3 mt-1.5"><RoomProgress charm={r.charm} /></div>
      {r.notice && <p className="mx-3 mt-2 truncate rounded-xl bg-[#0004] px-3 py-1 text-xs text-[#ffe9c2]">📢 {r.notice}</p>}
      <div className="flex justify-center pt-2">{seatEl(0)}</div>
      <div className="grid grid-cols-4 gap-x-1 gap-y-2.5 px-3 pt-2">{[1, 2, 3, 4, 5, 6, 7, 8].map(seatEl)}</div>
      {blocked && <button className="mx-3 mt-2 flex items-center justify-center gap-2 rounded-xl bg-[#f3c96a] py-2 text-sm font-extrabold text-[#5a0a12]" onClick={() => { getVoice()?.unblock(); useRoomSession.setState({ blocked: false }) }}><Volume2 size={16} /> Bấm để bật tiếng nghe mọi người</button>}
      <div className="mt-2.5 flex gap-1.5 px-3">{(Object.keys(GAMES) as GameKey[]).map((k) => <button key={k} className="btn btn-soft btn-sm min-h-9 flex-1 !px-1 text-xs" onClick={() => setGame(k)}>{k === 'tx' ? '🎲' : k === 'rh' ? '🐉' : '🎡'} {GAMES[k][0]}</button>)}</div>

      <div className="mt-2 min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-2 text-[13px]" aria-live="polite" aria-label="Tin nhắn">
        {msgs.map((m) => m.kind === 'system' ? (m.meta?.enter ? <p key={m.id} className="charm-enter rounded-full py-1 text-center text-xs font-extrabold text-[#fff2b8]">✨ {(m.meta.vip ?? 0) >= 30 && <><VipTag n={m.meta.vip!} small /> {VIP_SETS[Math.floor(m.meta.vip! / 10) * 10]} </>}{(m.meta.lv ?? 0) >= 90 && <><Badge lv={m.meta.lv!} size={14} /> {LEVELS[m.meta.lv! - 1]?.name} </>}{m.body} ✨</p> : <p key={m.id} className="text-center text-[11px] text-muted">{m.body}</p>)
          : m.kind === 'gift' && m.meta ? <div key={m.id} className="flex w-fit max-w-[95%] items-start gap-1.5 rounded-xl bg-[linear-gradient(90deg,#e0a42c55,#0000)] px-2.5 py-1 text-[#fff2b8]"><ItemArt k={m.meta.item} size={24} /><span className="min-w-0"><span>{m.body} → <b className="text-[#7ee2a8]">+{fmt(m.meta.amount)} xu</b></span></span></div>
          : <p key={m.id} className={`w-fit max-w-[92%] rounded-xl px-2.5 py-1 [overflow-wrap:anywhere] ${BUBBLES[sty(m.uid).bubble]?.cls ?? ''}`} style={BUBBLES[sty(m.uid).bubble]?.style ?? BUBBLES[0].style}>{BUBBLES[sty(m.uid).bubble]?.icon && <span className="mr-1">{BUBBLES[sty(m.uid).bubble].icon}</span>}<VipTag n={sty(m.uid).vip ?? 0} small /> <Badge lv={sty(m.uid).lv} size={13} /> <button className="font-bold text-[#f3c96a]" onClick={() => m.uid && setWho({ uid: m.uid, name: m.name, muted: false })}>{m.name}:</button> {m.body}</p>)}
        <div ref={chatEnd} />
      </div>

      <form className="flex items-center gap-1.5 bg-[linear-gradient(#15010300,#150103_35%)] px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+10px)]" onSubmit={send}>
        <button type="button" className={`icon-btn ${micOn ? '!bg-[#1f7a5a] !text-white' : ''}`} aria-pressed={micOn} aria-label={micOn ? 'Tắt mic' : 'Bật mic'} onClick={() => void toggleMic()}>{micOn ? <Mic size={18} /> : <MicOff size={18} />}</button>
        <input className="field !min-h-10 flex-1 !rounded-full" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder={st.me.muted ? 'Bạn đang bị cấm chat' : 'Nhắn gì đó…'} disabled={st.me.muted} aria-label="Tin nhắn" />
        <button className="icon-btn" aria-label="Gửi" disabled={!text.trim()}><Send size={17} /></button>
        <button type="button" className="icon-btn !bg-[linear-gradient(#fff2b8,#e0a42c)] !text-[#5a0a12]" aria-label="Tặng quà" onClick={() => { setGiftTo(null); setSheet('gift') }}><Gift size={18} /></button>
      </form>

      {game && <GameOverlay k={game} onClose={() => setGame(null)} />}
      {sheet === 'gift' && <RoomGift st={st} initial={giftTo} onClose={() => setSheet(null)} refresh={poll} />}
      {sheet === 'people' && <Modal title={`Trong phòng (${st.people.length})`} onClose={() => setSheet(null)}>
        <ul className="mt-3 space-y-1.5">{st.people.map((p) => {
          const seat = st.seats.find((s) => s.uid === p.uid)
          return <li key={p.uid}><button className="flex w-full items-center gap-2.5 rounded-xl bg-[#0003] p-2 text-left" onClick={() => { setSheet(null); setWho(p) }}>
            <span className="grid size-9 place-items-center rounded-full font-black shadow-[0_0_0_1.5px_#b8862f]" style={{ background: color(p.name) }}>{p.name.slice(0, 1).toUpperCase()}</span>
            <b className="flex min-w-0 flex-1 items-center gap-1"><VipTag n={sty(p.uid).vip ?? 0} small /><Badge lv={sty(p.uid).lv} size={15} /><span className="truncate">{p.name}</span></b><span className="text-xs text-muted">{p.uid === r.owner ? 'Chủ phòng' : seat ? `Ghế ${seat.seat}` : ''}{p.muted ? ' · cấm chat' : ''}</span></button></li>
        })}</ul></Modal>}
      {sheet === 'menu' && <RoomMenu st={st} onClose={() => setSheet(null)} act={act} refresh={poll} />}
      {seatMenu !== null && <Modal title={seatMenu === 0 ? 'Ghế chủ phòng' : `Ghế ${seatMenu}`} onClose={() => setSeatMenu(null)}>
        <div className="mt-4 space-y-2">
          <button className="btn btn-gold w-full" onClick={() => { sit(seatMenu); setSeatMenu(null) }}>Ngồi vào ghế này</button>
          {seatMenu > 0 && (r.locked_seats.includes(seatMenu)
            ? <button className="btn btn-soft w-full" onClick={() => { void act('room_mod', { p_target: null, p_action: 'unlock_seat', p_seat: seatMenu }).catch(err); setSeatMenu(null) }}><LockOpen size={17} /> Mở khoá ghế</button>
            : <button className="btn btn-soft w-full" onClick={() => { void act('room_mod', { p_target: null, p_action: 'lock_seat', p_seat: seatMenu }).catch(err); setSeatMenu(null) }}><Lock size={17} /> Khoá ghế</button>)}
        </div></Modal>}
      {who && <MemberSheet st={st} who={who} onClose={() => setWho(null)} act={act} onGift={(uid) => { setWho(null); setGiftTo(uid); setSheet('gift') }} />}
    </main>
  )
}

function GameOverlay({ k, onClose }: { k: GameKey; onClose: () => void }) {
  const G = GAMES[k][1]
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-[radial-gradient(120%_70%_at_50%_0%,#7d1222,#3a0610)]" role="dialog" aria-label={GAMES[k][0]}>
      <EmbedClose.Provider value={onClose}><Suspense fallback={<p className="p-8 text-center text-muted">Đang mở {GAMES[k][0]}…</p>}><G /></Suspense></EmbedClose.Provider>
    </div>
  )
}

function MemberSheet({ st, who, onClose, act, onGift }: { st: RoomState; who: Person; onClose: () => void; act: (fn: string, a: Record<string, unknown>) => Promise<void>; onGift: (uid: string) => void }) {
  const { friends, outgoing } = useFriends(), me = st.me.uid, owner = st.me.owner, person = st.people.find((p) => p.uid === who.uid) ?? who
  const seat = st.seats.find((s) => s.uid === who.uid), isFriend = friends.some((f) => f.uid === who.uid), sent = outgoing.some((f) => f.uid === who.uid)
  const mod = (action: string) => { void act('room_mod', { p_target: who.uid, p_action: action }).then(() => toast('Đã xong.', 'good')).catch(err); onClose() }
  return (
    <Modal title={who.name} onClose={onClose}>
      <div className="mt-4 space-y-2">
        <button className="btn btn-soft w-full" onClick={() => { onClose(); go('u', who.uid) }}>Xem trang cá nhân</button>
        {who.uid !== me && <>
          <button className="btn btn-gold w-full" onClick={() => onGift(who.uid)}><Gift size={18} /> Tặng quà hên xui</button>
          {!isFriend && <button className="btn btn-soft w-full" disabled={sent} onClick={() => { void rpc('friend_request', { p_target: who.uid }).then(() => { toast('Đã gửi lời mời kết bạn.', 'good'); void useFriends.getState().refresh() }).catch(err) }}>{sent ? 'Đã gửi lời mời kết bạn' : 'Kết bạn'}</button>}
        </>}
        {owner && who.uid !== me && <div className="grid grid-cols-2 gap-2 border-t border-[#b8862f44] pt-3">
          {seat && seat.seat > 0 && <button className="btn btn-soft btn-sm" onClick={() => mod('unseat')}>Mời xuống ghế</button>}
          <button className="btn btn-soft btn-sm" onClick={() => mod(person.muted ? 'unmute' : 'mute')}>{person.muted ? 'Cho chat lại' : 'Cấm chat'}</button>
          <button className="btn btn-soft btn-sm" onClick={() => mod('kick')}>Mời ra khỏi phòng</button>
          <button className="btn btn-soft btn-sm !text-[#ffb3bb]" onClick={() => mod('ban')}>Chặn (danh sách đen)</button>
        </div>}
      </div>
    </Modal>
  )
}

function RoomGift({ st, initial, onClose, refresh }: { st: RoomState; initial: string | null; onClose: () => void; refresh: () => Promise<void> }) {
  const me = st.me.uid
  const others = [...st.people].filter((p) => p.uid !== me).sort((a, b) => Number(!!st.seats.find((s) => s.uid === b.uid)) - Number(!!st.seats.find((s) => s.uid === a.uid)))
  const self = st.people.find((p) => p.uid === me), order = self ? [...others, self] : others
  const [to, setTo] = useState<string | null>(initial ?? others[0]?.uid ?? me), [busy, setBusy] = useState(false)
  const send = async (item: string, qty: number) => {
    if (!to) return
    setBusy(true)
    try { const r = await rpc<{ xu: number }>('room_gift', { p_id: crypto.randomUUID(), p_room: st.room.id, p_to: to, p_item: item, p_qty: qty }); useWallet.getState().set(Number(r.xu)); onClose(); await refresh() }
    catch (e) { err(e) } finally { setBusy(false) }
  }
  return (
    <Modal title="Tặng quà hên xui" onClose={onClose}>
      <p className="mt-2 text-sm text-muted">{LUCK_NOTE} Cả phòng cùng xem quà nổ.</p>
      <b className="mt-3 block text-sm text-[#f7d36b]">Tặng cho</b>
      <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="Người nhận">{order.map((p) => (
        <button key={p.uid} role="radio" aria-checked={to === p.uid} onClick={() => setTo(p.uid)} className="flex w-14 shrink-0 flex-col items-center gap-1 text-[10.5px]">
          <span className={`grid size-11 place-items-center rounded-full font-black ${to === p.uid ? 'shadow-[0_0_0_2.5px_#f3c96a,0_0_10px_#ffd56a]' : 'shadow-[0_0_0_1.5px_#b8862f]'}`} style={{ background: color(p.name) }}>{p.name.slice(0, 1).toUpperCase()}</span>
          <span className="w-full truncate text-center">{p.uid === me ? 'Tự tặng' : p.name}</span></button>))}</div>
      <GiftPicker busy={busy} disabled={!to} label={(n, q) => `Tặng ${q > 1 ? `${q} ` : ''}${n}`} onSend={(i, q) => void send(i, q)} />
    </Modal>
  )
}

function RoomMenu({ st, onClose, act, refresh }: { st: RoomState; onClose: () => void; act: (fn: string, a: Record<string, unknown>) => Promise<void>; refresh: () => Promise<void> }) {
  const r = st.room, owner = st.me.owner
  const [name, setName] = useState(r.name), [notice, setNotice] = useState(r.notice), [colorV, setColor] = useState(r.color), [pw, setPw] = useState(''), [busy, setBusy] = useState(false)
  const save = async (password: string | null) => {
    setBusy(true)
    try { await rpc('room_update', { p_name: name, p_notice: notice, p_color: colorV, p_password: password }); await refresh(); toast('Đã lưu phòng.', 'good'); setPw('') }
    catch (e) { err(e) } finally { setBusy(false) }
  }
  const link = `${location.origin}${location.pathname}#cr-${r.id}`
  return (
    <Modal title={owner ? 'Quản lý phòng' : 'Phòng'} onClose={onClose}>
      <div className="mt-3 space-y-3">
        {!owner && <p className="text-sm">{r.notice || 'Phòng chưa có thông báo.'}</p>}
        <button className="btn btn-soft w-full" onClick={async () => { try { await navigator.clipboard.writeText(link); toast('Đã chép link phòng.', 'good') } catch { toast(link) } }}><Copy size={16} /> Chép link mời vào phòng</button>
        {owner && <>
          <label className="block text-sm font-extrabold">Tên phòng<input className="field mt-1" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="block text-sm font-extrabold">Thông báo của phòng<input className="field mt-1" maxLength={200} value={notice} onChange={(e) => setNotice(e.target.value)} placeholder="Ví dụ: chào mừng cả nhà, lên ghế hát nhé" /></label>
          <div className="flex items-center gap-2 text-sm font-extrabold">Màu phòng {['#c8102e', '#1f5fa8', '#1f7a5a', '#6b2fa0', '#d4a024', '#d0661c'].map((c) => <button key={c} aria-label={`Màu ${c}`} aria-pressed={colorV === c} onClick={() => setColor(c)} className={`size-8 rounded-full ${colorV === c ? 'ring-2 ring-white' : ''}`} style={{ background: c }} />)}</div>
          <button className="btn btn-gold w-full" disabled={busy} onClick={() => void save(null)}><Settings2 size={16} /> Lưu tên, thông báo, màu</button>
          <div className="rounded-xl bg-[#0003] p-3">
            <b className="text-sm">{r.locked ? '🔒 Phòng đang khoá bằng mật khẩu' : 'Phòng đang mở cho mọi người'}</b>
            <div className="mt-2 flex gap-2"><input className="field !min-h-10 flex-1" type="password" autoComplete="new-password" maxLength={32} value={pw} onChange={(e) => setPw(e.target.value)} placeholder={r.locked ? 'Mật khẩu mới' : 'Đặt mật khẩu (4–32 ký tự)'} aria-label="Mật khẩu phòng" />
              <button className="btn btn-soft btn-sm" disabled={busy || pw.length < 4} onClick={() => void save(pw)}><Lock size={15} /> Khoá</button></div>
            {r.locked && <button className="btn btn-soft btn-sm mt-2 w-full" disabled={busy} onClick={() => void save('')}><LockOpen size={15} /> Bỏ mật khẩu</button>}
            <p className="mt-1.5 text-xs text-muted">Đổi mật khẩu thì ai đang trong phòng (trừ bạn) phải nhập lại.</p>
          </div>
          {!!st.banned?.length && <div><b className="text-sm text-[#f7d36b]">Danh sách đen</b>
            <ul className="mt-1.5 space-y-1">{st.banned.map((b) => <li key={b.uid} className="flex items-center justify-between rounded-lg bg-[#0003] px-2.5 py-1.5 text-sm">{b.name}<button className="text-xs font-bold text-[#f3c96a]" onClick={() => void act('room_mod', { p_target: b.uid, p_action: 'unban' }).catch(err)}>Bỏ chặn</button></li>)}</ul></div>}
        </>}
        <button className="btn btn-soft w-full" onClick={() => { useRoomSession.getState().leave(); go('home') }}><LogOut size={16} /> Thoát phòng</button>
      </div>
    </Modal>
  )
}

/** Theo dõi phòng: phòng đã theo dõi hiện trong danh sách phòng ở trang chủ. */
function FollowButton({ room }: { room: string }) {
  const [f, setF] = useState<{ following: boolean; followers: number } | null>(null), [busy, setBusy] = useState(false)
  useEffect(() => { rpc<{ following: boolean; followers: number }>('room_follow_get', { p_room: room }).then(setF).catch(() => setF(null)) }, [room])
  if (!f) return null
  const toggle = async () => {
    setBusy(true)
    try { const r = await rpc<{ following: boolean; followers: number }>('room_follow', { p_room: room, p_on: !f.following }); setF(r); toast(r.following ? 'Đã theo dõi phòng. Phòng sẽ hiện ở trang chủ của bạn.' : 'Đã bỏ theo dõi phòng.', 'good') }
    catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }
  return (
    <button disabled={busy} onClick={() => void toggle()} aria-pressed={f.following}
      className={`shrink-0 rounded-full px-2 py-px text-[11px] font-extrabold ${f.following ? 'bg-[#0005] text-[#f3c96a] shadow-[inset_0_0_0_1px_#b8862f]' : 'bg-[linear-gradient(#fff2b8,#e0a42c)] text-[#5a0a12]'}`}>
      {f.following ? '✓ Đang theo dõi' : '+ Theo dõi'}{f.followers > 0 ? ` · ${f.followers}` : ''}
    </button>
  )
}
