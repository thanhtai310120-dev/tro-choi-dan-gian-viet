/** Karaoke chấm điểm: thu giọng qua micro, so cao độ từng nốt (không tính quãng tám nên nam nữ đều hát được). Giọng không được ghi lại hay gửi đi đâu. */
import { useEffect, useRef, useState } from 'react'
import { Mic } from 'lucide-react'
import { Page, Toggle } from '../../components/ui'
import { sfx } from '../../audio/sfx'
import { useWallet } from '../wallet'
import { WalletBadge } from '../ui/Pages'
import { store, today, vn } from '../solo/daily'
import { detectPitch, hzToMidi, midiToHz, pcDist } from './pitch'
import { SONGS, type Song } from './songs'

const REWARD = 5000, FREE_SEC = 30, bests = store('kara-best', {} as Record<string, number>), paidToday = store('kara-paid', { day: '', ids: [] as string[] })
type Phase = 'list' | 'sing' | 'result'
interface Live { t: number; total: number; cur: number; good: number; voiced: number; frames: number; trail: { t: number; m: number | null }[]; level: number }

export function Karaoke() {
  const [phase, setPhase] = useState<Phase>('list'), [song, setSong] = useState<Song | null>(null), [guide, setGuide] = useState(true)
  const [err, setErr] = useState(''), [res, setRes] = useState<{ score: number; acc: number; cov: number; paid: boolean } | null>(null), [, force] = useState(0)
  const cv = useRef<HTMLCanvasElement>(null), live = useRef<Live | null>(null), stopRef = useRef<() => void>(() => {})
  useEffect(() => () => stopRef.current(), [])

  const begin = async (s: Song | null) => {
    setErr(''); setSong(s)
    let stream: MediaStream
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } }) }
    catch { setErr('Chưa dùng được micro. Hãy cho phép trình duyệt dùng micro rồi thử lại.'); return }
    const ctx = new AudioContext(), src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(); an.fftSize = 4096; src.connect(an)
    const beat = s ? 60 / s.bpm : 0, t0 = ctx.currentTime + (s ? 4 * beat : 1.2)
    const starts: number[] = []; let acc = 0
    if (s) for (const [, b] of s.notes) { starts.push(acc); acc += b * beat }
    const total = s ? acc : FREE_SEC
    // Nhịp đếm vào và nhạc dẫn.
    const tone = (f: number, at: number, dur: number, vol: number, type: OscillatorType = 'triangle') => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.02); g.gain.setValueAtTime(vol, at + Math.max(0.03, dur - 0.06)); g.gain.linearRampToValueAtTime(0, at + dur)
      o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + dur + 0.05)
    }
    if (s) { for (let k = 0; k < 4; k++) tone(k === 3 ? 1320 : 880, ctx.currentTime + k * beat, 0.06, 0.15, 'square')
      if (guide) s.notes.forEach(([m, b], i) => tone(midiToHz(m), t0 + starts[i], b * beat * 0.95, 0.07)) }
    live.current = { t: -1, total, cur: -1, good: 0, voiced: 0, frames: 0, trail: [], level: 0 }
    setPhase('sing')
    const buf = new Float32Array(an.fftSize)
    let raf = 0, done = false, fr = 0
    const stop = () => { if (done) return; done = true; cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); void ctx.close() }
    stopRef.current = stop
    const loop = () => {
      const L = live.current!; L.t = ctx.currentTime - t0
      an.getFloatTimeDomainData(buf)
      let rms = 0; for (let i = 0; i < buf.length; i += 4) rms += buf[i] * buf[i]; L.level = Math.min(1, Math.sqrt(rms / (buf.length / 4)) * 8)
      const hz = detectPitch(buf, ctx.sampleRate), m = hz ? hzToMidi(hz) : null
      if (L.t >= 0 && L.t <= total) {
        if (s) {
          let i = starts.length - 1; while (i > 0 && starts[i] > L.t) i--
          L.cur = i
          const inside = L.t - starts[i] < s.notes[i][1] * beat * 0.9
          if (inside) { L.frames++; if (m !== null) { L.voiced++; if (pcDist(m, s.notes[i][0]) <= 1) L.good++ } }
        } else { L.frames++; if (m !== null) { L.voiced++; if (Math.abs(m - Math.round(m)) < 0.35) L.good++ } }
        L.trail.push({ t: L.t, m }); if (L.trail.length > 600) L.trail.shift()
      }
      draw(s, starts, beat)
      if (L.t > total + 0.6) { stop(); finish(s); return }
      if (++fr % 3 === 0) force((x) => x + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
  }
  const finish = (s: Song | null) => {
    const L = live.current!, acc = L.voiced ? L.good / L.voiced : 0, cov = L.frames ? L.voiced / L.frames : 0
    const score = Math.round(Math.min(100, s ? 60 * acc + 40 * Math.min(1, cov / 0.75) : 70 * acc + 30 * Math.min(1, cov / 0.6)))
    const id = s?.id ?? 'tudo', b = bests.read(); if (score > (b[id] ?? 0)) bests.write({ ...b, [id]: score })
    const p = paidToday.read(), ids = p.day === today() ? p.ids : []
    const paid = score >= 90 && !ids.includes(id)
    if (paid) { useWallet.getState().settle(`kara:${today()}:${id}`, REWARD); paidToday.write({ day: today(), ids: [...ids, id] }) }
    if (score >= 80) sfx.win()
    setRes({ score, acc: Math.round(acc * 100), cov: Math.round(Math.min(1, cov) * 100), paid }); setPhase('result')
  }

  function draw(s: Song | null, starts: number[], beat: number) {
    const c = cv.current, L = live.current; if (!c || !L) return
    const dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr) }
    const x = c.getContext('2d')!; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h)
    const PX = w / 5, nowX = w * 0.3, X = (t: number) => nowX + (t - L.t) * PX
    const ms = s ? s.notes.map((n) => n[0]) : [48, 72], lo = Math.min(...ms) - 2, hi = Math.max(...ms) + 2
    const Y = (m: number) => h - 10 - ((m - lo) / (hi - lo)) * (h - 20)
    x.strokeStyle = '#ffffff10'; for (let m = Math.ceil(lo); m <= hi; m++) { x.beginPath(); x.moveTo(0, Y(m)); x.lineTo(w, Y(m)); x.stroke() }
    if (s) s.notes.forEach(([m, b], i) => {
      const x0 = X(starts[i]), x1 = X(starts[i] + b * beat * 0.92); if (x1 < 0 || x0 > w) return
      x.fillStyle = starts[i] + b * beat < L.t ? '#7ee2a8' : '#ffffff44'; x.beginPath(); x.roundRect(x0, Y(m) - 5, x1 - x0, 10, 5); x.fill()
    })
    // Vệt giọng hát: dời quãng tám về gần nốt đang hát cho dễ nhìn.
    x.fillStyle = '#f7d36b'
    for (const p of L.trail) {
      if (p.m === null || p.t < L.t - 1.6) continue
      let m = p.m; const ref = s ? s.notes[Math.max(0, L.cur)][0] : 60; while (m - ref > 6) m -= 12; while (ref - m > 6) m += 12
      x.beginPath(); x.arc(X(p.t), Y(m), 3, 0, 7); x.fill()
    }
    x.strokeStyle = '#f7d36b'; x.lineWidth = 2; x.beginPath(); x.moveTo(nowX, 0); x.lineTo(nowX, h); x.stroke()
  }

  const L = live.current
  const lines = (s: Song) => { const out: { from: number; to: number }[] = []; let a = 0; s.notes.forEach(([, , w], i) => { if (/[,.!]$/.test(w) || w === '' || i === s.notes.length - 1) { out.push({ from: a, to: i }); a = i + 1 } }); return out.filter((l) => s.notes.slice(l.from, l.to + 1).some((n) => n[2])) }
  const curLine = song && L ? lines(song).findIndex((l) => L.cur <= l.to) : -1
  const best = bests.read()

  return (
    <Page title="Karaoke">
      <div className="mb-3 flex items-center justify-between text-sm"><span>Trên 90 điểm +{vn(REWARD)} xu (mỗi bài 1 lần/ngày)</span><WalletBadge /></div>
      {phase === 'list' && <>
        <div className="panel mb-3 flex items-center justify-between px-4 py-2"><span className="text-sm">Nhạc dẫn (nên đeo tai nghe)</span><Toggle on={guide} onChange={setGuide} label="Nhạc dẫn" /></div>
        <div className="space-y-2">
          {SONGS.map((s) => <button key={s.id} className="panel flex w-full items-center gap-3 p-3 text-left" onClick={() => void begin(s)}>
            <span className="grid size-11 place-items-center rounded-full bg-[#f7d36b] text-xl">🎵</span>
            <span className="flex-1"><b>{s.title}</b><span className="block text-xs text-muted">{s.note}</span></span>
            <span className="text-sm text-[#f7d36b]">{best[s.id] ? `Kỷ lục ${best[s.id]}` : 'Hát'}</span></button>)}
          <button className="panel flex w-full items-center gap-3 p-3 text-left" onClick={() => void begin(null)}>
            <span className="grid size-11 place-items-center rounded-full bg-[#7ee2a8] text-xl">🎤</span>
            <span className="flex-1"><b>Hát tự do {FREE_SEC} giây</b><span className="block text-xs text-muted">Hát bài nào cũng được, máy chấm độ chuẩn nốt và độ đều giọng</span></span>
            <span className="text-sm text-[#f7d36b]">{best.tudo ? `Kỷ lục ${best.tudo}` : 'Hát'}</span></button>
        </div>
        {err && <p className="mt-3 text-center text-sm font-semibold text-[#ffb0b0]">{err}</p>}
        <p className="mt-4 text-center text-xs text-muted">Giọng hát chỉ được xử lý ngay trên máy bạn để chấm điểm, không ghi âm, không gửi đi đâu.</p>
      </>}
      {phase === 'sing' && L && <>
        <div className="panel text-center"><p className="text-xs text-muted">{song ? 'Đang hát' : 'Hát tự do'}</p><b className="text-lg">{song?.title ?? `Còn ${Math.max(0, Math.ceil(FREE_SEC - L.t))} giây`}</b></div>
        <canvas ref={cv} className="mt-3 h-40 w-full rounded-2xl bg-[#1a0306] shadow-[inset_0_0_0_1.5px_#b8862f88]" aria-label="Thanh cao độ" />
        {L.t < 0 && <p className="mt-3 text-center font-slab text-4xl font-black text-[#f7d36b]">{Math.ceil(-L.t)}</p>}
        {song && curLine >= 0 && <div className="mt-4 text-center">
          {[curLine, curLine + 1].map((li, k) => { const l = lines(song)[li]; if (!l) return null
            return <p key={li} className={k ? 'mt-1 text-muted' : 'text-2xl font-extrabold'}>{song.notes.slice(l.from, l.to + 1).map(([, , w], j) => <span key={j} className={!k && l.from + j <= L.cur ? 'text-[#7ee2a8]' : ''}>{w ? `${w} ` : ''}</span>)}</p> })}
        </div>}
        <div className="mx-auto mt-5 flex max-w-xs items-center gap-2"><Mic size={18} className="text-[#f7d36b]" /><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1a0306]"><div className="h-full bg-[#7ee2a8]" style={{ width: `${L.level * 100}%` }} /></div></div>
        <button className="btn btn-soft mx-auto mt-5 block" onClick={() => { stopRef.current(); setPhase('list') }}>Dừng</button>
      </>}
      {phase === 'result' && res && (
        <section className="panel space-y-3 p-5 text-center">
          <p className="text-muted">{song?.title ?? 'Hát tự do'}</p>
          <div className="mx-auto grid size-36 place-items-center rounded-full shadow-[0_0_0_3px_#b8862f]" style={{ background: `conic-gradient(#7ee2a8 0 ${res.score}%, #2a0308 0)` }}>
            <div className="grid size-[120px] place-items-center rounded-full bg-[#3a0610]"><div><b className="text-5xl">{res.score}</b><p className="text-xs text-muted">điểm</p></div></div></div>
          <p className="font-extrabold text-[#f7d36b]">Đúng cao độ {res.acc}% · Hát đủ {res.cov}%</p>
          <p>{res.paid ? `🎉 Trên 90 điểm: +${vn(REWARD)} xu!` : res.score >= 90 ? 'Hôm nay bài này đã nhận thưởng rồi.' : res.score >= 70 ? 'Hát hay lắm! Cố lên 90 điểm để nhận thưởng.' : 'Thử lại nhé, hát to rõ và theo nhạc dẫn.'}</p>
          <div className="flex gap-2"><button className="btn btn-soft flex-1" onClick={() => setPhase('list')}>Chọn bài khác</button><button className="btn btn-gold flex-1" onClick={() => void begin(song)}>Hát lại</button></div>
        </section>)}
    </Page>
  )
}
