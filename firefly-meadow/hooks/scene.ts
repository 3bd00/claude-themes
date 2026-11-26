// The night meadow, drawn as one SVG. Pure: the same Meadow always gives the
// same markup, so a redraw for any other reason leaves the frame alone.
//
// Every animation's phase is taken from the scene's clock (`m.at`) through a
// negative animation-delay. A redraw (more fireflies, a pause) restarts the
// document, and each firefly picks up where it already was instead of
// jumping back to the start of its loop.

import type { Meadow } from '../types'

export const MAX_FIREFLIES = 60
export const FADE_MS = 4000

const W = 1600
const H = 1000
const HORIZON = 690

// A small seeded generator, so each firefly, star and blade keeps its place.
function rng(seed: number): () => number {
  let a = seed >>> 0

  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const n1 = (v: number) => Math.round(v * 10) / 10
const n0 = (v: number) => Math.round(v)
const sec = (ms: number) => String(Math.round(ms) / 1000)

// Light on CPU and battery: every animation moves in small steps on one
// shared beat of TICK_MS, so the page changes only ten times a second, all at
// once, and the browser can skip the frames in between. The motion is slow
// enough (well under a pixel a step) that it still reads as smooth.
const TICK_MS = 100
const WANDER_POINTS = 8
const PULSE_POINTS = 4

/** Rounds a duration to a whole number of `unit`s, at least one. */
const snap = (ms: number, unit: number) => Math.max(unit, Math.round(ms / unit) * unit)

/** Rounds a time to the nearest beat. */
const onBeat = (ms: number) => Math.round(ms / TICK_MS) * TICK_MS

/** Where a loop of `periodMs` stands at scene time `t`, as a CSS delay on the beat. */
const phase = (t: number, periodMs: number) => `-${sec(onBeat(((t % periodMs) + periodMs) % periodMs) % periodMs)}s`

/** A stepped animation's inline timing: its duration, phase, and one step a beat. */
const timing = (durationMs: number, delay: string, segments: number) =>
  `animation-duration:${sec(durationMs)}s;animation-delay:${delay};animation-timing-function:steps(${Math.round(durationMs / segments / TICK_MS)})`

type Fly = {
  x: number
  y: number
  sx: number
  s: number
  wander: number
  driftMs: number
  pulseMs: number
}

function fly(i: number): Fly {
  const r = rng(9001 + i * 7919)
  // The first fireflies stay nearer the middle, so a narrow phone still sees
  // a few; later ones spread out to the edges.
  const spread = 900 + 600 * (i / (MAX_FIREFLIES - 1))
  const x = W / 2 + (r() - 0.5) * spread
  const y = 330 + r() * 550
  const depth = (y - 330) / 550

  return {
    x,
    y,
    sx: r() < 0.5 ? -1 : 1,
    s: 0.7 + 0.5 * depth + (r() - 0.5) * 0.15,
    wander: Math.floor(r() * 6),
    driftMs: snap(18000 + r() * 20000, WANDER_POINTS * TICK_MS),
    pulseMs: snap(2600 + r() * 3200, PULSE_POINTS * TICK_MS),
  }
}

const FLIES: readonly Fly[] = Array.from({ length: MAX_FIREFLIES }, (_, i) => fly(i))

// Six slow, closed wander loops of eight points round a wobbly ellipse; each
// firefly takes one, maybe mirrored. Each starts and ends where it stands.
const WANDERS: readonly (readonly [number, number])[][] = Array.from({ length: 6 }, (_, k) => {
  const r = rng(500 + k)
  const rx = 16 + r() * 16
  const ry = 12 + r() * 14
  const tilt = r() * Math.PI
  const at = (j: number): [number, number] => {
    const a = (2 * Math.PI * j) / WANDER_POINTS
    const wob = j === 0 ? 1 : 0.8 + r() * 0.4
    const ex = rx * Math.cos(a) * wob
    const ey = ry * Math.sin(a) * wob

    return [ex * Math.cos(tilt) - ey * Math.sin(tilt), ex * Math.sin(tilt) + ey * Math.cos(tilt)]
  }
  const [x0, y0] = at(0)

  return Array.from({ length: WANDER_POINTS }, (_, j) => {
    const [x, y] = at(j)

    return [n1(x - x0), n1(y - y0)] as const
  })
})

const wanderCss = WANDERS.map(
  (pts, k) =>
    `@keyframes w${k}{` +
    pts.map(([x, y], j) => `${(100 * j) / WANDER_POINTS}%{transform:translate(${x}px,${y}px)}`).join('') +
    '100%{transform:translate(0px,0px)}}',
).join('')

// An eased rise from dim to bright, drawn as a few straight pieces.
const PULSE = [0.28, 0.42, 0.66, 0.88, 1]

const STYLE =
  wanderCss +
  `@keyframes p{${PULSE.map((o, j) => `${(100 * j) / PULSE_POINTS}%{opacity:${o}}`).join('')}}` +
  '@keyframes fi{0%{opacity:0}50%{opacity:.7}100%{opacity:1}}' +
  '@keyframes fo{0%{opacity:1}50%{opacity:.3}100%{opacity:0}}' +
  WANDERS.map((_, k) => `.w${k}{animation:w${k} 20s infinite}`).join('') +
  '.p{animation:p 3s infinite alternate}' +
  `.fi{animation:fi ${FADE_MS}ms both}` +
  `.fo{animation:fo ${FADE_MS}ms both}` +
  '.paused g{animation-play-state:paused}' +
  '@media (prefers-reduced-motion: reduce){g{animation:none!important}}'

function stars(): string {
  const r = rng(424242)
  let out = ''

  for (let i = 0; i < 70; i++) {
    const y = Math.pow(r(), 1.6) * (HORIZON - 120)
    const x = r() * W
    const size = 0.6 + r() * 1.1
    const o = 0.12 + r() * 0.38 * (1 - y / HORIZON)
    out += `<circle cx="${n0(x)}" cy="${n0(y)}" r="${n1(size)}" opacity="${o.toFixed(2)}"/>`
  }

  return `<g fill="#e6ebff">${out}</g>`
}

// Grass as narrow strips of blades, one path each, so a firefly that moves
// repaints only the strips near it.
const STRIPS = 12

function blades(seed: number, count: number, minH: number, maxH: number, minW: number, maxW: number, fill: string): string {
  const r = rng(seed)
  const strips: string[] = Array.from({ length: STRIPS }, () => '')

  for (let i = 0; i < count; i++) {
    const x = -30 + r() * (W + 60)
    const w = minW + r() * (maxW - minW)
    const h = minH + Math.pow(r(), 1.3) * (maxH - minH)
    const lean = (r() - 0.5) * h * 0.45
    const tipX = x + w / 2 + lean
    const tipY = H - h
    const strip = Math.min(STRIPS - 1, Math.max(0, Math.floor(((x + 30) / (W + 60)) * STRIPS)))
    strips[strip] +=
      `M${n0(x)} ${H}` +
      `Q${n1(x + lean * 0.25)} ${n0(H - h * 0.55)} ${n1(tipX)} ${n0(tipY)}` +
      `Q${n1(x + w + lean * 0.3)} ${n0(H - h * 0.5)} ${n0(x + w)} ${H}Z`
  }

  return `<g fill="${fill}">${strips.map(d => `<path d="${d}"/>`).join('')}</g>`
}

function seedHeads(seed: number, count: number): string {
  const r = rng(seed)
  let stems = ''
  let heads = ''

  for (let i = 0; i < count; i++) {
    const x = 20 + r() * (W - 40)
    const h = 170 + r() * 150
    const lean = (r() - 0.5) * 70
    const tx = x + lean
    const ty = H - h
    stems += `M${n0(x)} ${H}Q${n1(x + lean * 0.2)} ${n0(H - h * 0.6)} ${n1(tx)} ${n0(ty)}`
    heads += `<ellipse cx="${n1(tx)}" cy="${n0(ty - 9)}" rx="3.2" ry="11" transform="rotate(${n0(lean / 4)} ${n1(tx)} ${n0(ty)})"/>`
  }

  return (
    `<path d="${stems}" fill="none" stroke="#04100a" stroke-width="2.2" stroke-linecap="round"/>` +
    `<g fill="#04100a">${heads}</g>`
  )
}

function hills(): string {
  const r = rng(77)
  let d = `M0 ${H}L0 ${HORIZON - 10}`
  const steps = 16

  for (let i = 1; i <= steps; i++) {
    const x = (W * i) / steps
    const y = HORIZON - 6 - r() * 34
    const cx = x - W / steps / 2
    d += `Q${n0(cx)} ${n0(y - 14 - r() * 10)} ${n0(x)} ${n0(y)}`
  }

  return d + `L${W} ${H}Z`
}

// The parts that never change, built once.
const STILL =
  '<defs>' +
  `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="${HORIZON + 20}" gradientUnits="userSpaceOnUse">` +
  '<stop offset="0" stop-color="#040919"/>' +
  '<stop offset=".45" stop-color="#091331"/>' +
  '<stop offset=".82" stop-color="#0f1f48"/>' +
  '<stop offset="1" stop-color="#172b5c"/>' +
  '</linearGradient>' +
  `<linearGradient id="field" x1="0" y1="${HORIZON - 20}" x2="0" y2="${H}" gradientUnits="userSpaceOnUse">` +
  '<stop offset="0" stop-color="#0d241a"/>' +
  '<stop offset=".5" stop-color="#0a1d13"/>' +
  '<stop offset="1" stop-color="#06140c"/>' +
  '</linearGradient>' +
  '<radialGradient id="halo">' +
  '<stop offset="0" stop-color="#f7ff9e" stop-opacity=".95"/>' +
  '<stop offset=".18" stop-color="#e4f36b" stop-opacity=".6"/>' +
  '<stop offset=".5" stop-color="#c3dd4c" stop-opacity=".2"/>' +
  '<stop offset="1" stop-color="#b3d043" stop-opacity="0"/>' +
  '</radialGradient>' +
  '</defs>' +
  `<rect width="${W}" height="${H}" fill="url(#sky)"/>` +
  stars() +
  `<path d="${hills()}" fill="#0b1c26"/>` +
  `<rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="url(#field)"/>` +
  blades(11, 260, 50, 150, 5, 12, '#0b2016')

const FRONT =
  blades(23, 190, 90, 270, 6, 15, '#05120b') +
  seedHeads(37, 16) +
  `<rect y="${H - 14}" width="${W}" height="14" fill="#05120b"/>`

function firefly(i: number, t: number, fade: string): string {
  const f = FLIES[i]!

  return (
    `<g transform="translate(${n1(f.x)} ${n1(f.y)}) scale(${f.sx * f.s} ${f.s})"${fade}>` +
    `<g class="w${f.wander}" style="${timing(f.driftMs, phase(t, f.driftMs), WANDER_POINTS)}">` +
    `<g class="p" style="${timing(f.pulseMs, phase(t, f.pulseMs * 2), PULSE_POINTS)}">` +
    '<circle r="22" fill="url(#halo)"/>' +
    '<circle r="2.3" fill="#fbffd2"/>' +
    '</g></g></g>'
  )
}

/** A fade's timing, `ageMs` into it, stepped on the same beat. */
const fadeTiming = (ageMs: number) =>
  `animation-delay:-${sec(onBeat(Math.max(0, ageMs)))}s;animation-timing-function:steps(${Math.round(FADE_MS / 2 / TICK_MS)})`

function fireflies(m: Meadow): string {
  if (m.mode === 'off') {
    return ''
  }

  const t = m.at
  let out = ''

  for (let i = 0; i < Math.min(m.count, MAX_FIREFLIES); i++) {
    const age = t - (m.bornAt[i] ?? -Infinity)
    const fade = age < FADE_MS ? ` class="fi" style="${fadeTiming(age)}"` : ''
    out += firefly(i, t, fade)
  }

  const fading = m.fading

  if (fading !== null && t - fading.since < FADE_MS) {
    const age = Math.max(0, t - fading.since)

    for (let i = m.count; i < Math.min(fading.upTo, MAX_FIREFLIES); i++) {
      out += firefly(i, t, ` class="fo" opacity="0" style="${fadeTiming(age)}"`)
    }
  }

  return `<g${m.mode === 'paused' ? ' class="paused"' : ''}>${out}</g>`
}

export function buildScene(m: Meadow): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">` +
    `<style>${STYLE}</style>` +
    STILL +
    fireflies(m) +
    FRONT +
    '</svg>'
  )
}

export function describeScene(m: Meadow): string {
  if (m.mode === 'off') {
    return 'A quiet night meadow under a midnight-blue sky'
  }

  const still = m.mode === 'paused' ? ', resting still' : ' drifting over the grass'

  return `A night meadow with ${m.count} fireflies${still}`
}
