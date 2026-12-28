import { describe, expect, it } from 'vitest'
import { detectPitch, hzToMidi, pcDist } from '../src/games/karaoke/pitch'
describe('karaoke: đo cao độ', () => {
  for (const hz of [110, 196, 262, 330, 440, 660]) it(`nhận đúng ${hz} Hz`, () => {
    const rate = 48000, buf = new Float32Array(4096)
    for (let i = 0; i < buf.length; i++) buf[i] = 0.3 * Math.sin((2 * Math.PI * hz * i) / rate) + 0.1 * Math.sin((4 * Math.PI * hz * i) / rate)
    const got = detectPitch(buf, rate)!
    expect(Math.abs(hzToMidi(got) - hzToMidi(hz))).toBeLessThan(0.3)
  })
  it('im lặng thì không ra cao độ', () => expect(detectPitch(new Float32Array(2048), 48000)).toBeNull())
  it('khác quãng tám vẫn tính là đúng nốt', () => { expect(pcDist(72, 60)).toBe(0); expect(pcDist(61, 60)).toBe(1); expect(pcDist(66, 60)).toBe(6) })
})
