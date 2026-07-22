import * as Tone from 'tone';
import { getChordNotes } from './chords';
import {
  buildArpSequence,
  STRUM_DELAY_SEC,
} from './playModes';
import type {
  ArpPattern,
  ArpRate,
  ChordDegree,
  Key,
  LoopEvent,
  PlayMode,
  StrumSpeed,
} from '../types';

export interface PlaybackNoteEvent {
  time: number;
  type: 'attack' | 'release' | 'drum';
  notes: string[];
  degree?: ChordDegree;
}

const DEFAULT_PLAY_MODE: PlayMode = 'play';
const DEFAULT_STRUM: StrumSpeed = 'medium';
const DEFAULT_ARP_PATTERN: ArpPattern = 'up';
const DEFAULT_ARP_RATE: ArpRate = '1/8';

function eventPlayMode(event: LoopEvent): PlayMode {
  return event.playMode ?? DEFAULT_PLAY_MODE;
}

function eventStrumSpeed(event: LoopEvent): StrumSpeed {
  return event.strumSpeed ?? DEFAULT_STRUM;
}

function eventArpPattern(event: LoopEvent): ArpPattern {
  return event.arpPattern ?? DEFAULT_ARP_PATTERN;
}

function eventArpRate(event: LoopEvent): ArpRate {
  return event.arpRate ?? DEFAULT_ARP_RATE;
}

function arpStepSeconds(arpRate: ArpRate, bpm: number): number {
  const beatFraction =
    arpRate === '1/4' ? 1 : arpRate === '1/8' ? 0.5 : 0.25;
  return (60 / bpm) * beatFraction;
}

function expandArpHold(
  onEvent: LoopEvent,
  offTime: number,
  key: Key,
  octave: number,
  bpm: number,
  out: PlaybackNoteEvent[],
): void {
  const notes = getChordNotes(onEvent.degree, key, octave, onEvent.mod);
  const sequence = buildArpSequence(notes, eventArpPattern(onEvent));
  const step = arpStepSeconds(eventArpRate(onEvent), bpm);
  const noteDuration = Math.min(step * 0.85, 0.25);
  let t = onEvent.time;
  let idx = 0;

  while (t < offTime - 0.001) {
    const note = sequence[idx % sequence.length];
    out.push({ time: t, type: 'attack', notes: [note] });
    out.push({ time: t + noteDuration, type: 'release', notes: [note] });
    t += step;
    idx += 1;
  }
}

/** Convert recorded on/off events into timed attack/release for loop playback. */
export function expandLoopEvents(
  events: LoopEvent[],
  key: Key,
  octave: number,
  loopLength: number,
  bpm: number,
): PlaybackNoteEvent[] {
  if (events.length === 0) return [];

  const sorted = [...events].sort((a, b) => a.time - b.time || (a.type === 'off' ? 1 : -1));
  const out: PlaybackNoteEvent[] = [];
  const arpHandled = new Set<number>();

  // Expand arp holds first (replaces on/off pairs)
  for (let i = 0; i < sorted.length; i++) {
    const event = sorted[i];
    if (event.type !== 'on' || eventPlayMode(event) !== 'arp') continue;

    let offTime = loopLength;
    for (let j = i + 1; j < sorted.length; j++) {
      const next = sorted[j];
      if (next.degree === event.degree && next.type === 'off') {
        offTime = next.time;
        arpHandled.add(i);
        arpHandled.add(j);
        break;
      }
      if (next.degree === event.degree && next.type === 'on') break;
    }

    expandArpHold(event, offTime, key, octave, bpm, out);
  }

  const active = new Map<ChordDegree, string[]>();
  let leadDegree: ChordDegree | null = null;

  for (let i = 0; i < sorted.length; i++) {
    if (arpHandled.has(i)) continue;

    const event = sorted[i];
    const mode = eventPlayMode(event);
    const notes = getChordNotes(event.degree, key, octave, event.mod);
    const leadNotes = [notes[0]];

    if (event.type === 'on') {
      if (mode === 'lead' || mode === 'drone') {
        if (leadDegree !== null) {
          const prev = active.get(leadDegree);
          if (prev) {
            out.push({ time: event.time, type: 'release', notes: prev });
          }
          active.delete(leadDegree);
        }
        leadDegree = event.degree;
      }

      switch (mode) {
        case 'play':
        case 'drone':
          out.push({ time: event.time, type: 'attack', notes });
          active.set(event.degree, notes);
          break;
        case 'strum': {
          out.push({ time: event.time, type: 'attack', notes: [notes[0]] });
          const delay = STRUM_DELAY_SEC[eventStrumSpeed(event)];
          for (let s = 1; s < notes.length; s++) {
            out.push({
              time: event.time + s * delay,
              type: 'attack',
              notes: [notes[s]],
            });
          }
          active.set(event.degree, notes);
          break;
        }
        case 'lead':
          out.push({ time: event.time, type: 'attack', notes: leadNotes });
          active.set(event.degree, leadNotes);
          break;
        case 'arp':
          break;
        case 'drum':
          out.push({ time: event.time, type: 'drum', notes: [], degree: event.degree });
          break;
      }
    } else if (event.type === 'off') {
      if (mode === 'drone') continue;

      const held = active.get(event.degree);
      if (held) {
        out.push({ time: event.time, type: 'release', notes: held });
        active.delete(event.degree);
        if (leadDegree === event.degree) leadDegree = null;
      }
    }
  }

  return out.sort((a, b) => a.time - b.time);
}

/** Apply a single playback event to a poly synth at transport time. */
export function applyPlaybackEvent(
  synth: Tone.PolySynth,
  event: PlaybackNoteEvent,
  time: number,
): void {
  if (event.type === 'drum') return;

  if (event.type === 'attack') {
    if (event.notes.length === 1) {
      synth.triggerAttack(event.notes[0], time);
    } else {
      synth.triggerAttack(event.notes, time);
    }
  } else {
    synth.triggerRelease(event.notes, time);
  }
}

export function migrateLoopEvent(event: LoopEvent): LoopEvent {
  return {
    kind: event.kind ?? 'chord',
    playMode: DEFAULT_PLAY_MODE,
    strumSpeed: DEFAULT_STRUM,
    arpPattern: DEFAULT_ARP_PATTERN,
    arpRate: DEFAULT_ARP_RATE,
    ...event,
  };
}
