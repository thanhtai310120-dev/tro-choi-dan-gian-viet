/** Vua Tiếng Việt: xếp các chữ cái bị xáo trộn thành từ có nghĩa. 60 giây mỗi lượt, mỗi câu đúng +1.000 xu (tối đa 20 câu thưởng mỗi ngày). */
import { useEffect, useMemo, useState } from 'react'
import { RotateCcw, SkipForward } from 'lucide-react'
import { Page } from '../../components/ui'
import { sfx } from '../../audio/sfx'
import { useWallet } from '../wallet'
import { WalletBadge } from '../ui/Pages'
import { dailyCounter, shuffle, store, today, vn } from '../solo/daily'
import { WORDS } from './data'

const TIME = 60, REWARD = 1000, DAILY = 20, paid = dailyCounter('vtv-paid'), best = store('vtv-best', { score: 0 })

export function VuaTiengViet() {
  const [phase, setPhase] = useState<'idle' | 'play' | 'end'>('idle'), [order, setOrder] = useState<number[]>([]), [k, setK] = useState(0)
  const [score, setScore] = useState(0), [streak, setStreak] = useState(0), [end, setEnd] = useState(0), [now, setNow] = useState(Date.now())
  const [slots, setSlots] = useState<(number | null)[]>([]), [flash, setFlash] = useState<'ok' | 'bad' | null>(null), [record, setRecord] = useState(best.read().score), [earned, setEarned] = useState(0)
  const [word, hint] = WORDS[order[k] ?? 0], letters = useMemo(() => word.replace(/ /g, '').split(''), [word])
  const tiles = useMemo(() => { let t = shuffle(letters); for (let n = 0; n < 5 && t.join('') === letters.join(''); n++) t = shuffle(letters); return t }, [letters])
  const sizes = word.split(' ').map((w) => w.length)
  useEffect(() => { setSlots(letters.map(() => null)) }, [letters])
  useEffect(() => { if (phase !== 'play') return; const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t) }, [phase])
  const left = Math.max(0, Math.ceil((end - now) / 1000))
  useEffect(() => {
    if (phase === 'play' && left === 0) { setPhase('end'); if (score > record) { best.write({ score }); setRecord(score) } }
  }, [left, phase, score, record])

  const start = () => { setOrder(shuffle(WORDS.map((_, i) => i))); setK(0); setScore(0); setStreak(0); setEarned(0); setEnd(Date.now() + TIME * 1000); setNow(Date.now()); setPhase('play') }
  const put = (t: number) => {
    if (slots.includes(t) || flash) return
    const i = slots.indexOf(null); if (i < 0) return
    sfx.tap(); const nx = slots.slice(); nx[i] = t; setSlots(nx)
    if (!nx.includes(null)) {
      if (nx.map((x) => tiles[x!]).join('') === letters.join('')) {
        setFlash('ok'); sfx.win(); setScore((s) => s + 1); setStreak((s) => s + 1)
        if (paid.used() < DAILY) { const n = paid.add(); useWallet.getState().settle(`vtv:${today()}:${n}`, REWARD); setEarned((e) => e + REWARD) }
        setTimeout(() => { setFlash(null); setK((x) => x + 1) }, 650)
      } else { setFlash('bad'); sfx.error(); setStreak(0); setTimeout(() => { setFlash(null); setSlots(letters.map(() => null)) }, 600) }
    }
  }
  const take = (i: number) => { if (flash || slots[i] === null) return; const nx = slots.slice(); nx[i] = null; setSlots(nx) }

  let pos = 0
  return (
    <Page title="Vua Tiếng Việt">
      <div className="mb-3 flex items-center justify-between text-sm"><span>Kỷ lục: <b className="text-[#f7d36b]">{record} câu</b> · thưởng hôm nay {paid.used()}/{DAILY}</span><WalletBadge /></div>
      {phase === 'idle' && (
        <section className="panel space-y-3 p-5 text-center">
          <p className="text-5xl">👑</p>
          <p className="font-slab text-xl font-black text-[#f7d36b]">Xếp chữ thành từ có nghĩa</p>
          <p className="text-sm text-muted">Có {TIME} giây để xếp được càng nhiều từ càng tốt. Chạm vào chữ cái để đưa vào ô, chạm vào ô để gỡ ra. Mỗi từ đúng +{vn(REWARD)} xu, tối đa {DAILY} từ được thưởng mỗi ngày.</p>
          <button className="btn btn-gold w-full" onClick={start}>Bắt đầu</button>
        </section>)}
      {phase === 'play' && <>
        <div className="panel flex items-center justify-between px-4 py-2 font-extrabold"><span>Điểm: <span className="text-[#f7d36b]">{score} câu</span></span><span>{streak >= 2 ? `🔥 ${streak}` : ''}</span><span className={left <= 10 ? 'text-[#ff7a7a]' : ''}>⏱ 0:{String(left).padStart(2, '0')}</span></div>
        <p className="mt-5 text-center text-sm text-muted">Gợi ý</p>
        <p className="text-center text-lg font-bold">{hint}</p>
        <div className={`mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 ${flash === 'bad' ? 'animate-[nudge_.35s]' : ''}`}>
          {sizes.map((n, w) => <div key={w} className="flex gap-1">{Array.from({ length: n }, () => { const i = pos++, t = slots[i]
            return <button key={i} onClick={() => take(i)} className={`grid size-11 place-items-center rounded-lg text-xl font-black ${t === null || t === undefined ? 'bg-[#2a0308] shadow-[inset_0_0_0_1.5px_#b8862f88]' : flash === 'ok' ? 'bg-[#1f7a5a] text-white' : flash === 'bad' ? 'bg-[#c8102e] text-white' : 'bg-[#fff2b8] text-[#5a0a12]'}`}>{t === null || t === undefined ? '' : tiles[t]}</button> })}</div>)}
        </div>
        <div className="mx-auto mt-6 grid max-w-sm grid-cols-5 gap-2">
          {tiles.map((c, i) => <button key={`${k}-${i}`} disabled={slots.includes(i)} onClick={() => put(i)} className="grid h-12 place-items-center rounded-xl bg-[linear-gradient(#fffaf0,#f4e4c4)] text-xl font-black text-[#3a0610] shadow-[0_3px_0_#b8862f] active:translate-y-0.5 disabled:opacity-20">{c}</button>)}
        </div>
        <div className="mx-auto mt-5 flex max-w-sm gap-2">
          <button className="btn btn-soft flex-1" onClick={() => setSlots(letters.map(() => null))}><RotateCcw size={16} /> Xếp lại</button>
          <button className="btn btn-soft flex-1" onClick={() => { setStreak(0); setK((x) => x + 1) }}><SkipForward size={16} /> Bỏ qua</button>
        </div>
      </>}
      {phase === 'end' && (
        <section className="panel space-y-3 p-5 text-center">
          <p className="text-lg font-bold">Hết giờ!</p>
          <p className="font-slab text-3xl font-black text-[#f7d36b]">{score} câu đúng</p>
          <p className="text-sm">{earned ? `+${vn(earned)} xu` : paid.used() >= DAILY ? 'Hôm nay đã nhận đủ thưởng, vẫn chơi để phá kỷ lục nhé!' : ''}{score >= record && score > 0 ? ' · 🎉 Kỷ lục mới!' : ''}</p>
          <button className="btn btn-gold w-full" onClick={start}>Chơi lại</button>
        </section>)}
      <p className="mt-6 text-center text-xs text-muted">Xu chỉ để chơi vui, không đổi ra tiền.</p>
    </Page>
  )
}
