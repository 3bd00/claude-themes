import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const BACKDROP = {
  plugin: 'firefly-meadow',
  component: 'Backdrop',
  requestId: 'backdrop',
  props: {
    scene: 'firefly-meadow',
    plugin: 'firefly-meadow',
    glass: { blur: 18, tint: '#0a1124', opacity: 0.74 },
    overrideColorScheme: 'dark',
  },
} as const

// Each lit firefly draws one bright core.
const fireflies = (svg: string) => (svg.match(/fill="#fbffd2"/g) ?? []).length

function engine(on: On, percent?: number, stored: Record<string, unknown> = {}) {
  const clock = mock.clock(on, { now: 1_800_000_000_000 })
  // The mod's own store, kept in memory so a test can read what it wrote.
  const store: Record<string, unknown> = { ...stored }
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = e.value

    return { value: undefined }
  })
  const themes: unknown[] = []
  on('theme.set', (_, e) => {
    themes.push(e)

    return { value: { isDrawn: true, requestId: 'theme' } }
  })
  on('command.register', () => ({ value: { command: 'fireflies' } }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 200_000, ...(percent === undefined ? {} : { percent, tokens: percent * 2000 }) },
      rateLimits: [],
    },
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))

  return { clock, themes, store }
}

async function drawn($: Engine, surface: 'desktop' | 'mobile' = 'desktop') {
  const ui = await $.ui.mount({ ...BACKDROP, surface })
  const svg = await ui.find({ type: 'Svg' })
  await ui.unmount()

  return { source: String(svg?.props.source ?? ''), alt: String(svg?.props.alt ?? '') }
}

const run = ($: Engine, args = '') =>
  $.command.run({
    command: 'fireflies',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })

const measure = (percent: number | undefined) => ({
  context: { window: 200_000, ...(percent === undefined ? {} : { percent }) },
  rateLimits: [],
  changed: ['context' as const],
})

test('a fresh conversation has five fireflies, on desktop and mobile', async ($, on) => {
  const { themes } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(themes.length).toBe(1)
  expect(themes[0]).toMatchObject({ backdrop: { scene: 'firefly-meadow' }, overrideColorScheme: 'dark' })

  for (const surface of ['desktop', 'mobile'] as const) {
    const { source, alt } = await drawn($, surface)
    expect(fireflies(source)).toBe(5)
    expect(alt).toBe('A night meadow with 5 fireflies drifting over the grass')
    expect(source.length).toBeLessThan(131_072)
  }
})

test('more fireflies fade in as the context fills, up to sixty', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(10_000)

  await $.session.measure(measure(40))
  let { source } = await drawn($)
  expect(fireflies(source)).toBe(31)
  // The 26 new ones fade in; the first five, long lit, do not.
  expect((source.match(/class="fi"/g) ?? []).length).toBe(26)

  await clock.advance(10_000)
  await $.session.measure(measure(92))
  ;({ source } = await drawn($))
  expect(fireflies(source)).toBe(60)
  expect(source.length).toBeLessThan(131_072)
})

test('after a compact the extra fireflies fade out, then leave', async ($, on) => {
  const { clock } = engine(on, 85)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(fireflies((await drawn($)).source)).toBe(60)

  await clock.advance(10_000)
  await $.session.measure(measure(undefined))
  let { source } = await drawn($)
  expect((source.match(/class="fo"/g) ?? []).length).toBe(55)

  await clock.advance(5_000)
  ;({ source } = await drawn($))
  expect(fireflies(source)).toBe(5)
  expect(source).not.toContain('class="fo"')
})

test('/fireflies pauses, turns off and resumes, and remembers it', async ($, on) => {
  const { clock, store } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(10_000)

  let out = await run($, 'pause')
  expect(out.text).toContain('paused')
  expect((await drawn($)).source).toContain('class="paused"')
  expect(store.mode).toBe('paused')

  out = await run($, 'off')
  expect(out.text).toContain('off')
  expect(fireflies((await drawn($)).source)).toBe(0)

  out = await run($, 'شغّل')
  expect(out.text).toContain('on')
  const { source } = await drawn($)
  expect(fireflies(source)).toBe(5)
  expect(source).not.toContain('class="paused"')

  // No word toggles between drifting and paused.
  out = await run($)
  expect(out.text).toContain('paused')
  out = await run($)
  expect(out.text).toContain('drifting')
  expect(store.mode).toBe('on')
})

test('a paused meadow stays paused in the next session, fireflies visible', async ($, on) => {
  engine(on, undefined, { mode: 'paused' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const { source } = await drawn($)
  expect(source).toContain('class="paused"')
  expect(fireflies(source)).toBe(5)
  // None is frozen at the start of a fade-in, where it would be invisible.
  expect(source).not.toContain('class="fi"')
})

test('the terminal and editors are left to the engine', async ($, on) => {
  engine(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine</Text>
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'vscode' })
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})
