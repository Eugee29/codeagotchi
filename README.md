# Codeagotchi 🥚

A kaomoji virtual pet that lives in your VS Code sidebar, hatches from an egg,
and grows as you code.

## How it works

Your pet has two gentle needs:

- **Hunger** drains slowly over time. Feed it by coding: typing nibbles, **saving**
  is a snack, and a **git commit** is a feast.
- **Energy** dips while you work and recovers while you take a break.

Neglect only makes the pet temporarily sad or sick — it **never dies and is never
lost**. It always perks back up when you return.

The pet's face reflects your coding mood: on a roll `(⌐■_■)`, content `(◕‿◕)`,
sleepy `(－_－)`, hungry `(・﹏・)`, worried about errors `(°□°;)`, or loved `(◕‿◕)♡`.

It evolves through stages — Egg → Hatchling → Critter → Companion → Elder — as it
earns XP.

## Commands

- **Codeagotchi: Show Pet** — focus the habitat view
- **Codeagotchi: Rename Pet**
- **Codeagotchi: Pet** — give it a happiness boost
- **Codeagotchi: Hatch New Egg** — start over

## Settings

- `codeagotchi.showStatusBar` — show the compact status-bar pet (default `true`)
- `codeagotchi.milestoneNotifications` — notify on evolution (default `true`)
- `codeagotchi.decaySpeed` — `chill` | `normal` | `brisk` (default `normal`)

## Develop

```bash
npm install
npm test          # run engine unit tests
npm run build     # bundle the extension
```

Press `F5` in VS Code (or run `code --extensionDevelopmentPath=.`) to launch the
Extension Development Host.
