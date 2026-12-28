/**
 * Rắn Săn Mồi .io: mỗi trình duyệt tự chạy con rắn của mình rồi gửi vị trí qua kênh thời gian thực (không ghi cơ sở dữ liệu).
 * Người có mã nhỏ nhất trong sân làm chủ sân, chạy rắn máy cho đủ đông. Mồi sinh theo số nên mọi máy thấy giống nhau.
 */
import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { connect } from '../../online/backend'
import { useAccount } from '../../online/account'
import { usePrefs } from '../../store/settings'
import { go } from '../../store/ui'
import { sfx } from '../../audio/sfx'
import { useWallet } from '../wallet'
import { dailyCounter, today, vn } from '../solo/daily'
import { ARENA, botThink, COLORS, crashed, eat, FOODS, foodAt, move, radius, remains, score, spawn, type Food, type Snake } from './world'

const MAX_IN_ARENA = 12, BOTS_TARGET = 8, SEND_MS = 160, PRIZE = [3000, 2000, 1000], DAILY = 10, prizes = dailyCounter('ran-prize')
const BOT_NAMES = ['Máy Tí', 'Máy Sửu', 'Máy Dần', 'Máy Mão', 'Máy Thìn', 'Máy Tỵ', 'Máy Ngọ', 'Máy Mùi', 'Máy Thân', 'Máy Dậu']
type Wire = { id: string; n: string; c: number; x: number; y: number; a: number; l: number; bo: boolean; b: number[] }
interface Remote { s: Snake; at: number }
const pack = (s: Snake): Wire => { const b: number[] = []; for (let i = 2; i < s.body.length; i += 4) b.push(Math.round(s.body[i]), Math.round(s.body[i + 1])); return { id: s.id, n: s.name, c: s.col, x: Math.round(s.x), y: Math.round(s.y), a: +s.a.toFixed(2), l: +s.len.toFixed(1), bo: s.boost, b } }
const unpack = (w: Wire, old?: Snake): Snake => ({ id: w.id, name: w.n, col: w.c, x: w.x, y: w.y, a: w.a, target: w.a, boost: w.bo, len: w.l, body: [w.x, w.y, ...w.b], born: old?.born ?? Date.now() })

export function RanSanMoi() {
  const profile = useAccount((s) => s.profile), prefName = usePrefs((p) => p.name)
  const myName = (profile?.display_name || prefName || 'Khách').slice(0, 14)
  const cv = useRef<HTMLCanvasElement>(null)
  const [, force] = useState(0), [dead, setDead] = useState<null | { len: number; rank: number; prize: number }>(null), [net, setNet] = useState<'connecting' | 'online' | 'offline'>('connecting')
  const g = useRef({
    me: null as Snake | null, myId: Math.random().toString(36).slice(2, 10), remotes: new Map<string, Remote>(), bots: [] as Snake[],
    foods: Array.from({ length: FOODS }, (_, i) => foodAt(i, 0)) as (Food | null)[], gen: Array(FOODS).fill(0) as number[], extra: new Map<string, Food>(),
    ch: null as RealtimeChannel | null, host: true, humans: 1, lastSend: 0, bestRank: 99, aim: null as null | number, boost: false, joy: null as null | { x: number; y: number }, arena: 1,
  })

  const respawn = () => { const s = g.current; s.me = spawn(s.myId, myName, Math.floor(Math.random() * COLORS.length)); s.bestRank = 99; setDead(null) }

  // Vào sân: tìm sân còn chỗ (tối đa 12 người), theo dõi ai đang trong sân để chọn chủ sân.
  useEffect(() => {
    let stop = false
    const s = g.current
    respawn()
    const join = async (arena: number): Promise<void> => {
      const c = await connect()
      const ch = c.channel(`ran-${arena}`, { config: { broadcast: { self: false, ack: false }, presence: { key: s.myId } } })
      ch.on('broadcast', { event: 's' }, ({ payload }) => { const w = payload as Wire; s.remotes.set(w.id, { s: unpack(w, s.remotes.get(w.id)?.s), at: Date.now() }) })
      ch.on('broadcast', { event: 'bots' }, ({ payload }) => { if (s.host) return; for (const w of (payload as { l: Wire[] }).l) s.remotes.set(w.id, { s: { ...unpack(w), bot: true }, at: Date.now() }) })
      ch.on('broadcast', { event: 'eat' }, ({ payload }) => { const { i, g: gg } = payload as { i: number; g: number }; if (gg > s.gen[i]) { s.gen[i] = gg; s.foods[i] = foodAt(i, gg) } })
      ch.on('broadcast', { event: 'eatx' }, ({ payload }) => { for (const k of (payload as { k: string[] }).k) s.extra.delete(k) })
      ch.on('broadcast', { event: 'die' }, ({ payload }) => { const p = payload as { id: string; f: number[] }; s.remotes.delete(p.id); for (let i = 0; i < p.f.length; i += 2) s.extra.set(`${p.id}:${i}`, { x: p.f[i], y: p.f[i + 1], v: 2.2, c: (i / 2) % 8 }) })
      ch.on('broadcast', { event: 'gens' }, ({ payload }) => { const gl = (payload as { g: number[] }).g; gl.forEach((v, i) => { if (v > s.gen[i]) { s.gen[i] = v; s.foods[i] = foodAt(i, v) } }) })
      ch.on('presence', { event: 'sync' }, () => {
        const ids = Object.keys(ch.presenceState()).sort()
        s.humans = ids.length; const wasHost = s.host; s.host = ids[0] === s.myId
        if (s.host && !wasHost) s.bots = []
      })
      await new Promise<void>((ok, fail) => ch.subscribe((st) => { if (st === 'SUBSCRIBED') ok(); else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') fail(new Error(st)) }))
      await ch.track({ n: myName })
      await new Promise((r) => setTimeout(r, 600))
      if (Object.keys(ch.presenceState()).length > MAX_IN_ARENA && arena < 6) { await ch.unsubscribe(); return join(arena + 1) }
      if (stop) { void ch.unsubscribe(); return }
      s.ch = ch; s.arena = arena; setNet('online')
    }
    join(1).catch(() => { if (!stop) { s.host = true; setNet('offline') } })
    return () => { stop = true; void s.ch?.unsubscribe(); s.ch = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Vòng lặp chính.
  useEffect(() => {
    let raf = 0, frame = 0
    const s = g.current
    const loop = () => {
      frame++
      const now = Date.now(), me = s.me
      // Bỏ rắn người khác đã mất tín hiệu.
      for (const [k, r] of s.remotes) if (now - r.at > 3000) s.remotes.delete(k)
      const others = [...s.remotes.values()].map((r) => r.s), all = [...others, ...s.bots, ...(me && !me.dead ? [me] : [])]
      // Chủ sân chạy rắn máy.
      if (s.host) {
        const want = Math.max(0, BOTS_TARGET - s.humans)
        while (s.bots.length < want) s.bots.push(spawn(`bot-${s.myId}-${frame}-${s.bots.length}`, BOT_NAMES[s.bots.length % BOT_NAMES.length], Math.floor(Math.random() * COLORS.length), Math.random, true))
        if (s.bots.length > want) s.bots.length = want
        const pool = [...s.foods.filter(Boolean), ...s.extra.values()] as Food[]
        for (const b of s.bots) { if (frame % 8 === 0) botThink(b, pool, all); move(b); eatAll(b) }
        for (const b of s.bots) if (crashed(b, all)) die(b)
        s.bots = s.bots.filter((b) => !b.dead)
      }
      if (me && !me.dead) {
        if (s.aim !== null) me.target = s.aim
        me.boost = s.boost; move(me); eatAll(me)
        if (crashed(me, all)) {
          die(me); sfx.error()
          const rank = rankOf(me, all), r = Math.min(rank, s.bestRank), alive = (now - me.born) / 1000
          let prize = 0
          if (r <= 3 && alive >= 60 && me.len >= 60 && prizes.used() < DAILY) { prize = PRIZE[r - 1]; const n = prizes.add(); useWallet.getState().settle(`ran:${today()}:${n}`, prize) }
          setDead({ len: score(me), rank: r, prize })
        } else if (frame % 30 === 0) s.bestRank = Math.min(s.bestRank, rankOf(me, all))
      }
      // Gửi vị trí 6 lần mỗi giây.
      if (s.ch && now - s.lastSend > SEND_MS) {
        s.lastSend = now
        if (me && !me.dead) void s.ch.send({ type: 'broadcast', event: 's', payload: pack(me) })
        if (s.host && s.bots.length) void s.ch.send({ type: 'broadcast', event: 'bots', payload: { l: s.bots.map(pack) } })
        if (s.host && frame % 300 === 0) void s.ch.send({ type: 'broadcast', event: 'gens', payload: { g: s.gen } })
      }
      // Rắn người khác: đoán trước vị trí đầu giữa hai lần nhận tin.
      for (const r of s.remotes.values()) { const sp = r.s.boost ? 5.2 : 2.7; r.s.x += Math.cos(r.s.a) * sp; r.s.y += Math.sin(r.s.a) * sp }
      if (frame % 15 === 0) force((x) => x + 1)
      draw(all)
      raf = requestAnimationFrame(loop)
    }
    const eatAll = (sn: Snake) => {
      const got = eat(sn, s.foods)
      for (const i of got) { s.gen[i]++; s.foods[i] = foodAt(i, s.gen[i]); void s.ch?.send({ type: 'broadcast', event: 'eat', payload: { i, g: s.gen[i] } }) }
      const r2 = (radius(sn) + 10) ** 2, gone: string[] = []
      for (const [k, f] of s.extra) if ((f.x - sn.x) ** 2 + (f.y - sn.y) ** 2 < r2) { sn.len += f.v; gone.push(k) }
      if (gone.length) { gone.forEach((k) => s.extra.delete(k)); void s.ch?.send({ type: 'broadcast', event: 'eatx', payload: { k: gone } }) }
      if (sn === s.me && (got.length || gone.length) && frame % 4 === 0) sfx.tap()
    }
    const die = (sn: Snake) => {
      sn.dead = true
      const f = remains(sn), flat: number[] = []
      f.forEach((q, i) => { s.extra.set(`${sn.id}:${i * 2}`, q); flat.push(Math.round(q.x), Math.round(q.y)) })
      void s.ch?.send({ type: 'broadcast', event: 'die', payload: { id: sn.id, f: flat } })
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const rankOf = (me: Snake, all: Snake[]) => 1 + all.filter((o) => o.id !== me.id && !o.dead && o.len > me.len).length

  function draw(all: Snake[]) {
    const c = cv.current, s = g.current; if (!c) return
    const dpr = Math.min(2, devicePixelRatio || 1), cw = c.clientWidth, ch = c.clientHeight
    if (c.width !== Math.round(cw * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr) }
    const x = c.getContext('2d')!, me = s.me
    const cam = me ?? { x: ARENA / 2, y: ARENA / 2, len: 30 } as Snake
    const zoom = Math.max(0.55, 1 - (cam.len - 24) / 900) * Math.min(cw, ch) / 420 * dpr
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0b0f1e'; x.fillRect(0, 0, c.width, c.height)
    x.setTransform(zoom, 0, 0, zoom, c.width / 2 - cam.x * zoom, c.height / 2 - cam.y * zoom)
    x.fillStyle = '#141a2e'; x.fillRect(0, 0, ARENA, ARENA)
    x.strokeStyle = '#ffffff0d'; x.lineWidth = 1
    const vw = cw * dpr / zoom / 2 + 40, vh = ch * dpr / zoom / 2 + 40, x0 = cam.x - vw, x1 = cam.x + vw, y0 = cam.y - vh, y1 = cam.y + vh
    for (let gx = Math.floor(x0 / 60) * 60; gx < x1; gx += 60) { x.beginPath(); x.moveTo(gx, y0); x.lineTo(gx, y1); x.stroke() }
    for (let gy = Math.floor(y0 / 60) * 60; gy < y1; gy += 60) { x.beginPath(); x.moveTo(x0, gy); x.lineTo(x1, gy); x.stroke() }
    x.strokeStyle = '#ff4d5e'; x.lineWidth = 6; x.strokeRect(0, 0, ARENA, ARENA)
    const dot = (f: Food, big: boolean) => { if (f.x < x0 || f.x > x1 || f.y < y0 || f.y > y1) return; x.fillStyle = COLORS[f.c % COLORS.length]; x.beginPath(); x.arc(f.x, f.y, big ? 7 : 4.5, 0, 7); x.fill() }
    for (const f of s.foods) if (f) dot(f, false)
    for (const f of s.extra.values()) dot(f, true)
    for (const sn of all) {
      if (sn.dead) continue
      const r = radius(sn), col = COLORS[sn.col % COLORS.length]
      x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = col; x.lineWidth = r * 2
      x.beginPath(); x.moveTo(sn.x, sn.y); for (let i = 2; i < sn.body.length; i += 2) x.lineTo(sn.body[i], sn.body[i + 1]); x.stroke()
      x.strokeStyle = '#ffffff40'; x.lineWidth = r * 0.7; x.setLineDash([2, r * 1.6]); x.stroke(); x.setLineDash([])
      if (sn.boost) { x.shadowColor = col; x.shadowBlur = 18 }
      x.fillStyle = col; x.beginPath(); x.arc(sn.x, sn.y, r * 1.1, 0, 7); x.fill(); x.shadowBlur = 0
      for (const side of [-1, 1]) { const ex = sn.x + Math.cos(sn.a) * r * 0.4 + Math.cos(sn.a + Math.PI / 2) * side * r * 0.5, ey = sn.y + Math.sin(sn.a) * r * 0.4 + Math.sin(sn.a + Math.PI / 2) * side * r * 0.5
        x.fillStyle = '#fff'; x.beginPath(); x.arc(ex, ey, r * 0.38, 0, 7); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc(ex + Math.cos(sn.a) * r * 0.14, ey + Math.sin(sn.a) * r * 0.14, r * 0.2, 0, 7); x.fill() }
      x.fillStyle = '#fff'; x.font = `800 ${13 / (zoom / dpr) ** 0.5}px sans-serif`; x.textAlign = 'center'; x.fillText(sn.id === s.myId ? 'Bạn' : sn.name, sn.x, sn.y - r - 10)
    }
  }

  // Điều khiển: chuột chỉ hướng (giữ chuột để tăng tốc), cảm ứng dùng cần điều khiển và nút tăng tốc.
  const onMove = (e: React.PointerEvent) => {
    const s = g.current
    if (e.pointerType === 'mouse') { const r = cv.current!.getBoundingClientRect(); s.aim = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); return }
    if (s.joy) s.aim = Math.atan2(e.clientY - s.joy.y, e.clientX - s.joy.x)
  }
  useEffect(() => {
    const k = (on: boolean) => (e: KeyboardEvent) => { if (e.code === 'Space') { g.current.boost = on; e.preventDefault() } }
    const d = k(true), u = k(false); addEventListener('keydown', d); addEventListener('keyup', u)
    return () => { removeEventListener('keydown', d); removeEventListener('keyup', u) }
  }, [])

  const s = g.current, me = s.me, all = [...[...s.remotes.values()].map((r) => r.s), ...s.bots, ...(me && !me.dead ? [me] : [])].filter((x) => !x.dead)
  const top = all.sort((a, b) => b.len - a.len).slice(0, 5), myRank = me && !me.dead ? rankOf(me, all) : null
  return (
    <div className="fixed inset-0 z-40 touch-none select-none overflow-hidden bg-[#0b0f1e] text-white">
      <canvas ref={cv} className="absolute inset-0 size-full" aria-label="Sân rắn săn mồi"
        onPointerMove={onMove}
        onPointerDown={(e) => { if (e.pointerType === 'mouse') { g.current.boost = true; onMove(e) } else { (e.target as Element).setPointerCapture?.(e.pointerId); g.current.joy = { x: e.clientX, y: e.clientY } } }}
        onPointerUp={(e) => { if (e.pointerType === 'mouse') g.current.boost = false; else g.current.joy = null }} />
      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start gap-2">
        <button className="pointer-events-auto grid size-10 place-items-center rounded-full bg-black/60 text-xl font-black text-[#ffd23a]" onClick={() => go('home')} aria-label="Quay lại">‹</button>
        <span className="rounded-full bg-black/60 px-3 py-1.5 text-sm font-extrabold">{me && !me.dead ? `Dài ${score(me)} · Hạng ${myRank}/${all.length}` : 'Đã bị hạ'}</span>
        <span className="flex-1" />
        <div className="w-40 rounded-xl bg-black/60 px-2.5 py-1.5 text-xs leading-relaxed">
          <b className="text-[#ffd23a]">Bảng xếp hạng</b>
          {top.map((t, i) => <div key={t.id} className={t.id === s.myId ? 'font-extrabold text-[#ffd23a]' : ''}>{i + 1}. {t.id === s.myId ? 'Bạn' : t.name} · {score(t)}</div>)}
        </div>
      </div>
      <p className="pointer-events-none absolute left-3 top-16 rounded-lg bg-black/50 px-2 py-0.5 text-[11px]">{net === 'online' ? `Sân ${s.arena} · ${s.humans} người` : net === 'offline' ? 'Chơi với máy (chưa nối được mạng)' : 'Đang vào sân…'}</p>
      <button className="absolute bottom-24 left-4 grid size-[72px] place-items-center rounded-full bg-[#ff4d5ecc] text-2xl font-black shadow-[0_0_18px_#ff4d5e]" aria-label="Tăng tốc"
        onPointerDown={(e) => { e.stopPropagation(); g.current.boost = true }} onPointerUp={() => { g.current.boost = false }} onPointerLeave={() => { g.current.boost = false }}>⚡<span className="absolute bottom-3 text-[9px]">TĂNG TỐC</span></button>
      <p className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl bg-black/50 px-3 py-1.5 text-center text-[11px] text-[#d8e0ff]">Điện thoại: chạm giữ rồi kéo để lái · Máy tính: rê chuột để lái, giữ chuột hoặc phím cách để tăng tốc · Sống trên 60 giây và lọt top 3 thì có thưởng xu</p>
      {dead && (
        <div className="absolute inset-0 grid place-items-center bg-black/60">
          <div className="w-72 rounded-2xl bg-[#141a2e] p-5 text-center shadow-[inset_0_0_0_2px_#3a5ad0]">
            <p className="text-2xl font-black">Bạn đã bị hạ!</p>
            <p className="mt-1 text-[#c8d4ff]">Dài {dead.len} · hạng cao nhất {dead.rank}</p>
            {dead.prize > 0 ? <p className="mt-1 font-extrabold text-[#ffd23a]">🏆 Lọt top {dead.rank}: +{vn(dead.prize)} xu</p> : <p className="mt-1 text-xs text-[#8a9ac0]">Sống trên 60 giây, dài từ 60 và lọt top 3 để nhận xu ({prizes.used()}/{DAILY} lần hôm nay)</p>}
            <button className="btn btn-gold mt-4 w-full" onClick={respawn}>Chơi tiếp</button>
          </div>
        </div>)}
    </div>
  )
}
