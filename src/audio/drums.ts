import * as Tone from 'tone';
import type { ChordDegree } from '../types';

export type DrumPad = 'kick' | 'snare' | 'hatClosed' | 'hatOpen' | 'tom' | 'ride' | 'crash';

export const DRUM_PAD_MAP: Record<ChordDegree, DrumPad> = {
  1: 'kick',
  2: 'kick',
  3: 'snare',
  4: 'hatClosed',
  5: 'tom',
  6: 'ride',
  7: 'hatOpen',
};

export const DRUM_LABELS: Record<DrumPad, string> = {
  kick: 'Kick',
  snare: 'Snare',
  hatClosed: 'Hi-hat',
  hatOpen: 'Open hat',
  tom: 'Tom',
  ride: 'Ride',
  crash: 'Crash',
};

const drumSynths = new Map<DrumPad, Tone.MembraneSynth | Tone.NoiseSynth>();

function getDrumSynth(pad: DrumPad, destination: Tone.ToneAudioNode): Tone.MembraneSynth | Tone.NoiseSynth {
  const existing = drumSynths.get(pad);
  if (existing) return existing;

  let synth: Tone.MembraneSynth | Tone.NoiseSynth;

  switch (pad) {
    case 'kick':
      synth = new Tone.MembraneSynth({
        pitchDecay: 0.05,
        octaves: 6,
        envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.1 },
      }).connect(destination);
      break;
    case 'snare':
    case 'hatClosed':
    case 'hatOpen':
    case 'crash':
      synth = new Tone.NoiseSynth({
        noise: { type: pad === 'snare' ? 'white' : 'pink' },
        envelope: {
          attack: 0.001,
          decay: pad === 'hatClosed' ? 0.05 : pad === 'hatOpen' ? 0.2 : 0.15,
          sustain: 0,
          release: 0.05,
        },
      }).connect(destination);
      break;
    default:
      synth = new Tone.MembraneSynth({
        pitchDecay: 0.02,
        octaves: 2,
        envelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.1 },
      }).connect(destination);
  }

  drumSynths.set(pad, synth);
  return synth;
}

export function triggerDrum(degree: ChordDegree, destination: Tone.ToneAudioNode, time?: number): void {
  const pad = DRUM_PAD_MAP[degree];
  const synth = getDrumSynth(pad, destination);
  const t = time ?? Tone.now();

  if (pad === 'kick' || pad === 'tom' || pad === 'ride') {
    (synth as Tone.MembraneSynth).triggerAttackRelease(
      pad === 'kick' ? 'C1' : pad === 'tom' ? 'G2' : 'A3',
      '8n',
      t,
    );
  } else {
    (synth as Tone.NoiseSynth).triggerAttackRelease('16n', t);
  }
}

export type DrumPatternId = 'rock' | 'funk' | 'house';

export const DRUM_PATTERNS: Record<
  DrumPatternId,
  { label: string; steps: Array<{ pad: DrumPad; beat: number }> }
> = {
  rock: {
    label: 'Rock',
    steps: [
      { pad: 'kick', beat: 0 },
      { pad: 'snare', beat: 1 },
      { pad: 'kick', beat: 2 },
      { pad: 'snare', beat: 3 },
    ],
  },
  funk: {
    label: 'Funk',
    steps: [
      { pad: 'kick', beat: 0 },
      { pad: 'hatClosed', beat: 0.5 },
      { pad: 'snare', beat: 1 },
      { pad: 'hatClosed', beat: 1.5 },
      { pad: 'kick', beat: 2 },
      { pad: 'hatClosed', beat: 2.5 },
      { pad: 'snare', beat: 3 },
    ],
  },
  house: {
    label: 'House',
    steps: [
      { pad: 'kick', beat: 0 },
      { pad: 'kick', beat: 1 },
      { pad: 'kick', beat: 2 },
      { pad: 'kick', beat: 3 },
      { pad: 'hatClosed', beat: 0.5 },
      { pad: 'hatClosed', beat: 1.5 },
      { pad: 'hatClosed', beat: 2.5 },
      { pad: 'hatClosed', beat: 3.5 },
    ],
  },
};
