import { getChordName } from './chords';
import type { ChordDegree, JoystickMod, Key, LoopEvent } from '../types';

export interface ProgressionStep {
  time: number;
  degree: ChordDegree;
  mod: JoystickMod;
  name: string;
}

/** Extract unique chord changes from a track's events. */
export function extractProgression(
  events: LoopEvent[],
  key: Key,
): ProgressionStep[] {
  const onEvents = events
    .filter((e) => e.type === 'on')
    .sort((a, b) => a.time - b.time);

  const steps: ProgressionStep[] = [];
  let lastKey = '';

  for (const event of onEvents) {
    const name = getChordName(event.degree, key, event.mod);
    const keyStr = `${event.degree}-${event.mod}`;
    if (keyStr === lastKey) continue;
    lastKey = keyStr;
    steps.push({
      time: event.time,
      degree: event.degree,
      mod: event.mod,
      name,
    });
  }

  return steps;
}

export interface BassEvent {
  time: number;
  note: string;
  duration: number;
}

/** Generate root-note bass events following chord changes. */
export function generateAutoBass(
  events: LoopEvent[],
  key: Key,
  octave: number,
  loopLength: number,
): BassEvent[] {
  const progression = extractProgression(events, key);
  if (progression.length === 0) return [];

  const bassOctave = Math.max(-2, octave - 1);
  const baseMidiOffset = 4 + bassOctave;

  const out: BassEvent[] = [];

  for (let i = 0; i < progression.length; i++) {
    const step = progression[i];
    const nextTime = progression[i + 1]?.time ?? loopLength;
    const duration = Math.max(0.1, nextTime - step.time);

    const rootName = getChordName(step.degree, key, 'base').replace(/m$|dim$|sus4$|7$|maj7$|add9$|aug$/i, '');
    const note = `${rootName}${baseMidiOffset}`;

    out.push({ time: step.time, note, duration });
  }

  return out;
}
