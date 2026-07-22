import * as Tone from 'tone';
import type { InstrumentId } from '../types';

export function createInstrument(
  id: InstrumentId,
  destination: Tone.ToneAudioNode,
  maxPolyphony = 16,
  live = false,
): Tone.PolySynth {
  let synth: Tone.PolySynth;
  const liveRelease = live ? 0.08 : undefined;

  switch (id) {
    case 'piano':
      synth = new Tone.PolySynth({
        voice: Tone.FMSynth,
        maxPolyphony,
        options: {
          harmonicity: 2,
          modulationIndex: 1.2,
          envelope: {
            attack: 0.005,
            decay: live ? 0.15 : 0.3,
            sustain: live ? 0.1 : 0.2,
            release: liveRelease ?? 1.2,
          },
          modulation: { type: 'sine' },
          modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.2 },
        },
      });
      synth.volume.value = -6;
      break;
    case 'fmEPiano':
      synth = new Tone.PolySynth({
        voice: Tone.FMSynth,
        maxPolyphony,
        options: {
          harmonicity: 3,
          modulationIndex: 4,
          envelope: {
            attack: 0.01,
            decay: live ? 0.2 : 0.4,
            sustain: live ? 0.08 : 0.15,
            release: liveRelease ?? 1.5,
          },
          modulation: { type: 'sine' },
          modulationEnvelope: { attack: 0.01, decay: 0.3, sustain: 0, release: 0.4 },
        },
      });
      synth.volume.value = -4;
      break;
    case 'strings':
      synth = new Tone.PolySynth({
        voice: Tone.Synth,
        maxPolyphony,
        options: {
          oscillator: { type: 'sawtooth' },
          envelope: {
            attack: live ? 0.05 : 0.8,
            decay: 0.3,
            sustain: live ? 0.5 : 0.9,
            release: liveRelease ?? 2.5,
          },
        },
      });
      synth.volume.value = -8;
      break;
    case 'saw':
      synth = new Tone.PolySynth({
        voice: Tone.Synth,
        maxPolyphony,
        options: {
          oscillator: { type: 'fatsawtooth', count: 3, spread: 20 },
          envelope: {
            attack: 0.02,
            decay: 0.2,
            sustain: live ? 0.4 : 0.6,
            release: liveRelease ?? 0.8,
          },
        },
      });
      synth.volume.value = -10;
      break;
    case 'vibraphone':
      synth = new Tone.PolySynth({
        voice: Tone.FMSynth,
        maxPolyphony,
        options: {
          harmonicity: 4,
          modulationIndex: 2,
          envelope: {
            attack: 0.001,
            decay: live ? 0.4 : 1.8,
            sustain: live ? 0 : 0.05,
            release: liveRelease ?? 2.5,
          },
          modulation: { type: 'sine' },
          modulationEnvelope: { attack: 0.001, decay: 0.8, sustain: 0, release: 1.2 },
        },
      });
      synth.volume.value = -6;
      break;
    case 'harp':
      synth = new Tone.PolySynth({
        voice: Tone.Synth,
        maxPolyphony,
        options: {
          oscillator: { type: 'triangle' },
          envelope: {
            attack: 0.001,
            decay: live ? 0.25 : 0.6,
            sustain: 0,
            release: liveRelease ?? 0.4,
          },
        },
      });
      synth.volume.value = -4;
      break;
  }

  synth.connect(destination);
  return synth;
}

export function getInstrumentLabel(id: InstrumentId): string {
  const labels: Record<InstrumentId, string> = {
    piano: 'Piano',
    fmEPiano: 'FM E.Piano',
    strings: 'Strings',
    saw: 'Saw',
    vibraphone: 'Vibraphone',
    harp: 'Harp',
  };
  return labels[id];
}
