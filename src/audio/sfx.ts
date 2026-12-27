/** Hiệu ứng âm thanh tổng hợp trực tiếp bằng Web Audio, không dùng tệp ghi âm nào. */
import { audible, audio } from './engine'
import type { AudioGroup } from '../store/settings'

function tone(group: AudioGroup, freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'triangle', slideTo?: number) {
  const a = audio(); if (!a) return
  const t = a.ctx.currentTime + at, o = a.ctx.createOscillator(), g = a.ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.bus[group]); o.start(t); o.stop(t + dur + 0.02)
}
function noise(group: AudioGroup, at: number, dur: number, vol: number, freq: number, q = 1, attack = 0.005) {
  const a = audio(); if (!a) return
  const t = a.ctx.currentTime + at, s = a.ctx.createBufferSource(), f = a.ctx.createBiquadFilter(), g = a.ctx.createGain()
  s.buffer = a.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(a.bus[group]); s.start(t, Math.random()); s.stop(t + dur + 0.02)
}
const when = (g: AudioGroup, f: () => void) => { if (audible(g)) f() }

export const sfx = {
  spin: (ms: number) => when('draw', () => {
    const n = Math.round(ms / 55)
    for (let i = 0; i < n; i++) {
      const at = (i * 0.055) + Math.random() * 0.03
      noise('draw', at, 0.04, 0.12 + Math.random() * 0.16, 1500 + Math.random() * 2200, 6)
    }
  }),
  reveal: () => when('draw', () => {
    tone('draw', 260, 0, 0.16, 0.5, 'sine', 620); noise('draw', 0.02, 0.07, 0.3, 900, 1.5)
    tone('draw', 784, 0.14, 0.5, 0.3); tone('draw', 1175, 0.22, 0.7, 0.28)
  }),
  mark: () => when('fx', () => { tone('fx', 520, 0, 0.09, 0.35, 'sine', 780); noise('fx', 0, 0.03, 0.2, 2600, 2) }),
  unmark: () => when('fx', () => tone('fx', 480, 0, 0.1, 0.25, 'sine', 300)),
  error: () => when('fx', () => { tone('fx', 220, 0, 0.14, 0.3, 'square'); tone('fx', 175, 0.13, 0.22, 0.3, 'square') }),
  tap: () => when('fx', () => tone('fx', 660, 0, 0.05, 0.14, 'sine')),
  join: () => when('fx', () => { tone('fx', 587, 0, 0.14, 0.3); tone('fx', 880, 0.11, 0.24, 0.3) }),
  win: () => when('fx', () => {
    const m: [number, number, number][] = [[523, 0, 0.16], [659, 0.15, 0.16], [784, 0.3, 0.16], [1047, 0.45, 0.5], [880, 0.95, 0.16], [1047, 1.1, 0.16], [1319, 1.26, 0.9]]
    for (const [f, at, d] of m) { tone('fx', f, at, d + 0.1, 0.34, 'sawtooth'); tone('fx', f / 2, at, d + 0.1, 0.25) }
    for (let i = 0; i < 9; i++) noise('fx', i * 0.15, 0.1, 0.2, 180, 1)
  }),
  applause: (sec = 3) => when('crowd', () => {
    const n = Math.round(sec * 45)
    for (let i = 0; i < n; i++) {
      const at = Math.random() * sec, fade = Math.min(1, at * 3 + 0.2) * Math.min(1, (sec - at) * 0.9 + 0.1)
      noise('crowd', at, 0.03 + Math.random() * 0.03, 0.3 * fade, 900 + Math.random() * 1400, 1.4, 0.002)
    }
  }),
  cheer: () => when('crowd', () => {
    noise('crowd', 0, 2.6, 0.5, 900, 0.8, 0.35); noise('crowd', 0.1, 2.2, 0.35, 1700, 1.2, 0.5)
    for (let i = 0; i < 7; i++) tone('crowd', 330 + Math.random() * 240, Math.random() * 0.5, 1 + Math.random() * 0.7, 0.035, 'sawtooth', 480 + Math.random() * 300)
  }),
}

/** Âm thanh riêng của từng quà VIP (4–20), tổng hợp bằng Web Audio. */
const bell = (at: number, f: number, dur = 1.6, v = .28) => { tone('fx', f, at, dur, v, 'sine'); tone('fx', f * 2.76, at, dur * .5, v * .35, 'sine'); tone('fx', f * 5.4, at, dur * .25, v * .15, 'sine') }
const gong = (at: number, f = 98, dur = 3.2) => { tone('fx', f, at, dur, .45, 'sine'); tone('fx', f * 1.48, at, dur * .8, .2, 'sine'); tone('fx', f * 2.1, at, dur * .6, .14, 'triangle'); noise('fx', at, .25, .25, 400, 1) }
const drum = (at: number, v = .5) => { tone('fx', 90, at, .35, v, 'sine', 45); noise('fx', at, .12, v * .5, 180, 1) }
const run = (at: number, fs: number[], step: number, dur = .5, v = .22, type: OscillatorType = 'triangle') => fs.forEach((f, i) => tone('fx', f, at + i * step, dur, v, type))
const PENTA = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760]
const VIP_SOUND: Record<number, () => void> = {
  4: () => { drum(0, .7); gong(.05, 110, 2.6); bell(.5, 1319, 1.2) },
  5: () => { run(0, [1568, 1760, 2093, 2349, 2637, 3136, 3520], .16, .6, .16, 'sine'); bell(1.3, 1047) },
  6: () => { [0, .22, .44, .66, .88, 1.1].forEach((t, i) => drum(t, i % 2 ? .35 : .55)); run(1.2, [392, 523, 659], .1, .9, .2, 'sawtooth') },
  7: () => { run(0, [392, 523, 659], .14, .35, .18, 'sawtooth'); [523, 659, 784, 1047].forEach((f) => tone('fx', f, .5, 1.4, .14, 'sawtooth')) },
  8: () => { [1568, 2093, 1760, 2349, 2637, 3136].forEach((f, i) => bell(i * .14, f, 1.2, .14)) },
  9: () => { run(0, [784, 880, 1047, 1175, 1047, 880, 1175, 1319], .2, .45, .2, 'sine'); noise('fx', 0, 2.4, .08, 700, .6, .8) },
  10: () => { for (let i = 0; i < 26; i++) { const t = i * .06 + Math.random() * .04; noise('fx', t, .05, .25, 4200 + Math.random() * 2000, 8); tone('fx', 2000 + Math.random() * 1500, t, .12, .06, 'sine') } [523, 659, 784].forEach((f) => tone('fx', f, 1.4, 1.2, .16)) },
  11: () => { bell(0, 1319, 1.8, .2); bell(.35, 1760, 1.6, .2); bell(.7, 1568, 1.6, .2); gong(1.1, 147, 2) },
  12: () => { bell(0, 196, 3.4, .4); run(.6, [784, 988, 1175, 1568], .25, 1, .12, 'sine') },
  13: () => { noise('fx', 0, 2.2, .5, 90, .7, .3); noise('fx', .05, .25, .5, 1800, 1); bell(1.2, 880, 1.4, .2) },
  14: () => { tone('fx', 110, 0, 1.2, .35, 'sawtooth', 55); noise('fx', 0, 1.1, .35, 320, 1.2, .1); drum(1.1, .7); drum(1.35, .5) },
  15: () => { noise('fx', 0, 1.8, .3, 650, .5, .4); for (let i = 0; i < 18; i++) noise('fx', .2 + Math.random() * 1.6, .03, .3, 2500 + Math.random() * 2000, 4); tone('fx', 440, .2, 1.2, .14, 'triangle', 880) },
  16: () => { noise('fx', 0, 1.6, .25, 380, .5, .8); noise('fx', 1, 1.6, .22, 300, .5, .8); for (let i = 0; i < 8; i++) tone('fx', 600 + i * 80, .3 + i * .15, .15, .1, 'sine', 1200) },
  17: () => { run(0, [1047, 1319, 1568, 1976, 2093, 2637, 3136, 3951], .07, .5, .14, 'sine'); bell(.7, 2093, 1.4, .16) },
  18: () => { tone('fx', 1200, 0, .5, .2, 'sine', 2400); tone('fx', 2400, .5, .6, .16, 'sine', 1600); run(.9, [523, 659, 784, 1047, 1319, 1568], .08, .8, .14) },
  19: () => { run(0, PENTA.slice(0, 9), .12, .6, .18, 'triangle'); gong(1.15, 82, 3) },
  20: () => { gong(0, 73, 3.6); drum(.1, .8); drum(.4, .6); run(.5, [523, 659, 784, 1047], .12, .6, .18, 'sawtooth'); [523, 659, 784, 1047, 1319].forEach((f) => tone('fx', f, 1.1, 1.8, .12, 'sawtooth')); [2093, 2637, 3136].forEach((f, i) => bell(1.3 + i * .15, f, 1.4, .12)) },
}
export const vipSound = (n: number) => when('fx', () => {
  if (n <= 20) { VIP_SOUND[n]?.(); return }
  VIP_SOUND[4 + ((n * 7) % 17)]?.()
  // Cấp càng cao thêm hồi chuông và hợp âm riêng theo cấp.
  const base = 262 * 2 ** (((n * 5) % 12) / 12)
  ;[1, 1.25, 1.5, 2].forEach((m, i) => bell(1.6 + i * .12, base * m * 2, 1.4, .12))
  if (n >= 50) gong(2.2, 65 + (n % 10) * 3, 3)
})
