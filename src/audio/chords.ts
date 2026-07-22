import type { ChordDegree, JoystickDirection, JoystickMod, Key } from '../types';
import { DIRECTION_TO_MOD, KEYS } from '../types';

type ChordQuality = 'major' | 'minor' | 'diminished';

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];

function getBaseQuality(degree: ChordDegree): ChordQuality {
  if (degree === 7) return 'diminished';
  if (degree === 1 || degree === 4 || degree === 5) return 'major';
  return 'minor';
}

function qualityIntervals(quality: ChordQuality): number[] {
  switch (quality) {
    case 'major':
      return [0, 4, 7];
    case 'minor':
      return [0, 3, 7];
    case 'diminished':
      return [0, 3, 6];
  }
}

function flipQuality(quality: ChordQuality): ChordQuality {
  if (quality === 'major') return 'minor';
  if (quality === 'minor') return 'major';
  return 'minor';
}

function darkenQuality(quality: ChordQuality): ChordQuality {
  if (quality === 'major') return 'minor';
  return 'diminished';
}

function applyModIntervals(
  quality: ChordQuality,
  mod: JoystickMod,
): { intervals: number[]; suffix: string } {
  switch (mod) {
    case 'base':
      return { intervals: qualityIntervals(quality), suffix: '' };
    case 'majMin': {
      const flipped = flipQuality(quality);
      return { intervals: qualityIntervals(flipped), suffix: '' };
    }
    case 'dom7':
      return { intervals: [0, 4, 7, 10], suffix: '7' };
    case 'maj7':
      return {
        intervals: quality === 'minor' ? [0, 3, 7, 10] : [0, 4, 7, 11],
        suffix: quality === 'minor' ? 'm7' : 'maj7',
      };
    case 'add9':
      return { intervals: [...qualityIntervals(quality), 14], suffix: 'add9' };
    case 'sus4':
      return { intervals: [0, 5, 7], suffix: 'sus4' };
    case 'sixSus2':
      return {
        intervals:
          quality === 'minor' ? [0, 2, 7] : [...qualityIntervals('major'), 9],
        suffix: quality === 'minor' ? 'sus2' : '6',
      };
    case 'dim': {
      const dark = darkenQuality(quality);
      return { intervals: qualityIntervals(dark), suffix: dark === 'diminished' ? 'dim' : 'm' };
    }
    case 'aug':
      return { intervals: [0, 4, 8], suffix: 'aug' };
  }
}

function noteName(key: Key, semitoneOffset: number, octave: number): string {
  const keyIndex = KEYS.indexOf(key);
  const total = keyIndex + semitoneOffset;
  const noteIndex = ((total % 12) + 12) % 12;
  const octaveOffset = Math.floor(total / 12) - (total < 0 && total % 12 !== 0 ? 1 : 0);
  return `${KEYS[noteIndex]}${octave + octaveOffset}`;
}

function getRootSemitone(degree: ChordDegree): number {
  return MAJOR_SCALE[degree - 1];
}

function getRootName(key: Key, degree: ChordDegree): string {
  const semitone = getRootSemitone(degree);
  const keyIndex = KEYS.indexOf(key);
  const noteIndex = (keyIndex + semitone) % 12;
  return KEYS[noteIndex];
}

export function getChordNotes(
  degree: ChordDegree,
  key: Key,
  octave: number,
  mod: JoystickMod = 'base',
): string[] {
  const quality = getBaseQuality(degree);
  const rootSemitone = getRootSemitone(degree);
  const { intervals } = applyModIntervals(quality, mod);
  const baseOctave = 4 + octave;

  return intervals.map((interval) => noteName(key, rootSemitone + interval, baseOctave));
}

export function getChordName(
  degree: ChordDegree,
  key: Key,
  mod: JoystickMod = 'base',
): string {
  const quality = getBaseQuality(degree);
  const root = getRootName(key, degree);
  const { suffix } = applyModIntervals(quality, mod);

  if (suffix) {
    if (suffix === 'm' || suffix === 'm7') {
      return `${root}${suffix}`;
    }
    if (suffix === 'dim') {
      return `${root}dim`;
    }
    return `${root}${suffix}`;
  }

  if (mod === 'majMin') {
    const flipped = flipQuality(quality);
    return flipped === 'minor' ? `${root}m` : root;
  }

  if (quality === 'minor') return `${root}m`;
  if (quality === 'diminished') return `${root}dim`;
  return root;
}

export function resolveJoystickDirection(
  up: boolean,
  down: boolean,
  left: boolean,
  right: boolean,
): JoystickDirection {
  const vertical = up && !down ? 'up' : down && !up ? 'down' : null;
  const horizontal = left && !right ? 'left' : right && !left ? 'right' : null;

  if (vertical === 'up' && horizontal === 'left') return 'up-left';
  if (vertical === 'up' && horizontal === 'right') return 'up-right';
  if (vertical === 'down' && horizontal === 'left') return 'down-left';
  if (vertical === 'down' && horizontal === 'right') return 'down-right';
  if (vertical) return vertical;
  if (horizontal) return horizontal;
  return 'base';
}

export function modFromDirection(direction: JoystickDirection): JoystickMod {
  return DIRECTION_TO_MOD[direction] ?? 'base';
}
