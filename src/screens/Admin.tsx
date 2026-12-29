/** Trang quản trị hai trò ván chung. Chỉ tài khoản có tên trong bảng mg.admins (mặc định: Tài) mới mở được; máy chủ kiểm lại ở mọi lệnh. */
import { useUI } from '../store/ui'
import { useCallback, useEffect, useState } from 'react'
import { Download, RefreshCw, Save } from 'lucide-react'
import { Page, Segmented, Toggle } from '../components/ui'
import { connect, rpc } from '../online/backend'
import { useAccount } from '../online/account'
import { go, toast } from '../store/ui'
import { fmt } from '../games/rounds/kit'
import { MonArt } from '../games/rounds/art'
import { RH_NAME } from '../games/rounds/RongHo'
import { TX_NAME } from '../games/rounds/TaiXiu'
import type { DQSlot, DQTray } from '../games/rounds/api'
import { GrantPanel } from './AdminGrant'

type Game = 'dq' | 'rh' | 'tx'
interface Config { game: Game; enabled: boolean; bets: number[]; admin_bets?: number[]; bet_secs: number; show_secs: number; jackpot: number; payload: { slots?: DQSlot[]; trays?: DQTray[]; mul?: Record<string, number>; jackpot_share?: number } }
interface Overview { config: Config; rounds: number; bets: number; wagered: number; paid: number; players: number; today_bets: number; today_wagered: number; freq: Record<string, number> }
interface GiftRow { id: string; from_user: string; from_name: string; to_user: string; to_name: string; amount: number; t: number }
interface Tx { id: string; created_at: string; start_s: number; name: string; username: string | null; user_id: string; choice: string; amount: number; payout: number | null }

export function AdminPage() {
  const profile = useAccount((s) => s.profile), ready = useAccount((s) => s.ready)
  const [admin, setAdmin] = useState<boolean | null>(null)
  useEffect(() => { if (!profile) { setAdmin(false); return } connect().then(() => rpc<boolean>('is_admin', {})).then(setAdmin).catch(() => setAdmin(false)) }, [profile])
  if (!ready || admin === null) return <Page title="Quản trị"><p className="panel p-5">Đang kiểm tra quyền…</p></Page>
  if (!admin) return <Page title="Quản trị"><div className="panel space-y-3 p-5"><p>Trang này chỉ dành cho quản trị viên. {profile ? 'Tài khoản của bạn chưa có quyền quản trị.' : 'Hãy đăng nhập bằng tài khoản quản trị.'}</p>{!profile && <button className="btn btn-gold" onClick={() => go('account')}>Đăng nhập</button>}</div></Page>
  return <Panel />
}

function Panel() {
  const start = useUI((u) => u.route), first = start.page === 'admin' && start.id && ['dq', 'rh', 'tx'].includes(start.id) ? (start.id as Game) : 'dq'
  const [game, setGame] = useState<Game>(first)
  const [ov, setOv] = useState<Overview | null>(null), [cfg, setCfg] = useState<Config | null>(null)
  const [tx, setTx] = useState<Tx[]>([]), [busy, setBusy] = useState(false), [gifts, setGifts] = useState<GiftRow[]>([])
  useEffect(() => { rpc<GiftRow[]>('admin_gifts', { p_limit: 200 }).then(setGifts).catch(() => undefined) }, [])
  const load = useCallback(async () => {
    try {
      const [o, t] = await Promise.all([rpc<Overview>('admin_overview', { p_game: game }), rpc<Tx[]>('admin_transactions', { p_game: game, p_limit: 100 })])
      setOv(o); setCfg(structuredClone(o.config)); setTx(t)
    } catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') }
  }, [game])
  useEffect(() => { setOv(null); void load() }, [load])

  const save = async () => {
    if (!cfg) return
    setBusy(true)
    try {
      const o = await rpc<Overview>('admin_set_config', { p_game: game, p_enabled: cfg.enabled, p_bets: cfg.bets, p_bet_secs: cfg.bet_secs, p_show_secs: cfg.show_secs, p_payload: cfg.payload, p_jackpot: cfg.jackpot, p_admin_bets: cfg.admin_bets ?? [] })
      setOv(o); setCfg(structuredClone(o.config)); toast('Đã lưu cấu hình.', 'good')
    } catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }
  const csv = async () => {
    setBusy(true)
    try {
      const rows = await rpc<Tx[]>('admin_transactions', { p_game: game, p_limit: 20000 })
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
      const head = ['ma_luot', 'thoi_gian', 'van', 'nguoi_choi', 'tai_khoan', 'o_cuoc', 'cuoc', 'nhan']
      const body = rows.map((r) => [r.id, r.created_at, r.start_s, r.name, r.username ?? 'khách', r.choice, r.amount, r.payout ?? ''].map(esc).join(','))
      const blob = new Blob(['\ufeff' + [head.join(','), ...body].join('\n')], { type: 'text/csv;charset=utf-8' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `lich-su-${game === 'dq' ? 'du-quay' : 'rong-ho'}.csv`; a.click(); URL.revokeObjectURL(a.href)
    } catch (e) { toast(e instanceof Error ? e.message : String(e), 'error') } finally { setBusy(false) }
  }

  const slots = cfg?.payload.slots ?? [], total = slots.reduce((a, s) => a + (Number(s.p) || 0), 0)
  const setPay = (f: (p: Config['payload']) => Config['payload']) => setCfg((c) => c && { ...c, payload: f(structuredClone(c.payload)) })
  const rounds = ov?.rounds ?? 0
  const num = 'field !min-h-10 !px-2 text-center'

  return (
    <Page title="Quản trị" wide>
      <div className="mx-auto max-w-5xl space-y-4">
        <GrantPanel />
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-60 flex-1"><Segmented label="Trò chơi" value={game} onChange={setGame} options={[{ v: 'dq', t: 'Đu Quay' }, { v: 'rh', t: 'Rồng Hổ' }, { v: 'tx', t: 'Tài Xỉu' }]} /></div>
          <button className="btn btn-soft btn-sm" onClick={() => void load()}><RefreshCw size={16} /> Tải lại</button>
          <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => void csv()}><Download size={16} /> Xuất CSV</button>
        </div>
        {!ov || !cfg ? <p className="panel p-5">Đang tải…</p> : <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[['Tổng ván có cược', fmt(rounds), `${fmt(ov.bets)} lượt cược · hôm nay ${fmt(ov.today_bets)}`], ['Tổng xu đã cược', fmt(ov.wagered), `hôm nay ${fmt(ov.today_wagered)}`],
              ['Tổng xu đã trả', fmt(ov.paid), ov.wagered ? `hoàn trả ${(ov.paid / ov.wagered * 100).toFixed(1)}%` : '—'], ['Người chơi', fmt(ov.players), `hũ Jackpot ${fmt(ov.config.jackpot)}`]].map(([k, v, n]) => (
              <div key={k} className="panel !rounded-2xl p-4"><span className="text-xs text-muted">{k}</span><b className="block text-2xl">{v}</b><span className="text-[11px] text-[#f3c96a]">{n}</span></div>))}
          </div>

          <section className="panel space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-slab text-xl font-black text-[#f7d36b]">Cấu hình</h2><span className="flex-1" />
              <span className="text-sm font-extrabold">{cfg.enabled ? 'Đang bật' : 'Đang tắt'}</span><Toggle label="Bật trò chơi" on={cfg.enabled} onChange={(v) => setCfg({ ...cfg, enabled: v })} />
              <button className="btn btn-gold btn-sm" disabled={busy || (game === 'dq' && total !== 10000)} onClick={() => void save()}><Save size={16} /> Lưu</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <BetsField label="Mức cược cho mọi người" hint="Tối đa 8 mức" v={cfg.bets} set={(bets) => setCfg({ ...cfg, bets })} />
              <BetsField label="Mức cược chỉ admin dùng được" hint="Người chơi khác không thấy, tối đa 6 mức" v={cfg.admin_bets ?? []} set={(admin_bets) => setCfg({ ...cfg, admin_bets })} />
              <label className="text-sm font-extrabold">Giây đặt cược<input type="number" className="field mt-1" value={cfg.bet_secs} onChange={(e) => setCfg({ ...cfg, bet_secs: Number(e.target.value) })} /></label>
              <label className="text-sm font-extrabold">Giây xem kết quả<input type="number" className="field mt-1" value={cfg.show_secs} onChange={(e) => setCfg({ ...cfg, show_secs: Number(e.target.value) })} /></label>
              <label className="text-sm font-extrabold">Hũ Jackpot hiện có<input type="number" className="field mt-1" value={cfg.jackpot} onChange={(e) => setCfg({ ...cfg, jackpot: Number(e.target.value) })} /></label>
            </div>

            {game === 'dq' ? <>
              <div className="flex items-center"><h3 className="font-extrabold text-[#f7d36b]">Các ô thưởng</h3><span className="flex-1" /><b className={total === 10000 ? 'text-[#7ee2a8]' : 'text-[#ff8a96]'}>Tổng xác suất {(total / 100).toLocaleString('vi-VN')}%</b></div>
              <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
                <thead><tr className="text-left text-xs text-[#f3c96a]"><th>Ô</th><th>Tên</th><th className="w-24">Hệ số trả</th><th className="w-28">Xác suất %</th><th className="w-24 text-right">Thực tế</th><th className="w-16"></th></tr></thead>
                <tbody>{slots.map((s, i) => (
                  <tr key={i} className="border-t border-[#b8862f33]">
                    <td className="py-1.5"><span className="grid size-9 place-items-center rounded-full bg-[#fff8ea]"><MonArt k={s.k} size={28} /></span></td>
                    <td className="pr-2"><input className="field !min-h-10" value={s.name} onChange={(e) => setPay((p) => { p.slots![i].name = e.target.value; return p })} /></td>
                    <td className="pr-2"><input type="number" step="0.01" className={num} value={s.mul} onChange={(e) => setPay((p) => { p.slots![i].mul = Number(e.target.value); return p })} /></td>
                    <td className="pr-2"><input type="number" step="0.01" className={num} value={s.p / 100} onChange={(e) => setPay((p) => { p.slots![i].p = Math.round(Number(e.target.value) * 100); return p })} /></td>
                    <td className="text-right text-muted">{rounds ? `${((ov.freq[s.k] ?? 0) / rounds * 100).toFixed(1)}%` : '—'}</td>
                    <td className="text-right">{slots.length > 2 && <button className="text-xs font-bold text-[#ff8a96]" onClick={() => setPay((p) => { p.slots!.splice(i, 1); return p })}>Xoá</button>}</td>
                  </tr>))}</tbody>
              </table></div>
              <p className="text-xs text-muted">Hình ô theo mã món có sẵn (bánh chưng, dưa hấu, mứt gừng, hạt dưa, giò lụa, thịt kho, gà luộc, cá chép, pháo hoa). Hệ số 0 là ô không ai trúng. Muốn thêm ô: thêm một món đã xoá trở lại.</p>
              <AddSlot slots={slots} onAdd={(k) => setPay((p) => { p.slots!.push({ k, name: k, mul: 5, p: 0 }); return p })} />
              <h3 className="font-extrabold text-[#f7d36b]">Mâm</h3>
              <div className="grid gap-3 sm:grid-cols-2">{(cfg.payload.trays ?? []).map((t, i) => (
                <label key={t.k} className="text-sm font-extrabold">{t.name}: hệ số trả<input type="number" step="0.01" className="field mt-1" value={t.mul} onChange={(e) => setPay((p) => { p.trays![i].mul = Number(e.target.value); return p })} /></label>))}</div>
            </> : <>
              <h3 className="font-extrabold text-[#f7d36b]">Hệ số trả từng ô</h3>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">{Object.keys(game === 'tx' ? TX_NAME : RH_NAME).map((k) => (
                <label key={k} className="text-sm font-extrabold">{(game === 'tx' ? TX_NAME : RH_NAME)[k]} <span className="text-xs font-normal text-muted">(ra {rounds ? `${((ov.freq[k] ?? 0) / rounds * 100).toFixed(1)}%` : '—'})</span>
                  <input type="number" step="0.01" className="field mt-1" value={cfg.payload.mul?.[k] ?? 0} onChange={(e) => setPay((p) => ({ ...p, mul: { ...p.mul, [k]: Number(e.target.value) } }))} /></label>))}</div>
              <p className="text-xs text-muted">{game === 'tx' ? 'Xác suất do 3 hột quyết định nên chỉ chỉnh được hệ số trả.' : 'Xác suất do bộ bài quyết định nên chỉ chỉnh được hệ số trả.'}</p>
            </>}
          </section>

          <section className="panel p-4 sm:p-5">
            <h2 className="mb-3 font-slab text-xl font-black text-[#f7d36b]">Giao dịch mới nhất</h2>
            <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm">
              <thead><tr className="text-left text-xs text-[#f3c96a]"><th>Mã lượt</th><th>Giờ</th><th>Người chơi</th><th>Ô</th><th className="text-right">Cược</th><th className="text-right">Nhận</th></tr></thead>
              <tbody>{tx.map((t) => (
                <tr key={t.id} className="border-t border-[#b8862f33]"><td className="py-1 font-mono text-xs text-muted">{t.id.slice(0, 8)}</td><td className="text-xs">{new Date(t.created_at).toLocaleString('vi-VN')}</td>
                  <td>{t.name}{t.username ? '' : <span className="text-xs text-muted"> (khách)</span>}</td><td>{game === 'rh' ? RH_NAME[t.choice] ?? t.choice : game === 'tx' ? TX_NAME[t.choice] ?? t.choice : slots.find((s) => s.k === t.choice)?.name ?? cfg.payload.trays?.find((x) => x.k === t.choice)?.name ?? t.choice}</td>
                  <td className="text-right">{fmt(t.amount)}</td><td className={`text-right font-bold ${t.payout ? 'text-[#7ee2a8]' : 'text-muted'}`}>{t.payout === null ? 'chờ' : t.payout ? `+${fmt(t.payout)}` : '0'}</td></tr>))}</tbody>
            </table>{!tx.length && <p className="py-4 text-center text-sm text-muted">Chưa có giao dịch.</p>}</div>
          </section>

          <section className="panel p-4 sm:p-5">
            <h2 className="mb-3 font-slab text-xl font-black text-[#f7d36b]">Lịch sử tặng xu</h2>
            <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm">
              <thead><tr className="text-left text-xs text-[#f3c96a]"><th>Giờ</th><th>Người tặng</th><th>Người nhận</th><th className="text-right">Số xu</th></tr></thead>
              <tbody>{gifts.map((g) => (
                <tr key={g.id} className="border-t border-[#b8862f33]"><td className="py-1 text-xs">{new Date(g.t * 1000).toLocaleString('vi-VN')}</td>
                  <td>{g.from_name} <span className="text-xs text-muted">({g.from_user})</span></td><td>{g.to_name} <span className="text-xs text-muted">({g.to_user})</span></td>
                  <td className="text-right font-bold text-[#f3c96a]">{fmt(g.amount)}</td></tr>))}</tbody>
            </table>{!gifts.length && <p className="py-4 text-center text-sm text-muted">Chưa ai tặng xu.</p>}</div>
          </section>
        </>}
      </div>
    </Page>
  )
}

const ALL = ['bc', 'dh', 'mg', 'hd', 'gl', 'tk', 'ga', 'ca', 'ph']
function AddSlot({ slots, onAdd }: { slots: DQSlot[]; onAdd: (k: string) => void }) {
  const free = ALL.filter((k) => !slots.some((s) => s.k === k))
  if (!free.length) return null
  return <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-muted">Thêm lại ô:</span>{free.map((k) => <button key={k} className="btn btn-soft btn-sm" onClick={() => onAdd(k)}><MonArt k={k} size={20} />{k}</button>)}</div>
}

/** Ô nhập mức cược: gõ số cách nhau dấu phẩy, nhận cả kiểu viết tắt 50M, 5B; hiện lại dạng gọn để dễ đọc. */
const parseAmt = (t: string) => { const m = t.trim().toUpperCase().replace(/\./g, '').match(/^(\d+(?:[,]\d+)?)([KMB]?)$/); if (!m) return 0; const n = Number(m[1].replace(',', '.')); return Math.round(n * ({ K: 1e3, M: 1e6, B: 1e9 } as Record<string, number>)[m[2]] || n) }
const shortAmt = (n: number) => (n >= 1e9 && n % 1e8 === 0 ? `${n / 1e9}B` : n >= 1e6 && n % 1e5 === 0 ? `${n / 1e6}M` : n >= 1e3 && n % 100 === 0 ? `${n / 1e3}K` : String(n))
function BetsField({ label, hint, v, set }: { label: string; hint: string; v: number[]; set: (x: number[]) => void }) {
  const [text, setText] = useState(v.map(shortAmt).join(' '))
  const key = v.join(',')
  // Cấu hình tải xong hoặc đổi trò thì hiện lại đúng mức cược đang lưu (không ghi đè lúc đang gõ).
  useEffect(() => { if (text.split(/[\s;]+/).map(parseAmt).filter((n) => n > 0).join(',') !== key) setText(key ? key.split(',').map((x) => shortAmt(Number(x))).join(' ') : '') }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="text-sm font-extrabold sm:col-span-2">{label} <span className="font-normal text-muted">({hint}; ví dụ: 50M 100M 1B)</span>
      <input className="field mt-1" value={text} onChange={(e) => { setText(e.target.value); set(e.target.value.split(/[\s;]+/).map(parseAmt).filter((n) => n > 0)) }} />
    </label>
  )
}
