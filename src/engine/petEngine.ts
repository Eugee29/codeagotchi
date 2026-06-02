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
