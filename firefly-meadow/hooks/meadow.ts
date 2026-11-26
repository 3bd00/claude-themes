// How the meadow's state moves: pure functions of the state and the wall
// clock, so the hooks stay small and the tests can check them directly.

import type { FireflyMode, Meadow } from '../types'
import { FADE_MS, MAX_FIREFLIES } from './scene'

export const MIN_FIREFLIES = 5
/** The context fill at which the meadow is at its fullest. */
const FULL_AT_PERCENT = 85

export const EMPTY: Meadow = {
  mode: 'on',
  count: 0,
  bornAt: [],
  fading: null,
  offset: 0,
  pausedAt: null,
  at: 0,
}

/** About 5 fireflies in a fresh conversation, about 60 when it's nearly full. */
export function countFor(percent: number | undefined): number {
  const share = Math.min(1, Math.max(0, (percent ?? 0) / FULL_AT_PERCENT))

  return Math.round(MIN_FIREFLIES + (MAX_FIREFLIES - MIN_FIREFLIES) * share)
}

/** The scene's clock: stands still while paused or off. */
export function sceneTime(m: Meadow, wall: number): number {
  return (m.pausedAt ?? wall) - m.offset
}

export function withCount(m: Meadow, target: number, wall: number): Meadow {
  const count = Math.min(MAX_FIREFLIES, Math.max(0, Math.round(target)))
  const t = sceneTime(m, wall)

  if (count === m.count) {
    return m
  }

  if (count > m.count) {
    const bornAt = m.bornAt.slice(0, m.count)

    for (let i = m.count; i < count; i++) {
      bornAt[i] = t
    }
    // Those still fading out past the new count keep fading.
    const fading = m.fading !== null && m.fading.upTo > count ? m.fading : null

    return { ...m, count, bornAt, fading, at: t }
  }

  return {
    ...m,
    count,
    bornAt: m.bornAt.slice(0, count),
    fading: { upTo: m.count, since: t },
    at: t,
  }
}

/** Drops the fireflies that have finished fading out. */
export function withoutFaded(m: Meadow, since: number, wall: number): Meadow {
  if (m.fading === null || m.fading.since !== since) {
    return m
  }

  return { ...m, fading: null, at: sceneTime(m, wall) }
}

export function withMode(m: Meadow, mode: FireflyMode, wall: number): Meadow {
  if (mode === m.mode) {
    return m
  }

  if (mode === 'on') {
    const offset = m.pausedAt === null ? m.offset : m.offset + (wall - m.pausedAt)
    const moving: Meadow = { ...m, mode, offset, pausedAt: null }
    const t = sceneTime(moving, wall)
    // Back from off: every firefly fades in again rather than popping in.
    const bornAt = m.mode === 'off' ? m.bornAt.map(() => t) : m.bornAt

    return { ...moving, bornAt, at: t }
  }

  const stopped: Meadow = { ...m, mode, pausedAt: m.pausedAt ?? wall }
  const t = sceneTime(stopped, wall)
  // Frozen fireflies are shown whole: one caught at the start of its fade-in
  // would otherwise stay invisible until the meadow moves again.
  const bornAt = mode === 'paused' ? m.bornAt.map(b => Math.min(b, t - FADE_MS)) : m.bornAt

  return { ...stopped, bornAt, at: t }
}

/** What a typed argument asks for: a mode, a toggle, the status, or unknown. */
export function parseArgs(args: string): FireflyMode | 'toggle' | 'status' | undefined {
  // Arabic words may carry a shadda or other marks; read them without.
  const word = args
    .trim()
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')

  if (word === '') {
    return 'toggle'
  }
  if (['on', 'start', 'resume', 'play', 'شغل', 'كمل'].includes(word)) {
    return 'on'
  }
  if (['pause', 'stop', 'freeze', 'وقف', 'وكف', 'وگف'].includes(word)) {
    return 'paused'
  }
  if (['off', 'hide', 'طفي', 'سكر'].includes(word)) {
    return 'off'
  }
  if (['status', 'شنو', 'حالة'].includes(word)) {
    return 'status'
  }

  return undefined
}

export function describeMode(m: Meadow): string {
  switch (m.mode) {
    case 'on':
      return `Fireflies on: ${m.count} drifting. (اليراعات شغالة)`
    case 'paused':
      return `Fireflies paused: ${m.count} resting still. (اليراعات واكفة)`
    case 'off':
      return 'Fireflies off: just the quiet meadow. (اليراعات مطفية)'
  }
}
