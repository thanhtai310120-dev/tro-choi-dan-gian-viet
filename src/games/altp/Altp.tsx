/** Ai Là Triệu Phú: 15 câu, 3 quyền trợ giúp, mốc an toàn câu 5 và 10. Mỗi ngày 3 lượt, xu chỉ để chơi vui. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Page } from '../../components/ui'
import { sfx } from '../../audio/sfx'
import { useWallet } from '../wallet'
import { WalletBadge } from '../ui/Pages'
import { dailyCounter, shuffle, today, vn } from '../solo/daily'
import { EASY, HARD, LADDER, MEDIUM, SAFE, type Q } from './data'

const RUNS = 3, SEC = 30, runs = dailyCounter('altp-runs')
const KEYS = ['A', 'B', 'C', 'D']
interface Round { q: string; opts: string[]; ok: number }
const make = (q: Q): Round => { const opts = shuffle(q.slice(1) as string[]); return { q: q[0], opts, ok: opts.indexOf(q[1]) } }
const safeAt = (lv: number) => { let v = 0; for (const s of SAFE) if (lv > s) v = LADDER[s]; return v }

type Phase = 'idle' | 'ask' | 'lock' | 'right' | 'wrong' | 'end'

export function AiLaTrieuPhu() {
  const [phase, setPhase] = useState<Phase>('idle'), [lv, setLv] = useState(0), [set, setSet] = useState<Round[]>([])
  const [pick, setPick] = useState<number | null>(null), [gone, setGone] = useState<number[]>([]), [aud, setAud] = useState<number[] | null>(null), [call, setCall] = useState<string | null>(null)
  const [used, setUsed] = useState({ half: false, aud: false, call: false }), [won, setWon] = useState(0), [run, setRun] = useState(0), [left, setLeft] = useState(runs.used())
  const [now, setNow] = useState(Date.now()), due = useRef(0)
  const r = set[lv]

  useEffect(() => { if (phase !== 'ask') return; const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t) }, [phase])
  const sec = Math.max(0, Math.ceil((due.current - now) / 1000))
  useEffect(() => { if (phase === 'ask' && sec === 0 && due.current) finish(safeAt(lv), 'Hết giờ!') }, [sec, phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    if (runs.used() >= RUNS) return
    const n = runs.add(); setLeft(n); setRun(n)
    setSet([...shuffle(EASY).slice(0, 5), ...shuffle(MEDIUM).slice(0, 5), ...shuffle(HARD).slice(0, 5)].map(make))
    setLv(0); setUsed({ half: false, aud: false, call: false }); setWon(0); next(0)
  }
  const next = (l: number) => { setLv(l); setPick(null); setGone([]); setAud(null); setCall(null); due.current = Date.now() + SEC * 1000; setNow(Date.now()); setPhase('ask') }
  const [msg, setMsg] = useState('')
  const finish = (amount: number, why: string) => {
    setWon(amount); setMsg(why); setPhase('end')
    if (amount > 0) useWallet.getState().settle(`altp:${today()}:${run}`, amount)
  }
  const answer = (i: number) => {
    if (phase !== 'ask' || gone.includes(i)) return
    setPick(i); setPhase('lock'); sfx.tap()
    setTimeout(() => {
      if (i === r.ok) {
        setPhase('right'); sfx.win()
        setTimeout(() => (lv === 14 ? finish(LADDER[14], '🏆 Bạn đã trả lời đúng cả 15 câu!') : next(lv + 1)), 1400)
      } else { setPhase('wrong'); sfx.error(); setTimeout(() => finish(safeAt(lv), 'Sai mất rồi!'), 1800) }
    }, 1500)
  }
  const half = () => { if (used.half || phase !== 'ask') return; const wrong = shuffle([0, 1, 2, 3].filter((i) => i !== r.ok)).slice(0, 2); setGone(wrong); setUsed({ ...used, half: true }) }
  const audience = () => {
    if (used.aud || phase !== 'ask') return
    const sure = lv < 5 ? 0.75 : lv < 10 ? 0.55 : 0.4, live = [0, 1, 2, 3].filter((i) => !gone.includes(i))
    const right = Math.random() < (lv < 5 ? 0.95 : lv < 10 ? 0.85 : 0.7), top = right ? r.ok : live.filter((i) => i !== r.ok)[Math.floor(Math.random() * (live.length - 1))]
    const w = [0, 1, 2, 3].map((i) => (!live.includes(i) ? 0 : i === top ? sure * 100 : Math.random() * 30 + 5))
    const sum = w.reduce((a, b) => a + b, 0); setAud(w.map((x) => Math.round((x / sum) * 100))); setUsed({ ...used, aud: true })
  }
  const phone = () => {
    if (used.call || phase !== 'ask') return
    const live = [0, 1, 2, 3].filter((i) => !gone.includes(i)), ok = Math.random() < (lv < 5 ? 0.92 : lv < 10 ? 0.78 : 0.6)
    const g = ok ? r.ok : live.filter((i) => i !== r.ok)[Math.floor(Math.random() * (live.length - 1))]
    setCall(`📞 Người thân: “Mình nghĩ là ${KEYS[g]}: ${r.opts[g]}${lv >= 10 ? ', nhưng không chắc lắm đâu' : ''}.”`); setUsed({ ...used, call: true })
  }
  const stop = () => { if (phase === 'ask') finish(lv ? LADDER[lv - 1] : 0, 'Bạn đã dừng cuộc chơi.') }

  const ladder = useMemo(() => LADDER.map((v, i) => ({ v, i })).reverse(), [])
  const optBg = (i: number) => {
    if (gone.includes(i)) return 'opacity-25'
    if ((phase === 'right' || phase === 'wrong') && i === r.ok) return 'bg-[#1f9a5a] text-white'
    if (phase === 'wrong' && i === pick) return 'bg-[#c8102e] text-white'
    if (pick === i) return 'bg-[#e8a92c] text-[#2a0308]'
    return 'bg-[#0c1a4a]'
  }

  return (
    <div className="min-h-dvh bg-[radial-gradient(100%_60%_at_50%_0,#1e3a9a,#0a1340_60%,#04071a)]">
      <Page title="Ai Là Triệu Phú">
        <div className="mb-3 flex items-center justify-between text-sm"><span className="font-semibold">Còn <b className="text-[#f7d36b]">{RUNS - left}</b>/{RUNS} lượt hôm nay</span><WalletBadge /></div>

        {phase === 'idle' && (
          <section className="space-y-3 rounded-2xl bg-[#0c1a4ae6] p-5 text-center shadow-[inset_0_0_0_1.5px_#b8862f88]">
            <p className="text-5xl">💰</p>
            <p className="font-slab text-xl font-black text-[#f7d36b]">Trả lời 15 câu, nhận tới {vn(LADDER[14])} xu</p>
            <p className="text-sm text-muted">Mỗi câu có 30 giây. Có 3 quyền trợ giúp: 50:50, hỏi khán giả, gọi điện cho người thân. Mốc an toàn ở câu 5 ({vn(LADDER[4])} xu) và câu 10 ({vn(LADDER[9])} xu): trả lời sai vẫn giữ được mốc đã qua. Muốn dừng lúc nào cũng được để giữ xu.</p>
            <button className="btn btn-gold w-full" disabled={left >= RUNS} onClick={start}>{left >= RUNS ? 'Hết lượt hôm nay, mai quay lại nhé' : 'Bắt đầu'}</button>
          </section>)}

        {r && (phase === 'ask' || phase === 'lock' || phase === 'right' || phase === 'wrong') && <>
          <div className="mb-3 flex items-center justify-center gap-3">
            {([['half', '50:50', half], ['aud', '👥', audience], ['call', '📞', phone]] as const).map(([k, t, f]) => (
              <button key={k} onClick={f} disabled={used[k] || phase !== 'ask'} aria-label={k === 'half' ? 'Trợ giúp 50:50' : k === 'aud' ? 'Hỏi ý kiến khán giả' : 'Gọi điện cho người thân'}
                className="grid h-11 w-16 place-items-center rounded-full bg-[#2a0308] text-sm font-extrabold text-[#f7d36b] shadow-[inset_0_0_0_2px_#b8862f] disabled:opacity-30">{t}</button>))}
            <button className="btn btn-soft btn-sm" disabled={phase !== 'ask'} onClick={stop}>Dừng ({vn(lv ? LADDER[lv - 1] : 0)})</button>
          </div>
          <div className="flex gap-3 rounded-2xl bg-[#0c1a4ae6] p-3 shadow-[inset_0_0_0_1.5px_#b8862f88]">
            <ol className="flex-1 space-y-0.5 text-xs">
              {ladder.filter(({ i }) => Math.abs(i - lv) <= 3 || SAFE.includes(i) || i === 14).map(({ v, i }) => (
                <li key={i} className={`flex justify-between rounded-md px-2 py-0.5 ${i === lv ? 'bg-[#f7d36b] font-extrabold text-[#2a0308]' : i < lv ? 'text-muted' : SAFE.includes(i) || i === 14 ? 'font-extrabold text-[#fff2b8]' : ''}`}><span>{i + 1}</span><span>{vn(v)} xu</span></li>))}
            </ol>
            {aud && <div className="w-32 text-xs text-muted">Khán giả chọn:<div className="mt-1 flex h-20 items-end gap-1.5">{aud.map((p, i) => <div key={i} className="flex-1 text-center"><div className="rounded-sm bg-[#f7d36b]" style={{ height: `${p * 0.7}px` }} /><span>{KEYS[i]}</span><div className="text-[10px]">{p}%</div></div>)}</div></div>}
          </div>
          <p className="mt-4 rounded-2xl bg-[#0c1a4a] p-4 text-center text-base font-bold shadow-[inset_0_0_0_2px_#b8862f]">{r.q}</p>
          {call && <p className="mt-2 text-center text-sm text-[#cfe0ff]">{call}</p>}
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {r.opts.map((o, i) => <button key={i} disabled={phase !== 'ask' || gone.includes(i)} onClick={() => answer(i)}
              className={`rounded-full px-4 py-3 text-left text-sm shadow-[inset_0_0_0_1.5px_#b8862f] transition ${optBg(i)} ${phase === 'lock' && pick === i ? 'animate-pulse' : ''}`}><b className="text-[#f7d36b]">{KEYS[i]}:</b> {o}</button>)}
          </div>
          <p className={`mt-4 text-center text-2xl font-extrabold tabular-nums ${sec <= 5 && phase === 'ask' ? 'text-[#ff7a7a]' : ''}`}>⏱ {phase === 'ask' ? sec : '…'}</p>
        </>}

        {phase === 'end' && (
          <section className="space-y-3 rounded-2xl bg-[#0c1a4ae6] p-5 text-center shadow-[inset_0_0_0_1.5px_#b8862f88]">
            <p className="text-lg font-bold">{msg}</p>
            {r && msg !== 'Bạn đã dừng cuộc chơi.' && lv < 15 && won < LADDER[14] && <p className="text-sm text-muted">Đáp án đúng: <b className="text-[#7ee2a8]">{KEYS[r.ok]}: {r.opts[r.ok]}</b></p>}
            <p className="font-slab text-3xl font-black text-[#f7d36b]">+{vn(won)} xu</p>
            <button className="btn btn-gold w-full" disabled={runs.used() >= RUNS} onClick={start}>{runs.used() >= RUNS ? 'Hết lượt hôm nay' : `Chơi lượt mới (còn ${RUNS - runs.used()})`}</button>
          </section>)}
        <p className="mt-6 text-center text-xs text-muted">Xu chỉ để chơi vui, không đổi ra tiền.</p>
      </Page>
    </div>
  )
}
