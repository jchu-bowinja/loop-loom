import { describe, expect, it } from 'vitest';
import {
  getChordName,
  getChordNotes,
  modFromDirection,
  resolveJoystickDirection,
} from './chords';

describe('getChordName', () => {
  it('returns diatonic triads in C major', () => {
    expect(getChordName(1, 'C')).toBe('C');
    expect(getChordName(2, 'C')).toBe('Dm');
    expect(getChordName(5, 'C')).toBe('G');
    expect(getChordName(7, 'C')).toBe('Bdim');
  });

  it('applies joystick mods', () => {
    expect(getChordName(1, 'C', 'dom7')).toBe('C7');
    expect(getChordName(1, 'C', 'sus4')).toBe('Csus4');
    expect(getChordName(2, 'C', 'majMin')).toBe('D');
  });
});

describe('getChordNotes', () => {
  it('returns note names for a C major chord', () => {
    const notes = getChordNotes(1, 'C', 0, 'base');
    expect(notes).toContain('C4');
    expect(notes).toContain('E4');
    expect(notes).toContain('G4');
  });

  it('shifts octave', () => {
    const notes = getChordNotes(1, 'C', 1, 'base');
    expect(notes.every((n) => n.includes('5'))).toBe(true);
  });
});

describe('resolveJoystickDirection', () => {
  it('resolves diagonals before cardinals', () => {
    expect(resolveJoystickDirection(true, false, true, false)).toBe('up-left');
    expect(resolveJoystickDirection(false, true, false, true)).toBe('down-right');
  });

  it('returns base when no direction pressed', () => {
    expect(resolveJoystickDirection(false, false, false, false)).toBe('base');
  });
});

describe('modFromDirection', () => {
  it('maps directions to mods', () => {
    expect(modFromDirection('up')).toBe('majMin');
    expect(modFromDirection('right')).toBe('maj7');
    expect(modFromDirection('base')).toBe('base');
  });
});
