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
