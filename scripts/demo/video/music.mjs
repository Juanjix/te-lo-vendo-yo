/**
 * Original soundtrack, synthesised here: no samples and no third-party music. The effects use the
 * notes of the chord that is sounding, and share the same reverb as the instruments.
 */
const RATE = 44_100
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)
// Two bars per chord. Voicings stay close to each other; roots move below.
const PROGRESSIONS = {
  warm: [
    [38, [57, 60, 65, 69]],
    [34, [58, 62, 65, 69]],
    [41, [57, 60, 65, 67]],
    [36, [55, 60, 64, 67]],
  ],
  open: [
    [41, [57, 60, 64, 69]],
    [36, [55, 60, 64, 71]],
    [38, [57, 60, 65, 69]],
    [34, [58, 62, 65, 72]],
  ],
}
const PATTERNS = {
  gentle: [0, 3, 6, 10, 12],
  steady: [0, 2, 5, 8, 10, 13],
}

export function compose(
  seconds,
  cues,
  { bpm = 98, key = 0, chords = 'warm', pattern = 'gentle' } = {},
) {
  const length = Math.ceil(seconds * RATE)
  const dry = [new Float32Array(length), new Float32Array(length)]
  const wet = new Float32Array(length)
  const beat = 60 / bpm
  const bar = beat * 4
  const progression = PROGRESSIONS[chords]
  const chordAt = (t) => progression[Math.floor(t / (bar * 2)) % progression.length]
  const ending = seconds - 3.6
  let seed = 7
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1

  /** Adds one voice: `wave(t, i)` for `duration` seconds, with pan and reverb send. */
  const voice = (at, duration, gain, wave, { pan = 0, send = 0.2 } = {}) => {
    const first = Math.max(0, Math.round(at * RATE))
    const count = Math.min(length - first, Math.round(duration * RATE))
    const left = gain * Math.cos(((pan + 1) * Math.PI) / 4)
    const right = gain * Math.sin(((pan + 1) * Math.PI) / 4)
    for (let i = 0; i < count; i++) {
      const x = wave(i / RATE, i)
      dry[0][first + i] += x * left
      dry[1][first + i] += x * right
      wet[first + i] += x * gain * send
    }
  }
  const sin = (f, t) => Math.sin(2 * Math.PI * f * t)
  const pluck = (at, midi, gain, options) => {
    const f = hz(midi)
    voice(
      at,
      1.5,
      gain,
      (t) =>
        Math.min(1, t / 0.004) *
          Math.exp(-t * 4.2) *
          sin(f, t + 0.0009 * Math.exp(-t * 9) * sin(f * 2, t) * (440 / f)) +
        0.18 * Math.exp(-t * 11) * Math.min(1, t / 0.004) * sin(f * 2, t),
      { send: 0.45, ...options },
    )
  }
  const pad = (at, duration, midi, gain, pan) => {
    const f = hz(midi)
    voice(
      at,
      duration + 0.9,
      gain,
      (t) => {
        const envelope = Math.min(1, t / 0.7) * Math.min(1, Math.max(0, (duration + 0.9 - t) / 0.9))
        const drift = 1 + 0.12 * sin(0.21, t + midi)
        return (
          envelope *
          drift *
          (sin(f * 0.9985, t) +
            sin(f * 1.0016, t) +
            0.32 * sin(f * 2.001, t) +
            0.12 * sin(f * 3, t))
        )
      },
      { pan, send: 0.5 },
    )
  }

  for (let at = 0, n = 0; at < ending; at += bar * 2, n++) {
    const [root, notes] = progression[n % progression.length]
    const span = Math.min(bar * 2, ending - at)
    notes.forEach((note, i) => pad(at, span, note + key, 0.021, (i - 1.5) * 0.45))
    for (let b = 0; b < 8; b++) {
      const t = at + b * beat
      if (t > ending - beat) break
      const position = t / ending
      const full = n >= 1 && !(position > 0.52 && position < 0.6)
      if (full && b % 2 === 0)
        voice(
          t,
          0.32,
          0.3,
          (x) =>
            Math.exp(-x * 13) *
            Math.min(1, x / 0.003) *
            Math.sin(2 * Math.PI * (46 * x + 3.4 * (1 - Math.exp(-x * 34)))),
          { send: 0.02 },
        )
      if (full && b % 2 === 1) {
        let low = 0
        voice(t, 0.16, 0.05, (x) => ((low += 0.35 * (noise() - low)), Math.exp(-x * 30) * low), {
          pan: 0.1,
          send: 0.5,
        })
      }
      if (n >= 2 && full) {
        let old = 0
        voice(
          t + beat / 2,
          0.06,
          0.022,
          (x) => {
            const w = noise()
            const y = w - old
            old = w
            return Math.exp(-x * 70) * y
          },
          { pan: -0.25, send: 0.2 },
        )
      }
      if (n >= 1 && [0, 3, 5, 6].includes(b)) {
        const f = hz(root + key)
        voice(
          t,
          beat * 0.95,
          0.17,
          (x) =>
            Math.min(1, x / 0.012) *
            Math.min(1, Math.max(0, (beat * 0.95 - x) / 0.09)) *
            Math.exp(-x * 1.1) *
            (sin(f, x) + 0.28 * sin(f * 2, x) + 0.07 * sin(f * 3, x)),
          { send: 0.04 },
        )
      }
    }
    for (let half = 0; half < 2; half++)
      PATTERNS[pattern].forEach((step, i) => {
        const t = at + half * bar + (step * beat) / 4
        if (t < ending - 0.3)
          pluck(t, notes[(i * 2 + half + n) % notes.length] + 12 + key, 0.05 * (i % 2 ? 0.75 : 1), {
            pan: i % 2 ? 0.4 : -0.4,
          })
      })
  }
  // Last chord, held under the closing.
  const last = [41, 53, 57, 60, 64, 67].map((m) => m + key)
  last.forEach((m, i) =>
    i
      ? pad(ending, 2.4, m, 0.026, (i - 3) * 0.3)
      : voice(ending, 3, 0.2, (x) => Math.min(1, x / 0.02) * Math.exp(-x * 1.3) * sin(hz(m), x), {
          send: 0.1,
        }),
  )

  for (const cue of cues) {
    const [, notes] = chordAt(Math.min(cue.t, ending - 0.1))
    const tone = (i) => notes[i % notes.length] + 24 + key
    if (cue.type === 'tap')
      voice(
        cue.t,
        0.09,
        0.045,
        (x) => Math.exp(-x * 62) * Math.min(1, x / 0.001) * sin(hz(tone(0)) / 2, x),
        { send: 0.3 },
      )
    if (cue.type === 'scene') {
      let low = 0
      voice(
        cue.t - 0.12,
        0.6,
        0.05,
        (x) => {
          const k = Math.sin(Math.PI * Math.min(1, x / 0.6)) ** 2
          low += (0.03 + 0.1 * k) * (noise() - low)
          return k * low * 2
        },
        { send: 0.5 },
      )
    }
    if (cue.type === 'good')
      [1, 3].forEach((i, n) => pluck(cue.t + n * 0.09, tone(i) - 12, 0.06, { send: 0.7 }))
    if (cue.type === 'notice')
      [2, 1].forEach((i, n) => pluck(cue.t + n * 0.13, tone(i) - 12, 0.055, { send: 0.6 }))
    if (cue.type === 'logo' || cue.type === 'end')
      [0, 1, 2, 3].forEach((i) =>
        pluck(cue.t + i * 0.055, tone(i) - 12, 0.055, { pan: (i - 1.5) * 0.4, send: 0.8 }),
      )
  }

  // One room for everything: four combs and two all-passes per side.
  const room = (offset) => {
    const result = new Float32Array(length)
    for (const [size, feedback] of [
      [1557, 0.8],
      [1617, 0.79],
      [1491, 0.78],
      [1422, 0.77],
    ]) {
      const line = new Float32Array(size + offset)
      let p = 0
      let low = 0
      for (let i = 0; i < length; i++) {
        const y = line[p]
        low = y * 0.62 + low * 0.38
        line[p] = wet[i] + low * feedback
        result[i] += y * 0.25
        p = (p + 1) % line.length
      }
    }
    for (const size of [225, 556]) {
      const line = new Float32Array(size + offset)
      let p = 0
      for (let i = 0; i < length; i++) {
        const y = line[p]
        const x = result[i]
        line[p] = x + y * 0.5
        result[i] = y - x * 0.5
        p = (p + 1) % line.length
      }
    }
    return result
  }
  const rooms = [room(0), room(23)]
  let peak = 0
  const mix = [0, 1].map((side) => {
    const x = new Float32Array(length)
    for (let i = 0; i < length; i++) {
      const t = i / RATE
      const fade = Math.min(1, t / 0.25) * Math.min(1, (seconds - t) / 1.4)
      x[i] = Math.tanh((dry[side][i] + rooms[side][i] * 0.55) * 1.5) * Math.max(0, fade)
      peak = Math.max(peak, Math.abs(x[i]))
    }
    return x
  })
  const gain = 0.72 / peak
  const wav = Buffer.alloc(44 + length * 4)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + length * 4, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(2, 22)
  wav.writeUInt32LE(RATE, 24)
  wav.writeUInt32LE(RATE * 4, 28)
  wav.writeUInt16LE(4, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(length * 4, 40)
  for (let i = 0; i < length; i++)
    for (const side of [0, 1])
      wav.writeInt16LE(Math.round(mix[side][i] * gain * 32_767), 44 + i * 4 + side * 2)
  return wav
}
