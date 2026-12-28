/** Đuổi Hình Bắt Chữ: nhìn hình đoán từ, xếp chữ vào ô. Đoán đúng +5.000 xu, mỗi gợi ý −1.000 xu. */
import { useEffect, useMemo, useState } from 'react'
import { Lightbulb, RotateCcw, SkipForward } from 'lucide-react'
import { Page } from '../../components/ui'
import { sfx } from '../../audio/sfx'
import { useUI } from '../../store/ui'
import { useWallet } from '../wallet'
import { WalletBadge } from '../ui/Pages'
import { PUZZLES, plain, type Puzzle } from './data'

const KEY = 'dhbc-v1', REWARD = 5000, HINT = 1000
interface Saved { solved: string[]; hints: Record<string, number[]>; at: string }
const load = (): Saved => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (v?.solved) return { hints: {}, at: '', ...v } } catch { /* */ } return { solved: [], hints: {}, at: '' } }
const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* */ } }

/** Dãy số giả ngẫu nhiên theo mã câu, để ô chữ không đổi chỗ khi tải lại trang. */
function seeded(id: string) { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296 }
const ABC = 'ABCDEGHIKLMNOPQRSTUVXY'
function tilesFor(p: Puzzle) {
  const letters = plain(p.ans).replace(/ /g, '').split(''), r = seeded(p.id)
  const total = Math.max(14, Math.ceil((letters.length + 4) / 7) * 7), out = letters.slice()
  while (out.length < total) out.push(ABC[Math.floor(r() * ABC.length)])
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}

export function DuoiHinhBatChu() {
  const [data, setData] = useState(load), [idx, setIdx] = useState(() => { const s = load(); const i = PUZZLES.findIndex((p) => !s.solved.includes(p.id)); return i < 0 ? 0 : i })
  const p = PUZZLES[idx], letters = useMemo(() => plain(p.ans).replace(/ /g, '').split(''), [p]), tiles = useMemo(() => tilesFor(p), [p])
  const words = useMemo(() => plain(p.ans).split(' ').map((w) => w.length), [p])
  const hintList = data.hints[p.id], hinted = useMemo(() => hintList ?? [], [hintList]), solved = data.solved.includes(p.id)
  const [slots, setSlots] = useState<(number | null)[]>([]), [wrong, setWrong] = useState(false)
  const xu = useWallet((w) => w.xu), toast = useUI((u) => u.toast)

  // Ô gợi ý đã mở được giữ sẵn chữ đúng (lấy một ô chữ còn trống có đúng chữ đó).
  const fresh = useMemo(() => {
    const out: (number | null)[] = letters.map(() => null), used = new Set<number>()
    for (const k of hinted) { const t = tiles.findIndex((c, i) => c === letters[k] && !used.has(i)); if (t >= 0) { out[k] = t; used.add(t) } }
    return out
  }, [letters, tiles, hinted])
  useEffect(() => { setSlots(solved ? letters.map((c) => tiles.findIndex((x) => x === c)) : fresh); setWrong(false) }, [p.id, fresh, solved, letters, tiles])

  const put = (t: number) => {
    if (solved || slots.includes(t)) return
    const k = slots.indexOf(null); if (k < 0) return
    sfx.tap(); const next = slots.slice(); next[k] = t; setSlots(next)
    if (!next.includes(null)) {
      const ok = next.every((x, i) => tiles[x!] === letters[i])
      if (ok) {
        sfx.win(); useWallet.getState().settle(`dh:${p.id}`, REWARD)
        const s = { ...data, solved: [...data.solved, p.id] }; setData(s); save(s)
      } else { sfx.error(); setWrong(true) }
    }
  }
  const take = (k: number) => { if (solved || hinted.includes(k) || slots[k] === null) return; const next = slots.slice(); next[k] = null; setSlots(next); setWrong(false) }
  const clear = () => { setSlots(fresh); setWrong(false) }
  const hint = () => {
    const left = letters.map((_, i) => i).filter((i) => !hinted.includes(i))
    if (left.length <= 1) { toast('Chỉ còn một chữ, tự đoán nốt nhé!'); return }
    if (xu < HINT) { toast(`Cần ${HINT.toLocaleString('vi-VN')} xu để mở gợi ý.`, 'error'); return }
    const k = left.find((i) => slots[i] === null || tiles[slots[i]!] !== letters[i]) ?? left[0]
    useWallet.getState().settle(`dh-hint:${p.id}:${k}`, -HINT)
    const s = { ...data, hints: { ...data.hints, [p.id]: [...hinted, k] } }; setData(s); save(s); sfx.reveal()
  }
  const nextUnsolved = (from: number) => { for (let d = 1; d <= PUZZLES.length; d++) { const j = (from + d) % PUZZLES.length; if (!data.solved.includes(PUZZLES[j].id)) return j } return (from + 1) % PUZZLES.length }
  const all = data.solved.length >= PUZZLES.length

  let pos = 0
  return (
    <Page title="Đuổi Hình Bắt Chữ">
      <div className="mb-3 flex items-center justify-between text-sm">
        <span className="font-semibold">Câu <b className="text-[#f7d36b]">{idx + 1}</b>/{PUZZLES.length} · đã giải {data.solved.length}</span><WalletBadge />
      </div>
      <section className="rounded-[24px] bg-[radial-gradient(120%_90%_at_50%_0,#fff6df,#f3dcb0)] p-5 text-center text-[#3a0610] shadow-[0_0_0_2px_#b8862f,0_0_0_5px_#2a0308,0_10px_24px_#0008]">
        <p className="text-xs font-bold text-[#8a5a1a]">{p.kind} · {words.length} chữ</p>
        <p className="my-3 select-none text-[clamp(52px,16vw,84px)] leading-tight tracking-wider" role="img" aria-label="Hình gợi ý">{p.pic}</p>
        {solved && <><p className="font-slab text-2xl font-black text-[#a0102a]">{p.ans[0].toUpperCase() + p.ans.slice(1)}</p>{p.mean && <p className="mt-1 text-sm">{p.mean}</p>}</>}
      </section>

      <div className={`mt-5 flex flex-wrap justify-center gap-x-4 gap-y-2 ${wrong ? 'animate-[nudge_.35s]' : ''}`} aria-label="Ô đáp án">
        {words.map((len, w) => (
          <div key={w} className="flex gap-1">
            {Array.from({ length: len }, () => { const k = pos++, t = slots[k], lock = hinted.includes(k)
              return <button key={k} onClick={() => take(k)} aria-label={t === null ? 'Ô trống' : `Chữ ${tiles[t!]}`}
                className={`grid size-9 place-items-center rounded-lg text-lg font-black sm:size-10 ${t === null ? 'bg-[#2a0308] shadow-[inset_0_0_0_1.5px_#b8862f88]' : solved ? 'bg-[#1f7a5a] text-white' : wrong ? 'bg-[#c8102e] text-white' : lock ? 'bg-[#f7d36b] text-[#3a0610]' : 'bg-[#fff6df] text-[#3a0610]'}`}>{t === null || t === undefined ? '' : tiles[t]}</button> })}
          </div>))}
      </div>
      {wrong && <p className="mt-2 text-center text-sm font-semibold text-[#ffb0b0]">Chưa đúng, chạm vào chữ để gỡ ra rồi thử lại.</p>}

      {!solved ? <>
        <div className="mx-auto mt-5 grid max-w-sm grid-cols-7 gap-1.5">
          {tiles.map((c, i) => <button key={i} disabled={slots.includes(i)} onClick={() => put(i)}
            className="grid aspect-square place-items-center rounded-xl bg-[linear-gradient(#ffe48a,#e8a92c)] text-lg font-black text-[#3a0610] shadow-[0_3px_0_#8a5a1a] transition active:translate-y-0.5 disabled:opacity-20">{c}</button>)}
        </div>
        <div className="mx-auto mt-5 flex max-w-sm gap-2">
          <button className="btn btn-soft flex-1 whitespace-nowrap !px-2" onClick={clear}><RotateCcw size={16} /> Xóa</button>
          <button className="btn btn-soft flex-1 whitespace-nowrap !px-2" onClick={hint}><Lightbulb size={16} /> Gợi ý <small className="opacity-75">−1K</small></button>
          <button className="btn btn-soft flex-1 whitespace-nowrap !px-2" onClick={() => setIdx(nextUnsolved(idx))}><SkipForward size={16} /> Câu khác</button>
        </div>
      </> : (
        <div className="mx-auto mt-6 max-w-sm text-center">
          <p className="mb-3 font-extrabold text-[#7ee2a8]">Chính xác! +{REWARD.toLocaleString('vi-VN')} xu</p>
          {all ? <p className="text-sm">Bạn đã giải hết {PUZZLES.length} câu. Câu mới sẽ được thêm sớm!</p>
            : <button className="btn btn-gold w-full" onClick={() => setIdx(nextUnsolved(idx))}>Câu tiếp theo</button>}
        </div>)}
      <p className="mt-6 text-center text-xs text-muted">Mỗi câu chỉ được thưởng một lần. Xu chỉ để chơi vui, không đổi ra tiền.</p>
    </Page>
  )
}
