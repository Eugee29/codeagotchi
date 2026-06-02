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
