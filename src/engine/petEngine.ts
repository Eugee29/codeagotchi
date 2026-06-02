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
