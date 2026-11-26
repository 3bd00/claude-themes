import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs, ThemeStyle } from 'claude-code'

import type { FireflyMode, Meadow } from '../types'
import { makeColors } from './make-colors.js'
import { countFor, describeMode, EMPTY, parseArgs, withCount, withMode, withoutFaded } from './meadow'
import { buildScene, describeScene, FADE_MS } from './scene'

const SCENE = 'firefly-meadow'
const MODE_KEY = 'mode'

// Change the shape tag when Meadow's fields change: an older value is then
// read as absent instead of misread.
const meadow = atom({ plugin: 'firefly-meadow', key: 'meadow' } as const, EMPTY, { shape: 'meadow-1' })

// Midnight-blue surfaces, soft cream words, firefly gold for accents, buttons
// and links, and moss green for the quieter parts.
const { theme, problems } = makeColors({
  label: 'Firefly meadow',
  only: 'dark',
  roles: {
    accent: { seed: '#f2c14e', fillShade: 400 },
    danger: '#e2725f',
    success: '#8fae6b',
    warning: '#e8893d',
    pro: '#a993dc',
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a1124',
        'surface-1': '#0f1830',
        'surface-2': '#141e3a',
        'surface-3': '#162040',
        'text-primary': '#f7efdc',
        'text-secondary': '#e1d7c0',
        'text-muted': '#b3c0a2',
      },
    },
    git: { added: '#9dbd78', removed: '#ec7f6b', modified: '#f2c14e' },
  },
})

const LOOK: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  // The panels over the meadow are frosted deep blue, so the fireflies glow
  // softly behind the words instead of competing with them.
  backdrop: { scene: SCENE, glass: { blur: 18, tint: '#0a1124', opacity: 0.74 } },
}

// Solid backgrounds under every styled row keep the words crisp over the
// backdrop, Arabic included; type sizes and fonts stay the person's own.
const STYLE: ThemeStyle = {
  UserMessage: {
    color: '#f7efdc',
    backgroundColor: '#1c3024',
    borderColor: '#38563f',
    borderWidth: 1,
    radius: 14,
  },
  ToolUse: {
    color: '#e1d7c0',
    backgroundColor: '#111b34',
    borderColor: '#2b4434',
    borderWidth: 1,
    radius: 8,
  },
}

async function setMode($: EngineInterface, mode: FireflyMode): Promise<Meadow> {
  const wall = await $.clock.now()
  const next = await update($, meadow, m => withMode(m, mode, wall))
  await $.store.set(MODE_KEY, mode)

  return next
}

async function setCount($: EngineInterface, percent: number | undefined): Promise<void> {
  const wall = await $.clock.now()
  const next = await update($, meadow, m => withCount(m, countFor(percent), wall))
  const fading = next.fading

  if (fading !== null) {
    // Once they've faded, take them out of the drawing for good.
    $.clock.after(FADE_MS + 500, () => {
      void $.clock.now().then(now => update($, meadow, m => withoutFaded(m, fading.since, now)))
    })
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.log(unpainted)
    }

    try {
      await $.theme.set({ ...LOOK, style: STYLE })
    } catch (error) {
      // An older app that takes no `style`: keep the colors and the meadow.
      $.ui.log(String(error))
      await $.theme.set(LOOK)
    }

    await $.command.register({
      name: 'fireflies',
      description: 'Fireflies in the meadow: on, pause or off (no word toggles pause)',
      argumentHint: '[on|pause|off]',
      aliases: ['firefly'],
      immediate: true,
    })

    const stored = await $.store.get(MODE_KEY)
    const mode: FireflyMode = stored === 'paused' || stored === 'off' ? stored : 'on'
    const wall = await $.clock.now()
    const { context } = await $.session.usage()
    const target = countFor(context.percent)

    await update($, meadow, m => {
      // A reload keeps the meadow as it was; a new session starts it.
      const fresh = m.count === 0 ? { ...EMPTY, offset: 0, at: wall } : m

      return withMode(withCount(fresh, target, wall), mode, wall)
    })

    return next(e)
  })

  // After each turn: more fireflies as the context window fills, fewer again
  // after a compact or /clear.
  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('context')) {
      await setCount($, e.context.percent)
    }

    return next(e)
  })

  on('command.run', { command: 'fireflies' }, async ($, e) => {
    const asked = parseArgs(e.args)
    const current = await read($, meadow)

    if (asked === undefined) {
      return {
        text: 'Try /fireflies on, /fireflies pause or /fireflies off. ' + describeMode(current),
        isTextDisplayOnly: true,
      }
    }

    if (asked === 'status') {
      return { text: describeMode(current), isTextDisplayOnly: true }
    }

    const mode: FireflyMode = asked === 'toggle' ? (current.mode === 'on' ? 'paused' : 'on') : asked
    const now = await setMode($, mode)

    return { text: describeMode(now), isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.props.scene !== SCENE || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)
    const m = await read($, meadow)

    return <Svg source={buildScene(m)} alt={describeScene(m)} isInteractive />
  })

  // A right-click on the conversation (not on a link, code or a selection)
  // offers pausing or resuming the fireflies.
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    if (e.props.link !== undefined || e.props.selection !== undefined || e.props.code !== undefined) {
      return next(e)
    }

    const { Button, Text } = $.ui.resolve(e)
    const m = await read($, meadow)
    const mode: FireflyMode = m.mode === 'on' ? 'paused' : 'on'
    const label = m.mode === 'on' ? 'Pause the fireflies' : 'Let the fireflies drift'
    const press = async () => {
      const now = await setMode($, mode)
      $.ui.toast(describeMode(now))
    }

    return (
      <Button key="fireflies" onPress={press}>
        {label} <Text dimColor>Firefly meadow</Text>
      </Button>
    )
  })
}
