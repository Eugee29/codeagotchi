# Codeagotchi — Design Spec

**Date:** 2026-06-02
**Status:** Approved (design); pending implementation plan
**Type:** VS Code extension

## Summary

Codeagotchi is a VS Code extension: a kaomoji (ASCII-face) virtual pet that hatches
from an egg, lives in the sidebar, and grows as you code. It mirrors your coding
rhythm and has two gentle needs you tend simply by working — and by resting. The pet
**never dies and is never lost**; neglect only makes it temporarily sad/sick, and it
always recovers when you return.

The "fun" is a cozy Tamagotchi loop layered over real editor activity. The art style is
retro-terminal ASCII/kaomoji.

## Goals

- A charming companion that reacts to *real* coding activity (typing, saving, committing,
  errors, idleness).
- A gentle care loop: two needs that drain over time and are replenished by normal work
  and breaks. No permanent loss, no stress.
- Visible growth: the creature evolves through linear stages as it earns XP.
- A clean, fully unit-testable core engine with no VS Code dependency.
- Ships as an installable `.vsix` and runs in the user's VS Code.

## Non-Goals (v1 / YAGNI)

- Branching evolution paths (v1 evolution is linear).
- Sound effects.
- Achievements system.
- Sharing / multiplayer / leaderboards.

## Care Model — "Gentle Needs"

Two meters, each clamped to `[0, 100]`:

- **Hunger** — drains slowly over real elapsed time. Replenished by coding:
  - Bursts of typing → small nibbles (throttled, capped so it cannot be farmed by holding a key).
  - Each **file save** → a snack (medium).
  - Each **git commit** → a feast (large).
- **Energy** — *dips while actively typing* (the pet works alongside you) and *regenerates
  while idle / on a break*. This rewards a healthy rhythm: both coding and resting matter.
  Long idle → the pet naps (faster energy regen, hunger keeps draining slowly).

**Neglect & recovery.** When meters stay low, the pet's mood degrades to sad, then sick.
It always recovers when meters come back up. **Offline drain** (while VS Code is closed) is
applied on next activation but **clamped to a floor** and capped to roughly one session's
worth, so the user never reopens to a dead or critically-low pet.

## Mood Engine

Mood is a pure function of state and drives the displayed kaomoji face + effect particles.
Priority order (first match wins):

1. `sick` `(×_×)` — heavy sustained neglect (both meters very low for a while).
2. `worried` `(°□°;)` — there are **error-severity diagnostics** in the user's files.
3. `loved` `(◕‿◕)♡` — within a short window after a feed/commit/pet action.
4. `hungry` `(・﹏・)` — hunger below a low threshold.
5. `sleepy` `(－_－) zzz` — idle beyond the idle threshold, or energy very low.
6. `hyped` `(⌐■_■)` — sustained typing combo active (on a roll).
7. `content` `(◕‿◕)` — default when needs are healthy.

## Evolution

Linear stages gated by accumulated XP. Working stage list (names tweakable):

| Stage | Name      | Unlock (XP) | Notes                                  |
|-------|-----------|-------------|----------------------------------------|
| 0     | Egg       | 0           | Pre-hatch; cracks as it nears hatching |
| 1     | Hatchling | small       | Big head, tiny body                    |
| 2     | Critter   | more        | Gains a body + arms                    |
| 3     | Companion | more        | Fuller body                            |
| 4     | Elder     | most        | Gains an accessory (e.g. a tiny hat)   |

XP is earned from caring actions: saves, commits, and sustained healthy meters over time.
Level is derived from XP; stage is derived from level/XP via `computeStage`.

The pet is **named on first hatch** (input box; default name if skipped).

## Surfaces

1. **Sidebar view** — an activity-bar icon opens the pet's "habitat" (a `WebviewView`):
   - Animated ASCII creature (CSS idle-bob + blink) with the mood face.
   - **Hunger** and **Energy** bars.
   - Name · Level · XP bar.
   - A status line (e.g. "Mittens is on a 7-save streak!").
   - Two fun manual buttons: **Pet** 🫳 and **Feed snack** 🍪 — both rate-limited so they
     are a treat, not an exploit.
2. **Status bar item** — compact `(◕‿◕) Mittens Lv3`; click focuses the habitat; tooltip
   shows the meters.
3. **Milestone toasts** — only on level-up / evolution; toggleable via settings; default to
   minimal/non-intrusive.

### Commands

- `Codeagotchi: Show Pet` — focus the habitat view.
- `Codeagotchi: Rename Pet`.
- `Codeagotchi: Pet` — small happiness boost, rate-limited.
- `Codeagotchi: Hatch New Egg` — reset state (with confirmation).

### Settings (`contributes.configuration`)

- `codeagotchi.showStatusBar` (boolean, default true).
- `codeagotchi.milestoneNotifications` (boolean, default true).
- `codeagotchi.decaySpeed` (`chill` | `normal` | `brisk`, default `normal`).

## Architecture

Chosen approach: **Webview pet (sidebar) + status bar + pure-TS engine core.**

### Components

- `src/engine/` — **pure TypeScript, zero `vscode` imports** (the unit-tested brain):
  - `petState.ts` — `PetState` type, default state, stage table, state `version` field.
  - `petEngine.ts` — deterministic, total functions:
    - `tick(state, now): PetState` — apply time-based decay/regen since `state.lastTickAt`.
    - `applyStimulus(state, kind, now): PetState` — `kind ∈ {type, save, commit, pet, feedSnack, errorsPresent, errorsCleared, idleStart, idleEnd}`.
    - `computeMood(state, now): Mood`.
    - `computeStage(state): Stage` and `levelFromXp(xp): number`.
    - All meters clamp to `[0,100]`; elapsed-time guarded against negative/huge values.
    - **Time is always passed in** as `now` — the engine never reads the clock itself
      (so tests are deterministic).
- `src/extension.ts` — activation/wiring:
  - Load/save `context.globalState` (pet follows the user across all workspaces).
  - Apply clamped offline decay on activation.
  - Register the view provider, status bar item, and commands.
  - Listeners: `workspace.onDidChangeTextDocument` (throttled → `type`),
    `workspace.onDidSaveTextDocument` (→ `save`), git commits via the built-in
    `vscode.git` extension API (HEAD-hash change → `commit`),
    `languages.onDidChangeDiagnostics` (error presence → `errorsPresent`/`errorsCleared`).
  - A ~5s interval: `tick`, idle detection, push state to webview, refresh status bar,
    periodic state save.
- `src/petViewProvider.ts` — `WebviewViewProvider`: renders HTML, pushes state via
  `postMessage`, receives `pet`/`feedSnack` actions from the webview.
- `media/main.js` — ASCII sprite tables per stage, face-by-mood swap, CSS-driven animation.
- `media/styles.css` — habitat styling; respects VS Code theme variables.

### Data Flow

```
editor events ──┐
git HEAD change ─┤→ extension.ts maps to stimulus ─→ engine (pure) ─→ new PetState
diagnostics ─────┤                                                       │
~5s interval ────┘                                                       ▼
                                          globalState (persist) + webview.postMessage
                                                                         │
                                                          media/main.js renders ASCII + meters
                                          webview button ─→ postMessage ─→ extension ─→ stimulus
```

## Error Handling

- Engine is total: meters clamp; negative/oversized elapsed time guarded; unknown
  stimulus is a no-op.
- Persistence wrapped in try/catch with default-state fallback. A `version` field drives
  migration; on incompatible/corrupt state, reset to a fresh egg rather than crash.
- Webview guards for not-yet-resolved view (queue latest state, flush on resolve); handle
  disposal cleanly.
- Git and diagnostics integrations are best-effort and isolated — if they throw or are
  unavailable, the core typing/saving loop is unaffected.
- All disposables (listeners, interval, status bar item) cleaned up in `deactivate`.

## Testing Strategy

- **Unit (vitest) on the pure engine:**
  - Decay/regen over elapsed time (incl. zero, negative, and very large elapsed).
  - Feeding (type/save/commit) raises hunger and clamps at 100.
  - Energy drains on typing, regenerates on idle.
  - Every mood branch and its priority ordering.
  - XP → level → stage thresholds.
  - Offline-decay floor — verify the pet "never dies" from a long absence.
  - State `version` defaulting / migration / corrupt-state reset.
- **Manual / integration:** launch the Extension Development Host
  (`code --extensionDevelopmentPath`) and verify the habitat renders, typing feeds the pet,
  saving/committing react, errors flip it to worried, idle makes it nap, and the status bar
  updates.

## Build & Ship

- TypeScript, bundled with **esbuild**, type-checked with **tsc**.
- Engine tests run with **vitest**.
- Package to `.vsix` with `npx @vscode/vsce package`.
- Install into the user's VS Code with `code --install-extension <file>.vsix`.

## Open Questions / Decisions Made

- **Name:** "Codeagotchi" (approved; changeable).
- **Two-needs model** (Hunger + Energy): approved.
- **Git-commit detection in v1:** included via the built-in git extension API, isolated so
  failure degrades gracefully.
