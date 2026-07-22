import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeShareUrl, encodeShareUrl, exportSessionToMidi } from './midiExport';
import type { PersistedState } from './storage';

const sampleState = (): PersistedState => ({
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
  tracks: [
    {
      id: 0,
      instrumentId: 'piano',
      muted: false,
      volume: 0.8,
      events: [
        {
          kind: 'chord',
          time: 0,
          degree: 1,
          mod: 'base',
          type: 'on',
          playMode: 'play',
        },
        {
          kind: 'chord',
          time: 2,
          degree: 1,
          mod: 'base',
          type: 'off',
          playMode: 'play',
        },
      ],
    },
    ...Array.from({ length: 5 }, (_, offset) => ({
      id: offset + 1,
      events: [],
      instrumentId: 'piano' as const,
      muted: false,
      volume: 0.8,
    })),
  ],
  barCount: 4,
  loopLengthSeconds: 8,
  quantizeGrid: '1/8',
});

describe('midiExport', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      location: { origin: 'https://example.com', pathname: '/loop-loom/' },
    });
  });

  it('exports a valid SMF header', () => {
    const bytes = exportSessionToMidi(sampleState());
    expect(bytes[0]).toBe(0x4d);
    expect(bytes[1]).toBe(0x54);
    expect(bytes[2]).toBe(0x68);
    expect(bytes[3]).toBe(0x64);
    expect(bytes.length).toBeGreaterThan(20);
  });

  it('round-trips share URLs', () => {
    const state = sampleState();
    const url = encodeShareUrl(state);
    expect(url).not.toBeNull();
    const hash = url!.split('#')[1];
    const decoded = decodeShareUrl(`#${hash}`);
    expect(decoded?.barCount).toBe(4);
    expect(decoded?.loopLengthSeconds).toBe(8);
    expect(decoded?.settings.key).toBe('C');
  });

  it('returns null for invalid share hash', () => {
    expect(decodeShareUrl('#s=not-valid-base64!!!')).toBeNull();
    expect(decodeShareUrl('#other=abc')).toBeNull();
  });
});
