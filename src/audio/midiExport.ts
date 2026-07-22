import { expandLoopEvents } from './loopPlayback';
import { DRUM_PAD_MAP, type DrumPad } from './drums';
import { validatePersistedState } from './sessionValidation';
import type { PersistedState } from './storage';

const MIDI_HEADER = [0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06, 0x00, 0x01];
const TICKS_PER_BEAT = 480;

const DRUM_MIDI: Record<DrumPad, number> = {
  kick: 36,
  snare: 38,
  hatClosed: 42,
  hatOpen: 46,
  tom: 45,
  ride: 51,
  crash: 49,
};

function varLen(value: number): number[] {
  const buffer: number[] = [value & 0x7f];
  let v = value >> 7;
  while (v > 0) {
    buffer.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return buffer;
}

function u32(n: number): number[] {
  return [(n >> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function noteNameToMidi(note: string): number {
  const match = note.match(/^([A-G]#?)(-?\d+)$/);
  if (!match) return 60;
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const idx = names.indexOf(match[1]);
  const octave = Number(match[2]);
  if (idx === -1) return 60;
  return (octave + 1) * 12 + idx;
}

function buildTrackChunk(events: Array<{ tick: number; type: 'on' | 'off'; note: number }>): number[] {
  const data: number[] = [];
  let lastTick = 0;

  const sorted = [...events].sort((a, b) => a.tick - b.tick || (a.type === 'off' ? 1 : -1));

  for (const event of sorted) {
    const delta = event.tick - lastTick;
    lastTick = event.tick;
    data.push(...varLen(delta));
    if (event.type === 'on') {
      data.push(0x90, event.note, 0x64);
    } else {
      data.push(0x80, event.note, 0x40);
    }
  }

  data.push(...varLen(0), 0xff, 0x2f, 0x00);

  return [
    0x4d, 0x54, 0x72, 0x6b,
    ...u32(data.length),
    ...data,
  ];
}

/** Export session as Standard MIDI File Type 1 (one track per looper layer). */
export function exportSessionToMidi(state: PersistedState): Uint8Array {
  const bpm = state.settings.bpm;
  const secondsPerTick = 60 / bpm / TICKS_PER_BEAT;
  const loopLen = state.loopLengthSeconds || 8;

  const trackChunks: number[][] = [];

  for (const track of state.tracks) {
    if (track.events.length === 0) continue;

    const playback = expandLoopEvents(
      track.events,
      state.settings.key,
      state.settings.octave,
      loopLen,
      bpm,
    );

    const midiEvents: Array<{ tick: number; type: 'on' | 'off'; note: number }> = [];

    for (const event of playback) {
      const tick = Math.max(0, Math.round(event.time / secondsPerTick));
      if (event.type === 'drum' && event.degree !== undefined) {
        const note = DRUM_MIDI[DRUM_PAD_MAP[event.degree]];
        midiEvents.push({ tick, type: 'on', note });
        midiEvents.push({ tick: tick + 60, type: 'off', note });
        continue;
      }
      for (const note of event.notes) {
        midiEvents.push({
          tick,
          type: event.type === 'attack' ? 'on' : 'off',
          note: noteNameToMidi(note),
        });
      }
    }

    if (midiEvents.length > 0) {
      trackChunks.push(buildTrackChunk(midiEvents));
    }
  }

  const trackCount = Math.max(trackChunks.length, 1);
  const header = [...MIDI_HEADER, (trackCount >> 8) & 0xff, trackCount & 0xff, 0x01, 0xe0];

  const tempoTrack = buildTrackChunk([
    { tick: 0, type: 'on', note: 0 },
    { tick: 0, type: 'off', note: 0 },
  ]);

  const body = [tempoTrack, ...trackChunks].flat();
  return new Uint8Array([...header, ...body]);
}

export function downloadMidi(state: PersistedState, filename?: string): void {
  const bytes = exportSessionToMidi(state);
  const blob = new Blob([Uint8Array.from(bytes)], { type: 'audio/midi' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename ?? `loop-loom-${new Date().toISOString().slice(0, 10)}.mid`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function encodeShareUrl(state: PersistedState): string | null {
  try {
    const payload = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
    const url = `${window.location.origin}${window.location.pathname}#s=${payload}`;
    if (url.length > 1800) return null;
    return url;
  } catch {
    return null;
  }
}

export function decodeShareUrl(hash: string): PersistedState | null {
  const match = hash.match(/^#s=(.+)$/);
  if (!match) return null;
  try {
    const json = decodeURIComponent(escape(atob(match[1])));
    const parsed = JSON.parse(json) as unknown;
    const result = validatePersistedState(parsed);
    return result.ok ? result.state : null;
  } catch {
    return null;
  }
}
