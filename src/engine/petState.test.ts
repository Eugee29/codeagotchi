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

  it('returns a fresh default when a boolean field is corrupt', () => {
    const bad = { ...defaultState(0), named: 1 as unknown as boolean };
    expect(loadState(bad, 700).named).toBe(false);
    expect(loadState(bad, 700).lastTickAt).toBe(700);
  });

  it('round-trips a non-null lowSince but rejects a corrupt one', () => {
    const withLowSince = { ...defaultState(0), version: STATE_VERSION, lowSince: 12345 };
    expect(loadState(withLowSince, 0).lowSince).toBe(12345);

    const corrupt = { ...defaultState(0), lowSince: 'bad' as unknown as number };
    expect(loadState(corrupt, 700).lowSince).toBeNull(); // fresh default has lowSince === null
  });
});

describe('configForSpeed', () => {
  it('halves drain on chill and doubles on brisk', () => {
    expect(configForSpeed('chill').hungerDrainPerMin).toBe(DEFAULT_CONFIG.hungerDrainPerMin * 0.5);
    expect(configForSpeed('brisk').hungerDrainPerMin).toBe(DEFAULT_CONFIG.hungerDrainPerMin * 2);
    expect(configForSpeed('normal').hungerDrainPerMin).toBe(DEFAULT_CONFIG.hungerDrainPerMin);
  });
});
