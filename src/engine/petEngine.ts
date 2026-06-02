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
