import { describe, it, expect } from 'vitest';
import { tick, applyStimulus } from './petEngine';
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
