# Codeagotchi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build "Codeagotchi", a VS Code extension that shows a kaomoji virtual pet which hatches, grows, and reacts to real coding activity via a gentle two-needs care loop.

**Architecture:** A pure-TypeScript engine (`src/engine/`, zero `vscode` imports) holds all state, decay, mood, and evolution logic and is fully unit-tested with vitest. A thin extension layer (`src/extension.ts`) wires real editor events (typing, saving, git commits, diagnostics, idle timer) into engine stimuli, persists state to `globalState`, and pushes a view-model to a `WebviewView` (`src/petViewProvider.ts`) that renders the ASCII creature (`media/main.js` + `media/styles.css`).

**Tech Stack:** TypeScript, VS Code Extension API (`@types/vscode`), esbuild (bundle), tsc (typecheck), vitest (engine unit tests), `@vscode/vsce` (package).

---

## File Structure

| File | Responsibility |
|------|----------------|
| `package.json` | Extension manifest (contributes views/commands/config), npm scripts, deps |
| `tsconfig.json` | TypeScript typecheck config (`noEmit`) |
| `esbuild.js` | Bundles `src/extension.ts` → `out/extension.js` |
| `.gitignore`, `.vscodeignore` | Ignore rules |
| `LICENSE`, `README.md` | Required by `vsce`, user docs |
| `media/panel-icon.svg` | Activity-bar icon |
| `media/styles.css` | Habitat (webview) styling |
| `media/main.js` | Webview script: ASCII sprite tables, render, button messaging |
| `src/engine/petState.ts` | `PetState` type, `EngineConfig`, defaults, stage table, `defaultState`, `loadState`, `configForSpeed` |
| `src/engine/petEngine.ts` | `tick`, `applyStimulus`, `computeMood`, `computeStage`, `levelFromXp`, `stageName`, `applyOfflineDecay` |
| `src/engine/petState.test.ts` | Unit tests for state defaults + load/migration |
| `src/engine/petEngine.test.ts` | Unit tests for tick/stimulus/mood/stage/offline |
| `src/petViewProvider.ts` | `WebviewViewProvider` + `ViewModel` interface |
| `src/extension.ts` | Activation, persistence, event wiring, status bar, commands |

---

## Task 1: Scaffold project + tooling

**Files:**
- Create: `package.json`, `tsconfig.json`, `esbuild.js`, `.gitignore`, `.vscodeignore`, `LICENSE`, `README.md`, `media/panel-icon.svg`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "codeagotchi",
  "displayName": "Codeagotchi",
  "description": "A kaomoji virtual pet that hatches, grows, and reacts to how you code.",
  "version": "0.1.0",
  "publisher": "local",
  "license": "MIT",
  "engines": { "vscode": "^1.85.0" },
  "repository": { "type": "git", "url": "https://example.com/codeagotchi.git" },
  "categories": ["Other"],
  "main": "./out/extension.js",
  "activationEvents": ["onStartupFinished"],
  "contributes": {
    "viewsContainers": {
      "activitybar": [
        { "id": "codeagotchi", "title": "Codeagotchi", "icon": "media/panel-icon.svg" }
      ]
    },
    "views": {
      "codeagotchi": [
        { "id": "codeagotchi.habitat", "name": "Habitat", "type": "webview" }
      ]
    },
    "commands": [
      { "command": "codeagotchi.showPet", "title": "Codeagotchi: Show Pet" },
      { "command": "codeagotchi.renamePet", "title": "Codeagotchi: Rename Pet" },
      { "command": "codeagotchi.pet", "title": "Codeagotchi: Pet" },
      { "command": "codeagotchi.hatchNewEgg", "title": "Codeagotchi: Hatch New Egg" }
    ],
    "configuration": {
      "title": "Codeagotchi",
      "properties": {
        "codeagotchi.showStatusBar": {
          "type": "boolean", "default": true,
          "description": "Show the compact pet status in the status bar."
        },
        "codeagotchi.milestoneNotifications": {
          "type": "boolean", "default": true,
          "description": "Show a notification when the pet evolves."
        },
        "codeagotchi.decaySpeed": {
          "type": "string", "enum": ["chill", "normal", "brisk"], "default": "normal",
          "description": "How quickly the pet's needs drain."
        }
      }
    }
  },
  "scripts": {
    "build": "node esbuild.js",
    "watch": "node esbuild.js --watch",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "vscode:prepublish": "node esbuild.js"
  },
  "devDependencies": {
    "@types/node": "^20.11.0",
    "@types/vscode": "^1.85.0",
    "esbuild": "^0.21.0",
    "typescript": "^5.4.0",
    "vitest": "^1.6.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "moduleResolution": "node",
    "lib": ["ES2020"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `esbuild.js`**

```js
const esbuild = require('esbuild');

const watch = process.argv.includes('--watch');

const options = {
  entryPoints: ['src/extension.ts'],
  bundle: true,
  outfile: 'out/extension.js',
  external: ['vscode'],
  format: 'cjs',
  platform: 'node',
  target: 'node18',
  sourcemap: true,
  logLevel: 'info',
};

(async () => {
  if (watch) {
    const ctx = await esbuild.context(options);
    await ctx.watch();
    console.log('esbuild: watching...');
  } else {
    await esbuild.build(options);
    console.log('esbuild: build complete');
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
```

- [ ] **Step 4: Create `.gitignore`**

```
node_modules/
out/
*.vsix
.vscode-test/
```

- [ ] **Step 5: Create `.vscodeignore`**

```
.vscode/**
src/**
docs/**
node_modules/**
.gitignore
.vscodeignore
esbuild.js
tsconfig.json
**/*.ts
**/*.map
.vscode-test/**
*.vsix
```

- [ ] **Step 6: Create `LICENSE`** (MIT)

```
MIT License

Copyright (c) 2026 local

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- [ ] **Step 7: Create `README.md`**

````markdown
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
````

- [ ] **Step 8: Create `media/panel-icon.svg`** (24×24, uses `currentColor` so it themes correctly)

```svg
<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
  <path d="M12 3c3.3 0 6 4.5 6 8.5S15.3 19 12 19s-6-3-6-7.5S8.7 3 12 3z"/>
  <circle cx="9.8" cy="11" r="0.6" fill="currentColor" stroke="none"/>
  <circle cx="14.2" cy="11" r="0.6" fill="currentColor" stroke="none"/>
  <path d="M10 14c.6.5 1.3.7 2 .7s1.4-.2 2-.7"/>
</svg>
```

- [ ] **Step 9: Install dependencies**

Run: `npm install`
Expected: dependencies install, `node_modules/` created, no errors.

- [ ] **Step 10: Verify the test harness runs (no tests yet)**

Run: `npx vitest run --passWithNoTests`
Expected: exits 0 with "No test files found" (passes because of the flag).

- [ ] **Step 11: Verify the bundler runs**

Run: `npm run build`
Expected: prints "esbuild: build complete". Note: `out/extension.js` will fail to bundle until `src/extension.ts` exists — so for THIS step, first create a placeholder `src/extension.ts` with `export function activate() {}` and `export function deactivate() {}`, run the build, confirm success, then leave the placeholder (Task 9 replaces it).

Create placeholder `src/extension.ts`:

```ts
export function activate(): void {}
export function deactivate(): void {}
```

Run: `npm run build`
Expected: "esbuild: build complete", `out/extension.js` exists.

- [ ] **Step 12: Commit**

```bash
git add -A
git commit -m "chore: scaffold Codeagotchi extension project and tooling"
```

---

## Task 2: Pet state types, defaults, and loading

**Files:**
- Create: `src/engine/petState.ts`
- Test: `src/engine/petState.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/engine/petState.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { defaultState, loadState, STATE_VERSION, configForSpeed, DEFAULT_CONFIG } from './petState';

describe('defaultState', () => {
  it('starts as an unnamed egg with healthy meters', () => {
    const s = defaultState(1000);
    expect(s.version).toBe(STATE_VERSION);
    expect(s.named).toBe(false);
    expect(s.xp).toBe(0);
    expect(s.hunger).toBe(80);
    expect(s.energy).toBe(80);
    expect(s.lastTickAt).toBe(1000);
    expect(s.bornAt).toBe(1000);
    expect(s.lowSince).toBeNull();
  });
});

describe('loadState', () => {
  it('returns a fresh default when raw is null/undefined', () => {
    expect(loadState(null, 500).named).toBe(false);
    expect(loadState(undefined, 500).lastTickAt).toBe(500);
  });

  it('returns a fresh default when version mismatches', () => {
    const stale = { ...defaultState(0), version: 999 };
    expect(loadState(stale, 700).version).toBe(STATE_VERSION);
    expect(loadState(stale, 700).lastTickAt).toBe(700);
  });

  it('returns a fresh default when a numeric field is corrupt', () => {
    const bad = { ...defaultState(0), hunger: 'lots' as unknown as number };
    expect(loadState(bad, 700).hunger).toBe(80);
  });

  it('round-trips a valid state', () => {
    const original = { ...defaultState(0), name: 'Mittens', named: true, xp: 123, hunger: 42 };
    const loaded = loadState(original, 999);
    expect(loaded.name).toBe('Mittens');
    expect(loaded.named).toBe(true);
    expect(loaded.xp).toBe(123);
    expect(loaded.hunger).toBe(42);
  });
});

describe('configForSpeed', () => {
  it('halves drain on chill and doubles on brisk', () => {
    expect(configForSpeed('chill').hungerDrainPerMin).toBe(DEFAULT_CONFIG.hungerDrainPerMin * 0.5);
    expect(configForSpeed('brisk').hungerDrainPerMin).toBe(DEFAULT_CONFIG.hungerDrainPerMin * 2);
    expect(configForSpeed('normal').hungerDrainPerMin).toBe(DEFAULT_CONFIG.hungerDrainPerMin);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/petState.test.ts`
Expected: FAIL — cannot resolve `./petState`.

- [ ] **Step 3: Implement `src/engine/petState.ts`**

```ts
export const STATE_VERSION = 1;

export type Mood =
  | 'egg' | 'sick' | 'worried' | 'loved' | 'hungry' | 'sleepy' | 'hyped' | 'content';

export type StimulusKind =
  | 'type' | 'save' | 'commit' | 'pet' | 'feedSnack'
  | 'errorsPresent' | 'errorsCleared' | 'idleStart' | 'idleEnd';

export type DecaySpeed = 'chill' | 'normal' | 'brisk';

export interface PetState {
  version: number;
  name: string;
  named: boolean;
  bornAt: number;
  hunger: number;   // 0..100
  energy: number;   // 0..100
  xp: number;
  lastTickAt: number;
  errorsPresent: boolean;
  idle: boolean;
  lastTypedAt: number;
  comboCount: number;
  lovedUntil: number;
  lowSince: number | null;
}

export interface EngineConfig {
  hungerDrainPerMin: number;
  energyDrainPerMin: number;
  energyRegenPerMin: number;
  nibble: number;
  snack: number;
  feast: number;
  manualSnack: number;
  petEnergyBoost: number;
  xpPerSave: number;
  xpPerCommit: number;
  xpPerHealthyMin: number;
  healthyMeterThreshold: number;
  hungryThreshold: number;
  lowMeterThreshold: number;
  sickAfterMinLow: number;
  lowEnergyThreshold: number;
  comboWindowMs: number;
  comboForHyped: number;
  lovedDurationMs: number;
  offlineFloor: number;
  maxOfflineMinutes: number;
}

export const DEFAULT_CONFIG: EngineConfig = {
  hungerDrainPerMin: 1.5,
  energyDrainPerMin: 1.0,
  energyRegenPerMin: 3.0,
  nibble: 0.5,
  snack: 6,
  feast: 25,
  manualSnack: 10,
  petEnergyBoost: 5,
  xpPerSave: 5,
  xpPerCommit: 25,
  xpPerHealthyMin: 1,
  healthyMeterThreshold: 50,
  hungryThreshold: 30,
  lowMeterThreshold: 20,
  sickAfterMinLow: 30,
  lowEnergyThreshold: 25,
  comboWindowMs: 4000,
  comboForHyped: 8,
  lovedDurationMs: 5000,
  offlineFloor: 15,
  maxOfflineMinutes: 120,
};

export const STAGE_THRESHOLDS = [0, 60, 240, 720, 1800] as const;
export const STAGE_NAMES = ['Egg', 'Hatchling', 'Critter', 'Companion', 'Elder'] as const;

export function configForSpeed(speed: DecaySpeed): EngineConfig {
  const mult = speed === 'chill' ? 0.5 : speed === 'brisk' ? 2 : 1;
  return {
    ...DEFAULT_CONFIG,
    hungerDrainPerMin: DEFAULT_CONFIG.hungerDrainPerMin * mult,
    energyDrainPerMin: DEFAULT_CONFIG.energyDrainPerMin * mult,
  };
}

export function defaultState(now: number, name = 'your pet'): PetState {
  return {
    version: STATE_VERSION,
    name,
    named: false,
    bornAt: now,
    hunger: 80,
    energy: 80,
    xp: 0,
    lastTickAt: now,
    errorsPresent: false,
    idle: false,
    lastTypedAt: 0,
    comboCount: 0,
    lovedUntil: 0,
    lowSince: null,
  };
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function loadState(raw: unknown, now: number): PetState {
  if (!raw || typeof raw !== 'object') return defaultState(now);
  const r = raw as Record<string, unknown>;
  if (r.version !== STATE_VERSION) return defaultState(now);

  const numeric: Array<keyof PetState> = [
    'bornAt', 'hunger', 'energy', 'xp', 'lastTickAt', 'lastTypedAt', 'comboCount', 'lovedUntil',
  ];
  for (const key of numeric) {
    if (!isFiniteNumber(r[key])) return defaultState(now);
  }
  if (typeof r.name !== 'string' || typeof r.named !== 'boolean' ||
      typeof r.errorsPresent !== 'boolean' || typeof r.idle !== 'boolean') {
    return defaultState(now);
  }
  if (r.lowSince !== null && !isFiniteNumber(r.lowSince)) return defaultState(now);

  return {
    version: STATE_VERSION,
    name: r.name,
    named: r.named,
    bornAt: r.bornAt as number,
    hunger: r.hunger as number,
    energy: r.energy as number,
    xp: r.xp as number,
    lastTickAt: r.lastTickAt as number,
    errorsPresent: r.errorsPresent,
    idle: r.idle,
    lastTypedAt: r.lastTypedAt as number,
    comboCount: r.comboCount as number,
    lovedUntil: r.lovedUntil as number,
    lowSince: r.lowSince as number | null,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/engine/petState.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add src/engine/petState.ts src/engine/petState.test.ts
git commit -m "feat: add pet state types, defaults, and validated loading"
```

---

## Task 3: `tick()` — time-based decay and regen

**Files:**
- Create: `src/engine/petEngine.ts`
- Test: `src/engine/petEngine.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/engine/petEngine.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { tick } from './petEngine';
import { defaultState, DEFAULT_CONFIG } from './petState';

const MIN = 60000;

describe('tick', () => {
  it('drains hunger over elapsed time', () => {
    const s = { ...defaultState(0), hunger: 80, lastTickAt: 0 };
    const out = tick(s, 1 * MIN, DEFAULT_CONFIG);
    expect(out.hunger).toBeCloseTo(80 - DEFAULT_CONFIG.hungerDrainPerMin, 5);
    expect(out.lastTickAt).toBe(1 * MIN);
  });

  it('drains energy while active (not idle)', () => {
    const s = { ...defaultState(0), energy: 80, idle: false, lastTickAt: 0 };
    expect(tick(s, 1 * MIN).energy).toBeCloseTo(80 - DEFAULT_CONFIG.energyDrainPerMin, 5);
  });

  it('regenerates energy while idle', () => {
    const s = { ...defaultState(0), energy: 50, idle: true, lastTickAt: 0 };
    expect(tick(s, 1 * MIN).energy).toBeCloseTo(50 + DEFAULT_CONFIG.energyRegenPerMin, 5);
  });

  it('clamps meters to [0, 100]', () => {
    const low = { ...defaultState(0), hunger: 0.5, energy: 0.5, idle: false, lastTickAt: 0 };
    const out = tick(low, 100 * MIN);
    expect(out.hunger).toBe(0);
    expect(out.energy).toBe(0);
    const high = { ...defaultState(0), energy: 99.5, idle: true, lastTickAt: 0 };
    expect(tick(high, 100 * MIN).energy).toBe(100);
  });

  it('treats negative elapsed time as zero (no change)', () => {
    const s = { ...defaultState(0), hunger: 70, lastTickAt: 5000 };
    const out = tick(s, 1000);
    expect(out.hunger).toBe(70);
    expect(out.lastTickAt).toBe(1000);
  });

  it('accrues XP while both meters are healthy', () => {
    const s = { ...defaultState(0), hunger: 90, energy: 90, xp: 0, idle: true, lastTickAt: 0 };
    const out = tick(s, 10 * MIN);
    expect(out.xp).toBeCloseTo(10 * DEFAULT_CONFIG.xpPerHealthyMin, 5);
  });

  it('does not accrue XP when a meter is below the healthy threshold', () => {
    const s = { ...defaultState(0), hunger: 10, energy: 90, xp: 0, idle: true, lastTickAt: 0 };
    expect(tick(s, 10 * MIN).xp).toBe(0);
  });

  it('records lowSince when both meters drop low, clears it when they recover', () => {
    const dropping = { ...defaultState(0), hunger: 5, energy: 5, idle: false, lastTickAt: 0, lowSince: null };
    const low = tick(dropping, 1 * MIN);
    expect(low.lowSince).not.toBeNull();
    const recovered = tick({ ...low, hunger: 80, energy: 80, idle: true }, low.lastTickAt + MIN);
    expect(recovered.lowSince).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/petEngine.test.ts`
Expected: FAIL — cannot resolve `./petEngine`.

- [ ] **Step 3: Implement `tick` in `src/engine/petEngine.ts`**

```ts
import {
  PetState, StimulusKind, EngineConfig, DEFAULT_CONFIG, Mood,
  STAGE_THRESHOLDS, STAGE_NAMES,
} from './petState';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function tick(state: PetState, now: number, cfg: EngineConfig = DEFAULT_CONFIG): PetState {
  const elapsedMs = Math.max(0, now - state.lastTickAt);
  const minutes = elapsedMs / 60000;

  const hunger = clamp(state.hunger - cfg.hungerDrainPerMin * minutes, 0, 100);
  const energy = clamp(
    state.idle
      ? state.energy + cfg.energyRegenPerMin * minutes
      : state.energy - cfg.energyDrainPerMin * minutes,
    0, 100,
  );

  let xp = state.xp;
  if (hunger >= cfg.healthyMeterThreshold && energy >= cfg.healthyMeterThreshold) {
    xp += cfg.xpPerHealthyMin * minutes;
  }

  const bothLow = hunger < cfg.lowMeterThreshold && energy < cfg.lowMeterThreshold;
  let lowSince = state.lowSince;
  if (bothLow) {
    if (lowSince === null) lowSince = state.lastTickAt;
  } else {
    lowSince = null;
  }

  return { ...state, hunger, energy, xp, lowSince, lastTickAt: now };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/engine/petEngine.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/petEngine.ts src/engine/petEngine.test.ts
git commit -m "feat: add time-based tick decay/regen to pet engine"
```

---

## Task 4: `applyStimulus()` — discrete reactions

**Files:**
- Modify: `src/engine/petEngine.ts` (add `applyStimulus`)
- Test: `src/engine/petEngine.test.ts` (append)

- [ ] **Step 1: Write the failing tests** (append to `src/engine/petEngine.test.ts`)

```ts
import { applyStimulus } from './petEngine';

describe('applyStimulus', () => {
  it('type adds a nibble and increments the combo within the window', () => {
    const s = { ...defaultState(0), hunger: 50, comboCount: 0, lastTypedAt: 0 };
    const a = applyStimulus(s, 'type', 1000);
    expect(a.hunger).toBeCloseTo(50 + DEFAULT_CONFIG.nibble, 5);
    expect(a.comboCount).toBe(1);
    const b = applyStimulus(a, 'type', 2000); // within comboWindowMs (4000)
    expect(b.comboCount).toBe(2);
    expect(b.lastTypedAt).toBe(2000);
  });

  it('type resets the combo when outside the window', () => {
    const s = { ...defaultState(0), comboCount: 5, lastTypedAt: 0 };
    const a = applyStimulus(s, 'type', 99999); // far outside 4000ms window
    expect(a.comboCount).toBe(1);
  });

  it('save adds a snack, XP, and triggers loved', () => {
    const s = { ...defaultState(0), hunger: 50, xp: 0 };
    const a = applyStimulus(s, 'save', 1000);
    expect(a.hunger).toBeCloseTo(50 + DEFAULT_CONFIG.snack, 5);
    expect(a.xp).toBe(DEFAULT_CONFIG.xpPerSave);
    expect(a.lovedUntil).toBe(1000 + DEFAULT_CONFIG.lovedDurationMs);
  });

  it('commit adds a feast and more XP', () => {
    const s = { ...defaultState(0), hunger: 50, xp: 0 };
    const a = applyStimulus(s, 'commit', 0);
    expect(a.hunger).toBeCloseTo(50 + DEFAULT_CONFIG.feast, 5);
    expect(a.xp).toBe(DEFAULT_CONFIG.xpPerCommit);
  });

  it('feedSnack adds hunger and triggers loved', () => {
    const a = applyStimulus({ ...defaultState(0), hunger: 50 }, 'feedSnack', 500);
    expect(a.hunger).toBeCloseTo(50 + DEFAULT_CONFIG.manualSnack, 5);
    expect(a.lovedUntil).toBe(500 + DEFAULT_CONFIG.lovedDurationMs);
  });

  it('pet boosts energy and triggers loved', () => {
    const a = applyStimulus({ ...defaultState(0), energy: 50 }, 'pet', 0);
    expect(a.energy).toBeCloseTo(50 + DEFAULT_CONFIG.petEnergyBoost, 5);
    expect(a.lovedUntil).toBeGreaterThan(0);
  });

  it('clamps hunger at 100 when overfed', () => {
    const a = applyStimulus({ ...defaultState(0), hunger: 99 }, 'commit', 0);
    expect(a.hunger).toBe(100);
  });

  it('toggles error and idle flags', () => {
    let s = applyStimulus(defaultState(0), 'errorsPresent', 0);
    expect(s.errorsPresent).toBe(true);
    s = applyStimulus(s, 'errorsCleared', 0);
    expect(s.errorsPresent).toBe(false);
    s = applyStimulus(s, 'idleStart', 0);
    expect(s.idle).toBe(true);
    s = applyStimulus(s, 'idleEnd', 0);
    expect(s.idle).toBe(false);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/petEngine.test.ts`
Expected: FAIL — `applyStimulus` is not exported.

- [ ] **Step 3: Implement `applyStimulus` in `src/engine/petEngine.ts`** (add below `tick`)

```ts
export function applyStimulus(
  state: PetState, kind: StimulusKind, now: number, cfg: EngineConfig = DEFAULT_CONFIG,
): PetState {
  const s: PetState = { ...state };
  switch (kind) {
    case 'type':
      s.hunger = clamp(s.hunger + cfg.nibble, 0, 100);
      s.comboCount = (now - s.lastTypedAt) <= cfg.comboWindowMs ? s.comboCount + 1 : 1;
      s.lastTypedAt = now;
      break;
    case 'save':
      s.hunger = clamp(s.hunger + cfg.snack, 0, 100);
      s.xp += cfg.xpPerSave;
      s.lovedUntil = now + cfg.lovedDurationMs;
      break;
    case 'commit':
      s.hunger = clamp(s.hunger + cfg.feast, 0, 100);
      s.xp += cfg.xpPerCommit;
      s.lovedUntil = now + cfg.lovedDurationMs;
      break;
    case 'feedSnack':
      s.hunger = clamp(s.hunger + cfg.manualSnack, 0, 100);
      s.lovedUntil = now + cfg.lovedDurationMs;
      break;
    case 'pet':
      s.energy = clamp(s.energy + cfg.petEnergyBoost, 0, 100);
      s.lovedUntil = now + cfg.lovedDurationMs;
      break;
    case 'errorsPresent':
      s.errorsPresent = true;
      break;
    case 'errorsCleared':
      s.errorsPresent = false;
      break;
    case 'idleStart':
      s.idle = true;
      break;
    case 'idleEnd':
      s.idle = false;
      break;
  }
  return s;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/engine/petEngine.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/petEngine.ts src/engine/petEngine.test.ts
git commit -m "feat: add discrete stimulus reactions to pet engine"
```

---

## Task 5: Mood, stage, and level computation

**Files:**
- Modify: `src/engine/petEngine.ts` (add `computeStage`, `levelFromXp`, `stageName`, `computeMood`)
- Test: `src/engine/petEngine.test.ts` (append)

- [ ] **Step 1: Write the failing tests** (append to `src/engine/petEngine.test.ts`)

```ts
import { computeMood, computeStage, levelFromXp, stageName } from './petEngine';

describe('computeStage / levelFromXp / stageName', () => {
  it('maps XP to evolution stages', () => {
    expect(computeStage(0)).toBe(0);
    expect(computeStage(59)).toBe(0);
    expect(computeStage(60)).toBe(1);
    expect(computeStage(240)).toBe(2);
    expect(computeStage(720)).toBe(3);
    expect(computeStage(1800)).toBe(4);
    expect(computeStage(999999)).toBe(4);
  });

  it('names stages', () => {
    expect(stageName(0)).toBe('Egg');
    expect(stageName(60)).toBe('Hatchling');
    expect(stageName(1800)).toBe('Elder');
  });

  it('derives level from XP (100 XP per level)', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(250)).toBe(3);
  });
});

describe('computeMood', () => {
  const base = () => ({ ...defaultState(0), xp: 100 }); // stage 1, hatched

  it('is egg while still stage 0', () => {
    expect(computeMood({ ...defaultState(0), xp: 0 }, 0)).toBe('egg');
  });

  it('is sick after prolonged both-meter neglect (highest priority after egg)', () => {
    const s = { ...base(), hunger: 5, energy: 5, errorsPresent: true, lowSince: 0 };
    const now = DEFAULT_CONFIG.sickAfterMinLow * 60000 + 1;
    expect(computeMood(s, now)).toBe('sick');
  });

  it('is worried when errors are present', () => {
    expect(computeMood({ ...base(), errorsPresent: true }, 0)).toBe('worried');
  });

  it('is loved during the loved window (over hungry)', () => {
    const s = { ...base(), hunger: 5, lovedUntil: 1000 };
    expect(computeMood(s, 500)).toBe('loved');
  });

  it('is hungry below the hunger threshold', () => {
    expect(computeMood({ ...base(), hunger: 10 }, 0)).toBe('hungry');
  });

  it('is sleepy when idle or low energy', () => {
    expect(computeMood({ ...base(), idle: true }, 0)).toBe('sleepy');
    expect(computeMood({ ...base(), idle: false, energy: 10 }, 0)).toBe('sleepy');
  });

  it('is hyped during an active typing combo', () => {
    const s = { ...base(), comboCount: DEFAULT_CONFIG.comboForHyped, lastTypedAt: 1000 };
    expect(computeMood(s, 1500)).toBe('hyped');
  });

  it('is content by default', () => {
    expect(computeMood(base(), 0)).toBe('content');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/petEngine.test.ts`
Expected: FAIL — `computeMood` etc. not exported.

- [ ] **Step 3: Implement in `src/engine/petEngine.ts`** (add below `applyStimulus`)

```ts
export function levelFromXp(xp: number): number {
  return Math.floor(xp / 100) + 1;
}

export function computeStage(xp: number): number {
  let stage = 0;
  for (let i = 0; i < STAGE_THRESHOLDS.length; i++) {
    if (xp >= STAGE_THRESHOLDS[i]) stage = i;
  }
  return stage;
}

export function stageName(xp: number): string {
  return STAGE_NAMES[computeStage(xp)];
}

export function computeMood(state: PetState, now: number, cfg: EngineConfig = DEFAULT_CONFIG): Mood {
  if (computeStage(state.xp) === 0) return 'egg';
  if (state.lowSince !== null && (now - state.lowSince) >= cfg.sickAfterMinLow * 60000) return 'sick';
  if (state.errorsPresent) return 'worried';
  if (now < state.lovedUntil) return 'loved';
  if (state.hunger < cfg.hungryThreshold) return 'hungry';
  if (state.idle || state.energy < cfg.lowEnergyThreshold) return 'sleepy';
  if (state.comboCount >= cfg.comboForHyped && (now - state.lastTypedAt) <= cfg.comboWindowMs) return 'hyped';
  return 'content';
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/engine/petEngine.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/petEngine.ts src/engine/petEngine.test.ts
git commit -m "feat: add mood, stage, and level computation"
```

---

## Task 6: `applyOfflineDecay()` — the "never dies" rule

**Files:**
- Modify: `src/engine/petEngine.ts` (add `applyOfflineDecay`)
- Test: `src/engine/petEngine.test.ts` (append)

- [ ] **Step 1: Write the failing tests** (append to `src/engine/petEngine.test.ts`)

```ts
import { applyOfflineDecay } from './petEngine';

describe('applyOfflineDecay', () => {
  it('drains hunger for time away but never below the offline floor', () => {
    const s = { ...defaultState(0), hunger: 100, energy: 50, lastTickAt: 0 };
    const out = applyOfflineDecay(s, 10000 * MIN); // very long absence
    expect(out.hunger).toBe(DEFAULT_CONFIG.offlineFloor);
  });

  it('never raises hunger that was already below the floor', () => {
    const s = { ...defaultState(0), hunger: 8, energy: 50, lastTickAt: 0 };
    const out = applyOfflineDecay(s, 10000 * MIN);
    expect(out.hunger).toBe(8);
  });

  it('regenerates energy while away (pet rests)', () => {
    const s = { ...defaultState(0), hunger: 100, energy: 20, lastTickAt: 0 };
    const out = applyOfflineDecay(s, 60 * MIN);
    expect(out.energy).toBeGreaterThan(20);
  });

  it('caps the elapsed time it considers at maxOfflineMinutes', () => {
    const short = applyOfflineDecay({ ...defaultState(0), hunger: 100, lastTickAt: 0 }, DEFAULT_CONFIG.maxOfflineMinutes * MIN);
    const long = applyOfflineDecay({ ...defaultState(0), hunger: 100, lastTickAt: 0 }, DEFAULT_CONFIG.maxOfflineMinutes * 5 * MIN);
    expect(long.hunger).toBe(short.hunger);
  });

  it('advances lastTickAt and clears transient idle/lowSince', () => {
    const out = applyOfflineDecay({ ...defaultState(0), idle: true, lowSince: 0, lastTickAt: 0 }, 5 * MIN);
    expect(out.lastTickAt).toBe(5 * MIN);
    expect(out.idle).toBe(false);
    expect(out.lowSince).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/petEngine.test.ts`
Expected: FAIL — `applyOfflineDecay` not exported.

- [ ] **Step 3: Implement `applyOfflineDecay` in `src/engine/petEngine.ts`** (add at end)

```ts
export function applyOfflineDecay(
  state: PetState, now: number, cfg: EngineConfig = DEFAULT_CONFIG,
): PetState {
  const elapsedMs = clamp(now - state.lastTickAt, 0, cfg.maxOfflineMinutes * 60000);
  const minutes = elapsedMs / 60000;

  const drained = state.hunger - cfg.hungerDrainPerMin * minutes;
  const floor = Math.min(state.hunger, cfg.offlineFloor); // never raise; never push below floor
  const hunger = clamp(Math.max(drained, floor), 0, 100);

  const energy = clamp(state.energy + cfg.energyRegenPerMin * minutes, 0, 100);

  return { ...state, hunger, energy, idle: false, lowSince: null, lastTickAt: now };
}
```

- [ ] **Step 4: Run tests to verify they pass, and run the FULL engine suite**

Run: `npm test`
Expected: PASS — all `petState.test.ts` and `petEngine.test.ts` tests green.

- [ ] **Step 5: Commit**

```bash
git add src/engine/petEngine.ts src/engine/petEngine.test.ts
git commit -m "feat: add clamped offline decay so the pet never dies"
```

---

## Task 7: Webview assets (ASCII sprites + styling)

**Files:**
- Create: `media/styles.css`
- Create: `media/main.js`

> These render the pet in the webview. They run in the webview's DOM (not Node), so they're verified manually in Task 10 rather than via vitest. `media/main.js` uses `acquireVsCodeApi`, which VS Code injects.

- [ ] **Step 1: Create `media/styles.css`**

```css
:root { color-scheme: light dark; }

body {
  font-family: var(--vscode-editor-font-family, monospace);
  color: var(--vscode-foreground);
  padding: 14px 8px;
  text-align: center;
  user-select: none;
}

#particles {
  min-height: 1.2em;
  letter-spacing: 3px;
  opacity: 0.85;
}

#pet {
  white-space: pre;
  font-size: 14px;
  line-height: 1.15;
  display: inline-block;
  animation: bob 2.4s ease-in-out infinite;
}

@keyframes bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
}

body[data-mood="hyped"] #pet { animation: bob 0.7s ease-in-out infinite; }
body[data-mood="sleepy"] #pet,
body[data-mood="sick"] #pet { animation: none; opacity: 0.65; }

#name { margin-top: 12px; font-weight: 600; }

.meter {
  white-space: pre;
  font-size: 12px;
  margin-top: 4px;
  opacity: 0.9;
}

#status {
  margin-top: 12px;
  font-style: italic;
  opacity: 0.8;
  min-height: 1.3em;
  font-size: 12px;
}

.btns { margin-top: 14px; }

button {
  font-family: inherit;
  font-size: 12px;
  background: var(--vscode-button-background);
  color: var(--vscode-button-foreground);
  border: none;
  padding: 5px 10px;
  margin: 0 4px;
  cursor: pointer;
  border-radius: 4px;
}

button:hover { background: var(--vscode-button-hoverBackground); }
```

- [ ] **Step 2: Create `media/main.js`**

```js
(function () {
  const vscode = acquireVsCodeApi();

  const FACES = {
    content: '(◕‿◕)',
    hyped: '(⌐■_■)',
    sleepy: '(－_－)',
    hungry: '(・﹏・)',
    worried: '(°□°;)',
    loved: '(◕‿◕)♡',
    sick: '(×_×)',
    egg: '',
  };

  const PARTICLES = {
    content: '',
    hyped: '★ ★',
    sleepy: 'z  z  z',
    hungry: '~ food ~',
    worried: '! ?',
    loved: '♡ ♡',
    sick: '× ×',
    egg: '. o O',
  };

  function bodyFor(stage, face) {
    switch (stage) {
      case 0:
        return [
          '   .-""-.   ',
          '  /      \\  ',
          ' |  ~~~~  | ',
          '  \\      /  ',
          "   '-..-'   ",
        ].join('\n');
      case 1:
        return [
          '   ' + face,
          '    /||\\    ',
          '     ||     ',
          '    _/\\_    ',
        ].join('\n');
      case 2:
        return [
          '   ' + face,
          '   /|  |\\   ',
          '    |  |    ',
          '    d  b    ',
        ].join('\n');
      case 3:
        return [
          '  \\ ' + face + ' /  ',
          '   \\/||\\/   ',
          '     ||||    ',
          '    _/  \\_   ',
        ].join('\n');
      default:
        return [
          '     _∩_     ',
          '   ' + face,
          '  <||||  |>  ',
          '     ||||    ',
          '    _/  \\_   ',
        ].join('\n');
    }
  }

  function bar(value) {
    const v = Math.max(0, Math.min(100, value));
    const filled = Math.round(v / 10);
    return '█'.repeat(filled) + '░'.repeat(10 - filled);
  }

  function render(s) {
    const face = FACES[s.mood] || FACES.content;
    document.getElementById('pet').textContent = bodyFor(s.stage, face);
    document.getElementById('particles').textContent = PARTICLES[s.mood] || '';
    document.getElementById('name').textContent =
      s.name + '  ·  ' + s.stageName + '  ·  Lv ' + s.level;
    document.getElementById('hunger').textContent = 'Hunger ' + bar(s.hunger);
    document.getElementById('energy').textContent = 'Energy ' + bar(s.energy);
    document.getElementById('xp').textContent = '    XP ' + bar(s.xpInLevel);
    document.getElementById('status').textContent = s.statusLine || '';
    document.body.dataset.mood = s.mood;
  }

  window.addEventListener('message', (e) => {
    const msg = e.data;
    if (msg && msg.type === 'state') render(msg.payload);
  });

  document.getElementById('petBtn').addEventListener('click', () =>
    vscode.postMessage({ type: 'action', action: 'pet' }));
  document.getElementById('feedBtn').addEventListener('click', () =>
    vscode.postMessage({ type: 'action', action: 'feedSnack' }));

  vscode.postMessage({ type: 'ready' });
}());
```

- [ ] **Step 3: Commit**

```bash
git add media/styles.css media/main.js
git commit -m "feat: add webview ASCII sprites and styling"
```

---

## Task 8: Webview view provider

**Files:**
- Create: `src/petViewProvider.ts`

> Verified via typecheck here and manual launch in Task 10.

- [ ] **Step 1: Create `src/petViewProvider.ts`**

```ts
import * as vscode from 'vscode';

export interface ViewModel {
  name: string;
  stage: number;
  stageName: string;
  level: number;
  xpInLevel: number; // 0..100 progress within the current level
  hunger: number;    // 0..100
  energy: number;    // 0..100
  mood: string;
  statusLine: string;
}

export class PetViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'codeagotchi.habitat';

  private view?: vscode.WebviewView;
  private last?: ViewModel;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly onAction: (action: 'pet' | 'feedSnack') => void,
  ) {}

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'media')],
    };
    webviewView.webview.html = this.html(webviewView.webview);
    webviewView.webview.onDidReceiveMessage((msg: { type?: string; action?: 'pet' | 'feedSnack' }) => {
      if (msg?.type === 'ready' && this.last) this.post(this.last);
      if (msg?.type === 'action' && msg.action) this.onAction(msg.action);
    });
    if (this.last) this.post(this.last);
  }

  update(vm: ViewModel): void {
    this.last = vm;
    this.post(vm);
  }

  private post(vm: ViewModel): void {
    void this.view?.webview.postMessage({ type: 'state', payload: vm });
  }

  private html(webview: vscode.Webview): string {
    const nonce = makeNonce();
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'media', 'styles.css'));
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'media', 'main.js'));
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link href="${styleUri}" rel="stylesheet">
  <title>Codeagotchi</title>
</head>
<body>
  <div id="particles"></div>
  <div id="pet"></div>
  <div id="name"></div>
  <div id="hunger" class="meter"></div>
  <div id="energy" class="meter"></div>
  <div id="xp" class="meter"></div>
  <div id="status"></div>
  <div class="btns">
    <button id="petBtn">\u{1FAF3} Pet</button>
    <button id="feedBtn">\u{1F36A} Feed snack</button>
  </div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function makeNonce(): string {
  let text = '';
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < 32; i++) text += chars.charAt(Math.floor(Math.random() * chars.length));
  return text;
}
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: no errors. (`src/extension.ts` is still the placeholder; it typechecks fine.)

- [ ] **Step 3: Commit**

```bash
git add src/petViewProvider.ts
git commit -m "feat: add webview view provider"
```

---

## Task 9: Extension activation and event wiring

**Files:**
- Replace: `src/extension.ts` (the Task 1 placeholder)

> This is the integration layer. Verified by typecheck + bundle here, and by live behavior in Task 10.

- [ ] **Step 1: Replace `src/extension.ts` with the full implementation**

```ts
import * as vscode from 'vscode';
import {
  PetState, DecaySpeed, EngineConfig, configForSpeed, defaultState, loadState, STAGE_NAMES,
} from './engine/petState';
import {
  tick, applyStimulus, applyOfflineDecay, computeMood, computeStage, levelFromXp,
} from './engine/petEngine';
import { PetViewProvider, ViewModel } from './petViewProvider';

const STATE_KEY = 'codeagotchi.state';
const TICK_MS = 5000;
const IDLE_MS = 90000;
const TYPE_THROTTLE_MS = 1000;
const ACTION_COOLDOWN_MS = 3000;

let state: PetState;
let cfg: EngineConfig;
let provider: PetViewProvider;
let statusBar: vscode.StatusBarItem;
let context: vscode.ExtensionContext;

let lastActivityAt = 0;
let lastTypeAppliedAt = 0;
let lastActionAt = 0;
let prevStage = 0;

export function activate(ctx: vscode.ExtensionContext): void {
  context = ctx;
  cfg = readConfig();

  const now = Date.now();
  state = loadState(ctx.globalState.get(STATE_KEY), now);
  state = applyOfflineDecay(state, now, cfg);
  prevStage = computeStage(state.xp);
  lastActivityAt = now;

  provider = new PetViewProvider(ctx.extensionUri, onWebviewAction);
  ctx.subscriptions.push(
    vscode.window.registerWebviewViewProvider(PetViewProvider.viewType, provider),
  );

  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = 'codeagotchi.showPet';
  ctx.subscriptions.push(statusBar);

  registerCommands(ctx);
  wireEditorEvents(ctx);
  wireDiagnostics(ctx);
  void wireGit(ctx);

  const timer = setInterval(onTick, TICK_MS);
  ctx.subscriptions.push({ dispose: () => clearInterval(timer) });

  ctx.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('codeagotchi')) {
        cfg = readConfig();
        refresh();
      }
    }),
  );

  void maybePromptName();
  refresh();
}

export function deactivate(): void {
  if (state && context) {
    void context.globalState.update(STATE_KEY, tick(state, Date.now(), cfg));
  }
}

function readConfig(): EngineConfig {
  const speed = vscode.workspace.getConfiguration('codeagotchi').get<DecaySpeed>('decaySpeed', 'normal');
  return configForSpeed(speed);
}

function save(): void {
  void context.globalState.update(STATE_KEY, state);
}

async function maybePromptName(): Promise<void> {
  if (state.named) return;
  const name = await vscode.window.showInputBox({
    prompt: 'Your Codeagotchi egg is here! What will you name your pet?',
    placeHolder: 'e.g. Mittens',
    value: '',
  });
  state.name = name && name.trim() ? name.trim() : 'Pixel';
  state.named = true;
  save();
  refresh();
}

function onTick(): void {
  const now = Date.now();
  if (!state.idle && now - lastActivityAt > IDLE_MS) {
    state = applyStimulus(state, 'idleStart', now, cfg);
  }
  state = tick(state, now, cfg);
  save();
  refresh();
}

function feed(kind: 'type' | 'save' | 'commit'): void {
  const now = Date.now();
  if (kind === 'type') {
    if (now - lastTypeAppliedAt < TYPE_THROTTLE_MS) return;
    lastTypeAppliedAt = now;
  }
  if (state.idle) state = applyStimulus(state, 'idleEnd', now, cfg);
  state = applyStimulus(state, kind, now, cfg);
  lastActivityAt = now;
  save();
  refresh();
}

function onWebviewAction(action: 'pet' | 'feedSnack'): void {
  const now = Date.now();
  if (now - lastActionAt < ACTION_COOLDOWN_MS) {
    vscode.window.setStatusBarMessage(`${state.name} needs a moment...`, 1500);
    return;
  }
  lastActionAt = now;
  state = applyStimulus(state, action, now, cfg);
  save();
  refresh();
}

function wireEditorEvents(ctx: vscode.ExtensionContext): void {
  ctx.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.scheme !== 'file') return;
      if (e.contentChanges.length === 0) return;
      feed('type');
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (doc.uri.scheme !== 'file') return;
      feed('save');
    }),
  );
}

function wireDiagnostics(ctx: vscode.ExtensionContext): void {
  const recompute = (): void => {
    const hasError = vscode.languages.getDiagnostics()
      .some(([, diags]) => diags.some((d) => d.severity === vscode.DiagnosticSeverity.Error));
    if (hasError !== state.errorsPresent) {
      state = applyStimulus(state, hasError ? 'errorsPresent' : 'errorsCleared', Date.now(), cfg);
      save();
      refresh();
    }
  };
  ctx.subscriptions.push(vscode.languages.onDidChangeDiagnostics(recompute));
  recompute();
}

async function wireGit(ctx: vscode.ExtensionContext): Promise<void> {
  try {
    const ext = vscode.extensions.getExtension<{ getAPI(v: 1): GitAPI }>('vscode.git');
    if (!ext) return;
    const git = (await ext.activate()).getAPI(1);
    const heads = new Map<string, string | undefined>();
    const track = (repo: GitRepository): void => {
      const key = repo.rootUri.toString();
      heads.set(key, repo.state.HEAD?.commit);
      ctx.subscriptions.push(repo.state.onDidChange(() => {
        const prev = heads.get(key);
        const cur = repo.state.HEAD?.commit;
        if (cur && prev && cur !== prev) feed('commit');
        heads.set(key, cur);
      }));
    };
    git.repositories.forEach(track);
    ctx.subscriptions.push(git.onDidOpenRepository(track));
  } catch {
    // git integration is best-effort; core loop works without it
  }
}

function registerCommands(ctx: vscode.ExtensionContext): void {
  ctx.subscriptions.push(
    vscode.commands.registerCommand('codeagotchi.showPet', () => {
      void vscode.commands.executeCommand('codeagotchi.habitat.focus');
    }),
    vscode.commands.registerCommand('codeagotchi.renamePet', async () => {
      const name = await vscode.window.showInputBox({ prompt: 'Rename your pet', value: state.name });
      if (name && name.trim()) {
        state.name = name.trim();
        state.named = true;
        save();
        refresh();
      }
    }),
    vscode.commands.registerCommand('codeagotchi.pet', () => onWebviewAction('pet')),
    vscode.commands.registerCommand('codeagotchi.hatchNewEgg', async () => {
      const choice = await vscode.window.showWarningMessage(
        `Hatch a new egg? ${state.name} will be replaced and all progress reset.`,
        { modal: true }, 'Hatch New Egg',
      );
      if (choice === 'Hatch New Egg') {
        state = defaultState(Date.now());
        prevStage = 0;
        save();
        await maybePromptName();
        refresh();
      }
    }),
  );
}

function statusLineFor(s: PetState, mood: string): string {
  switch (mood) {
    case 'egg': return 'A mysterious egg... keep coding to hatch it!';
    case 'hungry': return `${s.name} is getting peckish — write some code!`;
    case 'sleepy': return `${s.name} is taking a nap. \u{1F4A4}`;
    case 'worried': return `${s.name} noticed some errors...`;
    case 'loved': return `${s.name} loves you! ♡`;
    case 'hyped': return `${s.name} is on a roll!`;
    case 'sick': return `${s.name} feels neglected. Come back and code!`;
    default: return `${s.name} is happily coding along.`;
  }
}

const STATUS_EMOJI: Record<string, string> = {
  egg: '\u{1F95A}', content: '\u{1F642}', hyped: '\u{1F60E}', sleepy: '\u{1F634}',
  hungry: '\u{1F623}', worried: '\u{1F61F}', loved: '\u{1F970}', sick: '\u{1F912}',
};

function toViewModel(s: PetState, now: number): ViewModel {
  const mood = computeMood(s, now, cfg);
  const stage = computeStage(s.xp);
  return {
    name: s.name,
    stage,
    stageName: STAGE_NAMES[stage],
    level: levelFromXp(s.xp),
    xpInLevel: Math.round(s.xp % 100),
    hunger: Math.round(s.hunger),
    energy: Math.round(s.energy),
    mood,
    statusLine: statusLineFor(s, mood),
  };
}

function refresh(): void {
  const now = Date.now();
  const vm = toViewModel(state, now);
  provider.update(vm);

  const showBar = vscode.workspace.getConfiguration('codeagotchi').get<boolean>('showStatusBar', true);
  if (showBar) {
    statusBar.text = `${STATUS_EMOJI[vm.mood] ?? '\u{1F642}'} ${vm.name} Lv${vm.level}`;
    statusBar.tooltip = `Codeagotchi — Hunger ${vm.hunger}% · Energy ${vm.energy}%`;
    statusBar.show();
  } else {
    statusBar.hide();
  }

  const stage = computeStage(state.xp);
  if (stage > prevStage) {
    const notify = vscode.workspace.getConfiguration('codeagotchi').get<boolean>('milestoneNotifications', true);
    if (notify) {
      void vscode.window.showInformationMessage(`\u{1F389} ${state.name} evolved into a ${STAGE_NAMES[stage]}!`);
    }
  }
  prevStage = stage;
}

// --- Minimal typings for the built-in git extension API we use ---
interface GitAPI {
  repositories: GitRepository[];
  onDidOpenRepository(listener: (repo: GitRepository) => void): vscode.Disposable;
}
interface GitRepository {
  rootUri: vscode.Uri;
  state: {
    HEAD?: { commit?: string };
    onDidChange(listener: () => void): vscode.Disposable;
  };
}
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 3: Bundle**

Run: `npm run build`
Expected: "esbuild: build complete"; `out/extension.js` updated.

- [ ] **Step 4: Run the full engine test suite (regression check)**

Run: `npm test`
Expected: PASS — all engine tests still green.

- [ ] **Step 5: Commit**

```bash
git add src/extension.ts
git commit -m "feat: wire activation, events, status bar, and commands"
```

---

## Task 10: Build, package, install, and verify live

**Files:** none (build + manual verification)

- [ ] **Step 1: Full typecheck, test, and build**

Run: `npm run typecheck; if ($?) { npm test; if ($?) { npm run build } }`
Expected: typecheck clean, all tests pass, build complete.

- [ ] **Step 2: Launch the Extension Development Host and verify behavior**

Run: `code --extensionDevelopmentPath=. --new-window`

Manually verify (the dev-host window opens with the extension loaded):
1. The Codeagotchi icon appears in the activity bar; clicking it shows the Habitat view.
2. On first run, an input box prompts for the pet's name. Name it; the egg appears.
3. Open a `file`-scheme document and type — the Hunger bar ticks up; the status-bar item shows the pet + level.
4. Save the file — Hunger jumps (snack) and the face briefly shows `loved`.
5. Introduce a syntax error in a language with diagnostics — the face becomes `worried (°□°;)`; fix it — worry clears.
6. Stop typing for ~90s — the pet becomes `sleepy (－_－)` with `z z z` and stops bobbing.
7. Click **Pet** and **Feed snack** — the pet reacts; clicking again immediately is rate-limited.
8. Run **Codeagotchi: Rename Pet** and **Codeagotchi: Hatch New Egg** from the command palette — both work (hatch asks for confirmation).
9. (If a git repo is open) make a commit — Hunger jumps by a feast amount.

Note any failures and fix before proceeding. (This step requires a human to observe the GUI window.)

- [ ] **Step 3: Package the VSIX**

Run: `npx --yes @vscode/vsce package`
Expected: produces `codeagotchi-0.1.0.vsix` in the project root. (vsce may warn about the placeholder repository URL; that's fine.)

- [ ] **Step 4: Install into the user's VS Code**

Run: `code --install-extension codeagotchi-0.1.0.vsix --force`
Expected: "Extension 'codeagotchi-0.1.0.vsix' was successfully installed." Reload/restart VS Code to see the Codeagotchi icon in the activity bar.

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "chore: package Codeagotchi v0.1.0"
```

---

## Self-Review Notes

- **Spec coverage:** care model (Tasks 3,4,6), mood engine + priority (Task 5), evolution/stages (Task 5), surfaces — sidebar webview (Tasks 7,8), status bar + commands + settings (Task 9), persistence + offline floor (Tasks 2,6,9), git/diagnostics/idle wiring (Task 9), error handling (validated loading Task 2, best-effort git/diagnostics Task 9, disposables Task 9), testing strategy (engine unit tests Tasks 2–6, manual integration Task 10), build/ship (Tasks 1,10). All spec sections map to tasks.
- **Identifier consistency:** verified across tasks — `PetState`, `EngineConfig`, `DEFAULT_CONFIG`, `STAGE_NAMES`/`STAGE_THRESHOLDS`, `defaultState`, `loadState`, `configForSpeed`, `tick`, `applyStimulus`, `computeMood`, `computeStage`, `levelFromXp`, `stageName`, `applyOfflineDecay`, `PetViewProvider.viewType = 'codeagotchi.habitat'`, command ids `codeagotchi.showPet|renamePet|pet|hatchNewEgg`, settings `codeagotchi.showStatusBar|milestoneNotifications|decaySpeed`, `STATE_KEY = 'codeagotchi.state'`, `ViewModel` fields used identically in `media/main.js`.
- **Deferred numeric tuning** (decay rates, thresholds, XP curve) is centralized in `DEFAULT_CONFIG` and intentionally adjustable post-implementation.
