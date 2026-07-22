import { describe, expect, it } from 'vitest';
import { expandLoopEvents, migrateLoopEvent } from './loopPlayback';
import type { LoopEvent } from '../types';

describe('migrateLoopEvent', () => {
  it('fills in default play mode fields', () => {
    const event: LoopEvent = { time: 0, degree: 1, mod: 'base', type: 'on' };
    const migrated = migrateLoopEvent(event);
    expect(migrated.playMode).toBe('play');
    expect(migrated.strumSpeed).toBe('medium');
    expect(migrated.arpPattern).toBe('up');
    expect(migrated.arpRate).toBe('1/8');
  });

  it('preserves explicit play mode fields', () => {
    const event: LoopEvent = {
      time: 0,
      degree: 3,
      mod: 'dom7',
      type: 'on',
      playMode: 'strum',
      strumSpeed: 'fast',
    };
    const migrated = migrateLoopEvent(event);
    expect(migrated.playMode).toBe('strum');
    expect(migrated.strumSpeed).toBe('fast');
    expect(migrated.kind).toBe('chord');
  });

  it('defaults kind to chord', () => {
    const migrated = migrateLoopEvent({ time: 0, degree: 1, mod: 'base', type: 'on' });
    expect(migrated.kind).toBe('chord');
  });
});

describe('expandLoopEvents', () => {
  it('expands a simple on/off pair', () => {
    const events: LoopEvent[] = [
      { time: 0, degree: 1, mod: 'base', type: 'on', playMode: 'play' },
      { time: 1, degree: 1, mod: 'base', type: 'off', playMode: 'play' },
    ];

    const playback = expandLoopEvents(events, 'C', 0, 4, 120);
    expect(playback.some((e) => e.type === 'attack')).toBe(true);
    expect(playback.some((e) => e.type === 'release')).toBe(true);
  });

  it('returns empty array for no events', () => {
    expect(expandLoopEvents([], 'C', 0, 4, 120)).toEqual([]);
  });

  it('strums notes over time', () => {
    const events: LoopEvent[] = [
      {
        time: 0,
        degree: 1,
        mod: 'base',
        type: 'on',
        playMode: 'strum',
        strumSpeed: 'fast',
      },
      { time: 2, degree: 1, mod: 'base', type: 'off', playMode: 'strum' },
    ];

    const playback = expandLoopEvents(events, 'C', 0, 4, 120);
    const attacks = playback.filter((e) => e.type === 'attack');
    expect(attacks.length).toBeGreaterThan(1);
    expect(attacks[1].time).toBeGreaterThan(attacks[0].time);
  });

  it('expands drum hits without release', () => {
    const events: LoopEvent[] = [
      {
        kind: 'drum',
        time: 0,
        degree: 1,
        mod: 'base',
        type: 'on',
        playMode: 'drum',
      },
    ];

    const playback = expandLoopEvents(events, 'C', 0, 4, 120);
    expect(playback).toEqual([{ time: 0, type: 'drum', notes: [], degree: 1 }]);
  });
});
