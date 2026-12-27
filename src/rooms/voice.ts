/**
 * Giọng nói trong phòng: các máy nói chuyện thẳng với nhau (WebRTC). Người ngồi ghế nối với mọi người trong phòng,
 * người nghe chỉ nối với người ngồi ghế. Máy chủ chỉ chuyển lời chào và thông tin kết nối qua kênh riêng của phòng.
 */
import type { RealtimeChannel } from '@supabase/supabase-js'
import { connect } from '../online/backend'

type Sig = { t: 'offer' | 'answer' | 'ice' | 'hello'; from: string; to: string; sdp?: RTCSessionDescriptionInit; cand?: RTCIceCandidateInit }
const STUN: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }]

type Peer = { pc: RTCPeerConnection; audio: HTMLAudioElement; level: () => number; pending: RTCIceCandidateInit[]; at: number }

export class Voice {
  private peers = new Map<string, Peer>()
  private ice: RTCIceServer[] = STUN
  private queue = Promise.resolve()
  private timer = 0
  private mic: MediaStream | null = null
  private ch: RealtimeChannel | null = null
  private bc: BroadcastChannel | null = null
  private want = new Set<string>()
  private ctx: AudioContext | null = null
  private local: (() => number) | null = null
  blocked = false
  private me: string; private chan: string; private onChange: () => void
  constructor(me: string, chan: string, onChange: () => void) { this.me = me; this.chan = chan; this.onChange = onChange }

  async start() {
    const hello = () => this.send({ t: 'hello', from: this.me, to: '*' })
    if (import.meta.env.MODE === 'test') {
      this.bc = new BroadcastChannel(`rv-${this.chan}`); this.bc.onmessage = (e) => this.enqueue(e.data as Sig); hello()
    } else {
      const c = await connect()
      this.ch = c.channel(`rv-${this.chan}`, { config: { broadcast: { self: false } } })
      this.ch.on('broadcast', { event: 'sig' }, ({ payload }) => this.enqueue(payload as Sig)).subscribe((st) => { if (st === 'SUBSCRIBED') hello() })
    }
    // Ai cần nối mà chưa nối được sau 8 giây thì nối lại (gói tin có thể lạc khi một bên vừa vào kênh).
    this.timer = window.setInterval(() => {
      for (const u of this.want) {
        const p = this.peers.get(u), ok = p && (p.pc.connectionState === 'connected' || Date.now() - p.at < 8000)
        if (ok) continue
        if (this.me < u) void this.call(u); else if (!p || Date.now() - p.at > 8000) this.send({ t: 'hello', from: this.me, to: u })
      }
    }, 4000)
  }
  /** Xử lý lần lượt từng gói để thông tin kết nối không tới trước lời mời. */
  private enqueue(m: Sig) { this.queue = this.queue.then(() => this.recv(m)).catch(() => undefined) }
  private send(m: Sig) { if (this.bc) this.bc.postMessage(m); else void this.ch?.send({ type: 'broadcast', event: 'sig', payload: m }) }
  private meter(stream: MediaStream) {
    try {
      this.ctx ??= new AudioContext()
      const an = this.ctx.createAnalyser(); an.fftSize = 512; this.ctx.createMediaStreamSource(stream).connect(an)
      const buf = new Uint8Array(an.fftSize)
      return () => { an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) s += (v - 128) ** 2; return Math.sqrt(s / buf.length) }
    } catch { return () => 0 }
  }
  /** Ai đang nói (độ to vượt ngưỡng): uid → true. */
  speaking() { const out: Record<string, boolean> = {}; if (this.local && this.local() > 6) out[this.me] = true; for (const [u, p] of this.peers) if (p.level() > 6) out[u] = true; return out }

  /** Cập nhật danh sách cần nối: người ngồi ghế nối với tất cả, người nghe chỉ nối với người ngồi ghế. */
  sync(people: string[], seated: string[]) {
    const iSit = seated.includes(this.me)
    this.want = new Set((iSit ? people : seated).filter((u) => u !== this.me))
    for (const u of [...this.peers.keys()]) if (!this.want.has(u)) this.drop(u)
    for (const u of this.want) if (!this.peers.has(u) && this.me < u) void this.call(u)
  }
  private make(u: string) {
    const pc = new RTCPeerConnection({ iceServers: this.ice })
    const audio = new Audio(); audio.autoplay = true; audio.setAttribute('playsinline', ''); audio.hidden = true; document.body.appendChild(audio)
    let level = () => 0
    pc.onicecandidate = (e) => { if (e.candidate) this.send({ t: 'ice', from: this.me, to: u, cand: e.candidate.toJSON() }) }
    pc.ontrack = (e) => { const s = e.streams[0] ?? new MediaStream([e.track]); audio.srcObject = s; level = this.meter(s); p.level = () => level(); audio.play().catch(() => { this.blocked = true; this.onChange() }) }
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { this.drop(u); if (this.want.has(u) && this.me < u) setTimeout(() => void this.call(u), 3000) } this.onChange() }
    const p: Peer = { pc, audio, level: () => level(), pending: [], at: Date.now() }
    this.peers.set(u, p)
    return p
  }
  private async call(u: string) {
    this.drop(u)
    const { pc } = this.make(u)
    const tr = pc.addTransceiver('audio', { direction: 'sendrecv' })
    if (this.mic) await tr.sender.replaceTrack(this.mic.getAudioTracks()[0])
    await pc.setLocalDescription(await pc.createOffer())
    this.send({ t: 'offer', from: this.me, to: u, sdp: pc.localDescription!.toJSON() })
  }
  private async recv(m: Sig) {
    if (m.to !== this.me && !(m.t === 'hello' && m.to === '*')) return
    try {
      if (m.t === 'hello') {
        // Người kia vừa vào kênh hoặc chưa nối được: bên có mã nhỏ hơn gọi lại.
        if (this.want.has(m.from) && this.me < m.from && this.peers.get(m.from)?.pc.connectionState !== 'connected') await this.call(m.from)
      } else if (m.t === 'offer') {
        if (!this.want.has(m.from)) this.want.add(m.from)
        this.drop(m.from)
        const { pc } = this.make(m.from)
        await pc.setRemoteDescription(m.sdp!)
        await this.flush(m.from)
        const tr = pc.getTransceivers()[0]
        if (tr) { tr.direction = 'sendrecv'; if (this.mic) await tr.sender.replaceTrack(this.mic.getAudioTracks()[0]) }
        await pc.setLocalDescription(await pc.createAnswer())
        this.send({ t: 'answer', from: this.me, to: m.from, sdp: pc.localDescription!.toJSON() })
      } else if (m.t === 'answer') {
        const p = this.peers.get(m.from)
        if (p && p.pc.signalingState === 'have-local-offer') { await p.pc.setRemoteDescription(m.sdp!); await this.flush(m.from) }
      } else if (m.t === 'ice' && m.cand) {
        const p = this.peers.get(m.from)
        if (!p) return
        if (p.pc.remoteDescription) await p.pc.addIceCandidate(m.cand).catch(() => undefined); else p.pending.push(m.cand)
      }
    } catch { /* bỏ qua gói lỗi */ }
  }
  private async flush(u: string) { const p = this.peers.get(u); if (!p) return; const list = p.pending.splice(0); for (const c of list) await p.pc.addIceCandidate(c).catch(() => undefined) }
  private drop(u: string) { const p = this.peers.get(u); if (!p) return; p.pc.close(); p.audio.srcObject = null; p.audio.remove(); this.peers.delete(u) }

  /** Bật/tắt mic. Trả về false nếu người dùng không cho phép mic. */
  async setMic(on: boolean) {
    if (on && !this.mic) {
      try { this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }) } catch { return false }
      this.local = this.meter(this.mic)
    }
    if (!on && this.mic) { this.mic.getTracks().forEach((t) => t.stop()); this.mic = null; this.local = null }
    const track = this.mic?.getAudioTracks()[0] ?? null
    for (const { pc } of this.peers.values()) for (const tr of pc.getTransceivers()) await tr.sender.replaceTrack(track).catch(() => undefined)
    return true
  }
  /** Mở tiếng lại khi trình duyệt chặn tự phát (cần một lần bấm). */
  unblock() { this.blocked = false; void this.ctx?.resume(); for (const p of this.peers.values()) void p.audio.play().catch(() => undefined) }
  connected() { return [...this.peers.values()].filter((p) => p.pc.connectionState === 'connected').length }
  stop() { clearInterval(this.timer); void this.setMic(false); for (const u of [...this.peers.keys()]) this.drop(u); void this.ch?.unsubscribe(); this.bc?.close(); void this.ctx?.close() }
}
