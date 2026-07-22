import { describe, expect, it } from 'vitest';
import { parseSessionJson, validatePersistedState } from './sessionValidation';
import { SESSION_EXPORT_VERSION } from './storage';
import type { PersistedState } from './storage';

function validState(): PersistedState {
  return {
    settings: {
      key: 'C',
      octave: 0,
      instrumentId: 'piano',
      bpm: 120,
      playMode: 'play',
      strumSpeed: 'medium',
      arpPattern: 'up',
      arpRate: '1/8',
      reverbOn: false,
      delaySetting: 'off',
    },
    barCount: 4,
    loopLengthSeconds: 8,
    quantizeGrid: 'off',
    tracks: Array.from({ length: 6 }, (_, id) => ({
      id,
      events:
        id === 0
          ? [{ time: 0, degree: 1 as const, mod: 'base' as const, type: 'on' as const }]
          : [],
      instrumentId: 'piano' as const,
      muted: false,
      volume: 0.8,
    })),
  };
}

describe('validatePersistedState', () => {
  it('accepts a valid session', () => {
    const result = validatePersistedState({
      ...validState(),
      version: SESSION_EXPORT_VERSION,
    });
    expect(result.ok).toBe(true);
  });

  it('rejects unsupported version', () => {
    const result = validatePersistedState({
      ...validState(),
      version: SESSION_EXPORT_VERSION + 1,
    });
    expect(result).toEqual({ ok: false, error: 'unsupported_version' });
  });

  it('rejects invalid BPM', () => {
    const state = validState();
    state.settings.bpm = 999;
    const result = validatePersistedState(state);
    expect(result).toEqual({ ok: false, error: 'invalid_settings' });
  });

  it('rejects malformed loop events', () => {
    const state = validState();
    state.tracks[0].events = [{ time: -1, degree: 1, mod: 'base', type: 'on' }];
    const result = validatePersistedState(state);
    expect(result).toEqual({ ok: false, error: 'invalid_tracks' });
  });

  it('rejects wrong track count', () => {
    const state = validState();
    const result = validatePersistedState({ ...state, tracks: state.tracks.slice(0, 3) });
    expect(result).toEqual({ ok: false, error: 'invalid_tracks' });
  });
});

describe('parseSessionJson', () => {
  it('parses valid JSON', () => {
    const json = JSON.stringify({ ...validState(), version: SESSION_EXPORT_VERSION });
    const result = parseSessionJson(json);
    expect(result.ok).toBe(true);
  });

  it('rejects invalid JSON', () => {
    const result = parseSessionJson('{not json');
    expect(result).toEqual({ ok: false, error: 'invalid_json' });
  });

  it('rejects oversized payloads', () => {
    const result = parseSessionJson('x'.repeat(3 * 1024 * 1024));
    expect(result).toEqual({ ok: false, error: 'too_large' });
  });
});
