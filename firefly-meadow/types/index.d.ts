/** How the fireflies move: drifting, frozen where they are, or gone. */
export type FireflyMode = 'on' | 'paused' | 'off'

/** Fireflies past the lit ones, fading out after the context shrank. */
export type FireflyFading = { upTo: number; since: number }

/**
 * Everything the backdrop is drawn from. Times are on the scene's clock, in
 * ms: the wall clock minus `offset`, which grows by every pause, so that a
 * resumed scene carries on from where it froze.
 */
export type Meadow = {
  mode: FireflyMode
  /** Fireflies lit: firefly i is lit while i < count. */
  count: number
  /** When each lit firefly began to fade in. */
  bornAt: number[]
  fading: FireflyFading | null
  offset: number
  /** The wall clock when a pause (or off) began; null while moving. */
  pausedAt: number | null
  /** The moment the drawing's animation phases are taken from. */
  at: number
}

declare module 'claude-code' {
  interface PluginState {
    'firefly-meadow': { meadow: Shaped<Meadow> }
  }
}
