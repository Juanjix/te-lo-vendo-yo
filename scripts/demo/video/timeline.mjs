import { readFileSync } from 'node:fs'

/** Turns a storyboard into the exact state of every frame. No randomness, no clocks. */
export const FPS = 30
const PUSH = 0.42
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = (x) => ((x = clamp(x)), x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const mix = (a, b, k) => a + (b - a) * k

const LAYOUTS = {
  vertical: {
    size: [1080, 1920],
    phone: {
      text: { x: 70, y: 84, w: 940 },
      eyebrow: 36,
      title: 104,
      sub: 32,
      pill: { size: 24, right: 1010, y: 78 },
      screen: { x: 206, y: 440, w: 668, h: 1446, radius: 62, bezel: 16, touch: true },
    },
    card: {
      text: { x: 70, y: 720, w: 940 },
      eyebrow: 40,
      title: 124,
      sub: 32,
      pill: { size: 24, right: 1010, y: 78 },
    },
  },
  horizontal: {
    size: [1920, 1080],
    phone: {
      text: { x: 150, y: 330, w: 860 },
      eyebrow: 32,
      title: 104,
      sub: 36,
      pill: { size: 24, x: 150, y: 960 },
      screen: { x: 1220, y: 48, w: 455, h: 984, radius: 52, bezel: 14, touch: true },
    },
    card: {
      text: { x: 150, y: 350, w: 1620 },
      eyebrow: 38,
      title: 150,
      sub: 36,
      pill: { size: 24, x: 150, y: 960 },
    },
    desk: {
      text: { x: 160, y: 34, w: 1300 },
      eyebrow: 26,
      title: 66,
      sub: 28,
      subAside: { x: 1150, y: 82, w: 610 },
      pill: { size: 20, right: 1760, y: 34 },
      screen: { x: 160, y: 168, w: 1600, h: 900, radius: 16, bezel: 0, touch: false },
    },
  },
}

export function buildTimeline(board, film) {
  const layout = LAYOUTS[board.format]
  let start = 0
  let text = { since: 0 }
  const scenes = board.scenes.map((raw) => {
    const s = { ...raw, start }
    if (s.logo || s.card || s.money) {
      s.seconds = s.fit
      text =
        s.card || s.money
          ? { eyebrow: s.eyebrow, title: s.title, sub: '', since: start }
          : { since: start }
    } else {
      s.meta = JSON.parse(readFileSync(`${film}/${s.clip}.json`, 'utf8'))
      s.from = momentOf(s, s.from) ?? 0.45
      s.to = Math.min(momentOf(s, s.to) ?? Infinity, s.meta.seconds - 0.1)
      s.freeze = s.freeze ?? 0
      s.speed = (s.to - s.from) / (s.fit - s.freeze)
      s.seconds = s.fit
      s.device = s.meta.mobile || s.meta.width < 1000 ? 'phone' : 'desk'
      const at = (t) => (t - s.from) / s.speed
      const inside = s.meta.events.map((e) => ({ ...e, t: at(e.t) }))
      s.moves = inside.filter((e) => e.type === 'move' && e.t < s.seconds)
      s.taps = inside.filter((e) => e.type === 'tap' && e.t > 0 && e.t < s.seconds)
      s.rings = (s.rings ?? []).map((ring) => {
        const [name, seconds] = Array.isArray(ring) ? ring : [ring, 2.4]
        const mark = inside.find((e) => e.type === 'mark' && e.name === name && e.t > -1)
        if (!mark) throw new Error(`${s.clip}: no hay una marca «${name}»`)
        const next = inside.find((e) => e.type === 'move' && e.t > mark.t)?.t ?? Infinity
        return { ...mark, end: Math.min(mark.t + seconds, next - 0.05, s.seconds - 0.35) }
      })
      s.camera = cameraOf(s)
      if (s.title !== undefined)
        text = { eyebrow: s.eyebrow, title: s.title, sub: s.sub, since: start }
    }
    s.text = text
    start += s.seconds
    return s
  })
  scenes.forEach((s, i) => {
    s.prev = scenes[i - 1]
    s.next = scenes[i + 1]
  })
  return {
    size: layout.size,
    layout,
    scenes,
    seconds: start,
    frames: Math.round(start * FPS),
    /** RFC-006.1 onwards: the demo mark never leaves the screen, cards and logo included. */
    badge: board.badge ?? null,
  }
}

function momentOf(s, value) {
  if (typeof value !== 'string') return value
  const [, name, offset] = /^(.*?)([+-][\d.]+)?$/.exec(value)
  const mark = s.meta.events.find((e) => e.type === 'mark' && e.name === name)
  if (!mark) throw new Error(`${s.clip}: no hay una marca «${name}»`)
  return Math.max(0.3, mark.t + Number(offset ?? 0))
}

/** Slow zooms towards what matters, always back to the whole screen before the scene ends. */
function cameraOf(s) {
  const { width, height } = s.meta
  const whole = { x: width / 2, y: height / 2, k: 1 }
  const targets = [{ t: -9, ...whole }]
  if (s.follow)
    for (const m of s.moves)
      targets.push({ t: Math.max(0.1, m.t - 0.25), x: m.x, y: m.y, k: s.follow })
  for (const r of s.rings) {
    const k = Math.max(
      1,
      Math.min(
        s.zoom ?? (width < 1000 ? 1.12 : 1.45),
        (width * 0.94) / r.width,
        (height * 0.9) / r.height,
      ),
    )
    targets.push({ t: r.t - 0.35, x: r.x + r.width / 2, y: r.y + r.height / 2, k })
    if (!s.follow) targets.push({ t: r.end, ...whole })
  }
  targets.push({ t: s.seconds - 0.75, ...whole })
  return targets.filter((c) => c.t <= s.seconds - 0.7).sort((a, b) => a.t - b.t)
}
function cameraAt(s, t) {
  let now = s.camera[0]
  for (const next of s.camera.slice(1)) {
    const k = ease((t - next.t) / 0.7)
    if (k <= 0) break
    now = { x: mix(now.x, next.x, k), y: mix(now.y, next.y, k), k: mix(now.k, next.k, k) }
  }
  return now
}
function pointerAt(s, t, touch) {
  const i = s.moves.findLastIndex((m) => m.t <= t)
  if (i < 0) return null
  const [m, before] = [s.moves[i], s.moves[i - 1]]
  if (touch && m.t < 0) return null // that tap belongs to the previous scene
  const k = touch ? 1 : ease((t - m.t) / 0.38)
  const from = before ?? { x: m.x + 160, y: m.y + 120 }
  const tap = s.taps.findLast((e) => e.t >= m.t && e.t <= t + 0.12)
  const since = tap ? t - tap.t : -1
  if (touch && since > 0.45) return null
  return {
    x: mix(from.x, m.x, k),
    y: mix(from.y, m.y, k),
    a: clamp((t - m.t) / 0.15),
    down: tap ? clamp(1 - Math.abs(since) / 0.15) : 0,
    press: since > 0 ? clamp(since / 0.45) : 0,
  }
}

export function frameAt(timeline, index) {
  const time = index / FPS
  const s = timeline.scenes.findLast((x) => x.start <= time + 1e-6)
  const t = time - s.start
  const { layout } = timeline
  const badge = timeline.badge
  const always = badge ? 1 : 0
  if (s.logo)
    return {
      scene: s,
      state: {
        badge,
        text: { age: 0, left: 0 },
        layout: layout.phone,
        pill: always,
        show: 0,
        device: 'none',
        logo: {
          age: t,
          a: clamp((s.seconds - t) / (s.next ? 0.3 : 0.01)),
          foot: s.foot,
          end: Boolean(s.foot),
        },
      },
    }
  if (s.card || s.money) {
    const l = layout.card
    return {
      scene: s,
      state: {
        badge,
        text: s.money ? { age: 0, left: 0 } : { ...s.text, age: t, left: s.seconds - t },
        layout: l,
        pill: always,
        show: 0,
        device: 'none',
        logo: null,
        money: s.money && {
          eyebrow: s.eyebrow,
          title: s.title,
          rows: s.money,
          foot: s.foot ?? '',
          age: t,
          left: s.seconds - t,
        },
      },
    }
  }
  const l = layout[s.device]
  const same = s.prev?.device === s.device
  const nextSame = s.next?.device === s.device
  const shared = s.next && s.next.text === s.text
  const scale = l.screen.w / s.meta.width
  const camera = cameraAt(s, t)
  const ring = s.rings.find((r) => t >= r.t && t <= r.end)
  const pointer = pointerAt(s, t, l.screen.touch)
  const px = (o) => o && { ...o, x: o.x * scale, y: o.y * scale }
  return {
    scene: s,
    local: Math.round(t * FPS),
    state: {
      badge,
      text: { ...s.text, age: time - s.text.since, left: shared ? 9 : s.seconds - t },
      layout: l,
      device: s.device,
      screen: l.screen,
      show: Math.min(same ? 1 : ease(t / 0.5), nextSame ? 1 : ease((s.seconds - t) / 0.35)),
      pill: badge
        ? 1
        : Math.min(same ? 1 : clamp(t / 0.5), nextSame ? 1 : clamp((s.seconds - t) / 0.3)),
      push: same && !s.cut ? ease(t / PUSH) : 1,
      zoom: { ...px(camera), k: camera.k },
      ring: ring && {
        ...px(ring),
        w: ring.width * scale,
        h: ring.height * scale,
        a: Math.min(ease((t - ring.t) / 0.3), ease((ring.end - t) / 0.25)),
      },
      pointer: px(pointer),
      logo: null,
    },
  }
}

/** When each line of a money card starts counting, in seconds from the start of the card. */
export const MONEY_AT = (i) => 0.9 + i * 1.5

/** Moments the soundtrack accompanies. */
export function cues(timeline) {
  const list = []
  for (const s of timeline.scenes) {
    if (s.card) list.push({ t: s.start, type: 'scene' })
    else if (s.money) {
      list.push({ t: s.start, type: 'scene' })
      s.money.forEach((_, i) => list.push({ t: s.start + MONEY_AT(i) + 1.1, type: 'good' }))
    } else if (s.logo) list.push({ t: s.start + 0.2, type: s.next ? 'logo' : 'end' })
    else {
      if (s.title !== undefined) list.push({ t: s.start, type: 'scene' })
      s.taps.forEach((e) => list.push({ t: s.start + e.t, type: 'tap' }))
      s.rings.forEach((r) =>
        list.push({ t: s.start + r.t, type: r.name === 'advice' ? 'notice' : 'good' }),
      )
    }
  }
  return list.sort((a, b) => a.t - b.t)
}
