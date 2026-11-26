# Claude themes

Themes (mods) for the Claude desktop and mobile apps.

## Firefly meadow

A cozy night meadow behind the conversation: a midnight-blue sky fading to
navy at the horizon, dark green grass with tall grass silhouettes, and small
warm yellow-green fireflies that drift slowly and pulse gently. A fresh
conversation has about 5 fireflies; more fade in as the context window fills,
up to about 60 when it's nearly full. The whole app is themed to match:
midnight-blue backgrounds, soft cream text, firefly-gold accents, buttons and
links, and moss green for quieter parts.

The animation steps on a shared beat of ten changes a second so it stays
light on CPU and battery, and it holds still for people who ask their system
for reduced motion. The look shows in the desktop and mobile apps, not in a
terminal.

### Install

At the prompt of a Claude Code terminal session:

```
/plugin install firefly-meadow --marketplace 3bd00/claude-themes
```

From a shell:

```bash
claude plugin install firefly-meadow --marketplace 3bd00/claude-themes
```

In the desktop app: click + next to the prompt box, then Plugins, Add
marketplace with `3bd00/claude-themes`, then Add plugin.

### Pause or turn off the animation

- `/fireflies pause`: the fireflies rest where they are
- `/fireflies off`: no fireflies, just the still meadow
- `/fireflies on`: they drift again
- `/fireflies` alone: toggles between drifting and paused
- In the desktop app, right-click the conversation: **Pause the fireflies** or
  **Let the fireflies drift**

The choice is remembered for the next session. Arabic words work too:
`/fireflies وكف`, `/fireflies طفي`, `/fireflies شغل`.

### بالعربي

حتى توكّف حركة اليراعات اكتب `/fireflies pause` (أو `/fireflies وكف`)، وحتى
تطفيها `/fireflies off` (أو `/fireflies طفي`)، وحتى ترجّعها `/fireflies on`
(أو `/fireflies شغل`). وبالكمبيوتر تكدر تسوي كليك يمين على المحادثة.
