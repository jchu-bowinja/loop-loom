import * as Tone from 'tone';
import type { ArpPattern, ArpRate, StrumSpeed } from '../types';

export const STRUM_DELAY_SEC: Record<StrumSpeed, number> = {
  slow: 0.12,
  medium: 0.08,
  fast: 0.04,
};

export const ARP_SUBDIVISION: Record<ArpRate, string> = {
  '1/4': '4n',
  '1/8': '8n',
  '1/16': '16n',
};

function sortNotesLowToHigh(notes: string[]): string[] {
  return [...notes].sort(
    (a, b) => Tone.Frequency(a).toFrequency() - Tone.Frequency(b).toFrequency(),
  );
}

export function buildArpSequence(notes: string[], pattern: ArpPattern): string[] {
  const sorted = sortNotesLowToHigh(notes);
  switch (pattern) {
    case 'up':
      return sorted;
    case 'down':
      return [...sorted].reverse();
    case 'upDown':
      if (sorted.length <= 1) return sorted;
      return [...sorted, ...sorted.slice(1, -1).reverse()];
  }
}

export function strumNotes(
  synth: Tone.PolySynth,
  notes: string[],
  startTime: number,
  speed: StrumSpeed,
): void {
  const delay = STRUM_DELAY_SEC[speed];
  notes.forEach((note, i) => {
    synth.triggerAttack(note, startTime + i * delay);
  });
}
